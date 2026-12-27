import { useRef, useState } from 'react'
import { EditorContent } from '@tiptap/react'
import { Save, Undo2, ArrowLeft, RotateCcw } from 'lucide-react'
import { useMinimalTiptapEditor } from './components/minimal-tiptap/hooks/use-minimal-tiptap'
import { Toolbar } from './Writer'
import { Dialog } from './ui'
import type { Studio } from './useStudio'
import { platformCover } from './ai/layout'
import { fragment } from './formats/html'
import { err, localImage, names, upload, type Doc } from './studio'
import { cleanHtml, channelPost, type Channel } from './formats'
import { toast } from 'sonner'
export function VariantEditor({
  s,
  d,
  channel,
  back,
}: {
  s: Studio
  d: Doc
  channel: Channel
  back: () => void
}) {
  const original = channelPost(d, channel)
  const v = d.variants?.[channel]
  const [title, setTitle] = useState(original.title),
    [changed, setChanged] = useState(false),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState<'reset' | 'discard' | null>(null)
  const [cover, setCover] = useState(original.cover)
  const [coverLine, setCoverLine] = useState(v?.coverLine ?? original.title)
  const [artwork, setArtwork] = useState(v?.artwork ?? (localImage(original.cover) ? original.cover : ''))
  const [aiArtwork, setAiArtwork] = useState(!!v?.aiArtwork)
  const [appliedLine, setAppliedLine] = useState(coverLine)
  const lineEdited = coverLine !== appliedLine
  const [tags, setTags] = useState(original.tags.join(' '))
  const [imageNote, setImageNote] = useState(v?.imageNote)
  const coverFile = useRef<HTMLInputElement>(null),
    replaceFile = useRef<HTMLInputElement>(null)
  const [custom, setCustom] = useState(false)
  const [topicEdit, setTopicEdit] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const sid = s.space!.id
  const editor = useMinimalTiptapEditor({
    content: original.html,
    output: 'html',
    onUpdate: () => setChanged(true),
    placeholder: '为这个平台调整正文…',
    uploader: (file) => upload(sid, file),
    editorProps: { attributes: { 'aria-label': '平台正文' }, transformPastedHTML: (html) => cleanHtml(html) },
  })
  async function save(reset = false) {
    if (!editor || busy || (!reset && lineEdited)) return
    setBusy(true)
    try {
      const variants = { ...d.variants }
      if (reset) delete variants[channel]
      else
        variants[channel] = {
          ...v,
          ...(v?.alternatives
            ? {
                alternatives: [...new Set([original.title, ...v.alternatives])]
                  .filter((t) => t !== title)
                  .slice(0, 4),
              }
            : {}),
          title,
          html: editor.getHTML(),
          baseRevision: v?.baseRevision ?? d.revision,
          ...(custom ? { cover, coverLine: coverLine.slice(0, 256), artwork, aiArtwork } : {}),
          imageNote,
          ...(topicEdit ? { tags: tags.split(/[，,＃#\s]+/u).filter(Boolean) } : {}),
        }
      s.patch({ variants })
      await s.flush()
      toast.success(reset ? '已改回跟随主稿' : '已保存' + names[channel] + '独立稿')
      back()
    } catch (e) {
      err(e)
      if (s.curr.current?.revision === d.revision) back()
    } finally {
      setBusy(false)
    }
  }
  async function changePicture(which: 'cover' | 'replace' | 'draw', file?: File) {
    if (!editor || busy || (channel !== 'wechat' && channel !== 'xhs')) return
    setBusy(true)
    try {
      if (which === 'draw') {
        setCover(await platformCover(sid, channel, coverLine, artwork || undefined, aiArtwork))
        setCustom(true)
        setAppliedLine(coverLine)
      } else if (file) {
        const src = await upload(sid, file)
        if (which === 'cover') {
          setCover(src)
          setArtwork(src)
          setCustom(true)
          setAiArtwork(false)
          setAppliedLine(coverLine)
        } else {
          const root = fragment(editor.getHTML())
          const img = root.querySelector('img') || root.ownerDocument.createElement('img')
          img.setAttribute('src', src)
          img.alt = file.name
          if (!img.parentNode) root.append(img)
          editor.commands.setContent(root.innerHTML)
          setImageNote('手动配图')
        }
      }
      setChanged(true)
    } catch (e) {
      err(e)
    } finally {
      setBusy(false)
    }
  }
  const askBack = () => {
    if (!busy) {
      if (changed) setConfirm('discard')
      else back()
    }
  }
  return (
    <Dialog title={names[channel] + ' · 单独编辑'} large close={askBack}>
      <div className="v-head">
        <div>
          <strong>{v ? '独立稿 · 基于 v' + v.baseRevision : '从主稿开始'}</strong>
          <p className="hint">这里的改动只用于当前平台，主稿保持原样。</p>
        </div>
      </div>
      {editor && (
        <Toolbar
          editor={editor}
          variant
          photo={() => input.current?.click()}
          open={() => {}}
          tidy={() => editor.chain().focus().setContent(cleanHtml(editor.getHTML(), true)).run()}
        />
      )}
      <input
        type="file"
        ref={input}
        hidden
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f)
            try {
              const src = await upload(sid, f)
              editor
                ?.chain()
                .focus()
                .insertContent({ type: 'image', attrs: { src, alt: f.name } })
                .run()
            } catch (e) {
              err(e)
            }
        }}
      />
      <div className="form-scroll vpage">
        <input
          maxLength={2000}
          className="field"
          aria-label="平台标题"
          value={title}
          placeholder="平台标题"
          onChange={(e) => {
            setTitle(e.target.value)
            setChanged(true)
          }}
        />
        {v?.alternatives?.length ? (
          <div className="ai-alts">
            备选标题
            {[...new Set([original.title, ...v.alternatives])]
              .filter((t) => t !== title)
              .map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    setTitle(t)
                    setChanged(true)
                  }}
                >
                  {t}
                </button>
              ))}
          </div>
        ) : null}
        {(channel === 'wechat' || channel === 'xhs') && (
          <div className="ai-controls">
            {cover && localImage(cover) && <img src={cover} alt="当前封面" />}
            <section>
              <div className="ai-line">
                <label htmlFor="topics">平台话题</label>
                <input
                  id="topics"
                  className="field"
                  value={tags}
                  onChange={(e) => {
                    setTags(e.target.value)
                    setTopicEdit(true)
                    setChanged(true)
                  }}
                  placeholder="用空格分开"
                />
              </div>
              <div className="ai-line">
                <label htmlFor="headline">封面文字</label>
                <input
                  id="headline"
                  className="field"
                  value={coverLine}
                  maxLength={80}
                  onChange={(e) => {
                    setCoverLine(e.target.value)
                    setChanged(true)
                  }}
                />
                <button
                  className="btn"
                  disabled={busy || !coverLine.trim()}
                  onClick={() => changePicture('draw')}
                >
                  重绘封面
                </button>
              </div>
              <div className="ai-line">
                <button className="btn" disabled={busy} onClick={() => coverFile.current?.click()}>
                  上传封面
                </button>
                <button className="btn" disabled={busy} onClick={() => replaceFile.current?.click()}>
                  替换首张配图
                </button>
                <span className="hint" style={{ margin: 0 }}>
                  {lineEdited ? (
                    <button onClick={() => setCoverLine(appliedLine)}>撤销封面文字修改</button>
                  ) : (
                    '改字后点重绘生效'
                  )}
                </span>
              </div>
              <input
                aria-label="选择封面"
                hidden
                type="file"
                ref={coverFile}
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) void changePicture('cover', f)
                }}
              />
              <input
                aria-label="选择配图"
                hidden
                type="file"
                ref={replaceFile}
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) void changePicture('replace', f)
                }}
              />
            </section>
          </div>
        )}
        <p className="hint">
          {channel === 'xhs'
            ? '小红书长文 · 导出转为纯文本并补话题，推送时附带本地图片。'
            : channel === 'wechat'
              ? '公众号标题单独提交。外链及图片请在草稿箱核对。'
              : '可直接粘贴带格式的内容。'}
          {changed ? ' 有未保存改动。' : ''}
        </p>
        <div className="minimal-tiptap-editor">
          <EditorContent editor={editor} />
        </div>
      </div>
      <footer>
        {confirm ? (
          <>
            <span className="grow">
              {confirm === 'discard' ? '放弃未保存改动？' : '改回跟随主稿？已存内容仍在版本记录中。'}
            </span>
            <button className="btn" onClick={() => setConfirm(null)}>
              取消
            </button>
            <button
              className="btn primary"
              disabled={busy}
              onClick={() => (confirm === 'discard' ? back() : void save(true))}
            >
              确认
            </button>
          </>
        ) : (
          <>
            <button className="btn" onClick={askBack}>
              <ArrowLeft />
              返回
            </button>
            {v && (
              <button className="btn" onClick={() => setConfirm('reset')}>
                <RotateCcw />
                跟随主稿
              </button>
            )}
            <span className="grow" />
            {changed && (
              <button className="icon" title="撤销" onClick={() => editor?.commands.undo()}>
                <Undo2 />
              </button>
            )}
            <button className="btn primary" disabled={busy || !editor || lineEdited} onClick={() => save()}>
              <Save />
              保存平台稿
            </button>
          </>
        )}
      </footer>
    </Dialog>
  )
}
