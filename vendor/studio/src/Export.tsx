import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import {
  Check,
  ChevronDown,
  ClipboardCopy,
  Copy,
  Download,
  FileArchive,
  FileCode2,
  ImageDown,
  LockKeyhole,
  PenLine,

} from 'lucide-react'
import { toast } from 'sonner'
import { Brand, Dialog } from './ui'
import { copy, err, flip, localImage, names, platforms, safeFile, saveBlob, type Doc } from './studio'
import { channelPost, formatPost, type Channel, type PostOutput } from './formats'
import { fragment, imageSource } from './formats/html'
import { pack, copyPage } from './formats/pack'
import './export.css'

const formats: Channel[] = [...platforms, 'markdown']

function previewMarkup(html: string) {
  // The copy payload retains valid links. The preview itself cannot navigate.
  const root = fragment(html)
  for (const a of root.querySelectorAll('a')) {
    a.title = a.getAttribute('href') || ''
    a.removeAttribute('href')
  }
  return root.innerHTML
}

async function downloadCover(src: string, base: string) {
  if (!localImage(src)) return
  const res = await fetch(src, { mode: 'same-origin', redirect: 'error' })
  const blob = await res.blob()
  if (!res.ok || !/^image\/(jpeg|png|gif|webp)$/i.test(blob.type))
    throw new Error('封面读取失败，请重新选择图片。')
  saveBlob(blob, base + '-封面.' + blob.type.slice(6).replace('jpeg', 'jpg'))
}

interface ExportProps {
  d: Doc
  close: () => void
  initialChannel?: Channel
  onEdit: (channel: Channel) => void

}

export function Export({ d, close, initialChannel, onEdit }: ExportProps) {
  const personal = /私密|私有|private/i.test(d.kind + ' ' + d.status)
  const first: Channel = personal
    ? 'markdown'
    : d.channels[0] || (d.kind === '小红书笔记' ? 'xhs' : d.kind === '博客' ? 'blog' : 'wechat')
  const [active, setActive] = useState<Channel>(initialChannel || first)
  const [selected, setSelected] = useState<Channel[]>(personal || !d.channels.length ? [first] : d.channels)
  const [view, setView] = useState<{ doc: Doc; channel: Channel; content?: PostOutput; error?: string }>()
  const [packing, setPacking] = useState(false)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    let cancelled = false
    formatPost(d, active)
      .then((content) => {
        if (!cancelled) setView({ doc: d, channel: active, content })
      })
      .catch((e) => {
        if (!cancelled)
          setView({ doc: d, channel: active, error: e instanceof Error ? e.message : '暂时无法生成预览。' })
      })
    return () => {
      cancelled = true
    }
  }, [active, d])

  const current = view?.channel === active && view.doc === d ? view : undefined
  const content = current?.content
  const imageAlert = content?.warnings.find((w) => /未抓取|读取失败/.test(w))
  const plain = active === 'xhs' || active === 'markdown'
  const suffix = plain ? (active === 'markdown' ? 'md' : 'txt') : 'html'
  const post = channelPost(d, active)
  const independent = !!d.variants?.[active]

  const title = safeFile(post.title)
  const src = imageSource(post.cover)
  const cover = localImage(src) ? src : ''
  const preview = useMemo(() => {
    if (!content) return ''
    if (!plain) return previewMarkup(content.html)
    // Do not let megabytes of raw image data dominate the Markdown preview.
    return active === 'markdown'
      ? content.text.replace(
          /data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/]+=*/gi,
          'data:image/$1;base64,…'
        )
      : content.text
  }, [active, content, plain])

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const delta: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      Home: -index,
      End: formats.length - index - 1,
    }
    if (!(event.key in delta)) return
    event.preventDefault()
    const i = (index + delta[event.key] + formats.length) % formats.length
    setActive(formats[i])
    event.currentTarget.parentElement?.querySelectorAll('button')[i]?.focus()
  }
  function saveCurrent() {
    if (!content) return
    const type = plain ? (active === 'markdown' ? 'text/markdown' : 'text/plain') : 'text/html'
    const file = plain ? content.text : copyPage(content.html, names[active])
    saveBlob(new Blob([file], { type: type + ';charset=utf-8' }), title + '-' + names[active] + '.' + suffix)
  }
  async function saveZip() {
    if (!selected.length || packing) return
    setPacking(true)
    try {
      const { blob, warnings } = await pack(d, selected)
      const label =
        selected.length === 1
          ? channelPost(d, selected[0]).title
          : selected.every((channel) => d.variants?.[channel])
            ? '多平台'
            : d.title
      saveBlob(blob, safeFile(label) + '-发布包.zip')
      toast.success(warnings.length ? '已生成 ZIP，图片和链接提示见「导出说明」。' : '已生成 ZIP。')
    } catch (e) {
      err(e)
    } finally {
      setPacking(false)
    }
  }

  return (
    <Dialog title="预览与导出" large close={close}>
      <div className="ex-shell">
        <div role="tablist" aria-label="预览格式" className="ex-tabs">
          {formats.map((id, index) => (
            <button
              key={id}
              role="tab"
              id={'ex-' + id}
              aria-selected={active === id}
              aria-controls="ex-preview"
              tabIndex={active === id ? 0 : -1}
              onKeyDown={(e) => navigate(e, index)}
              onClick={() => setActive(id)}
            >
              {id === 'markdown' ? <FileCode2 aria-hidden /> : <Brand id={id} />}
              {names[id]}
            </button>
          ))}
        </div>

        <div className="ex-layout">
          <div className="ex-stage">
            <div className="ex-versionbar">
              <span data-independent={independent} role="status">
                {independent ? '独立版' : '沿用主文'}
              </span>
              <button className="btn" onClick={() => onEdit(active)} disabled={packing}>
                <PenLine />
                单独编辑
              </button>
            </div>
            <div
              className="ex-page"
              key={active}
              id="ex-preview"
              role="tabpanel"
              aria-labelledby={'ex-' + active}
              tabIndex={0}
            >
              {!content ? (
                <p role="status" className="ex-wait">
                  {current?.error || '正在生成预览…'}
                </p>
              ) : (
                <div className="ex-sheet">
                  {cover && d.variants?.[active]?.cover && (
                    <img className="ai-export-image" alt="平台封面" src={cover} />
                  )}
                  {active !== 'blog' && active !== 'markdown' && (
                    <div className="ex-headline">
                      <strong>{post.title || '无标题'}</strong>
                      <small>标题单独复制</small>
                    </div>
                  )}
                  {plain ? (
                    <>
                      <pre className={'ex-text ex-' + active}>{preview || '暂无正文'}</pre>
                      {active === 'xhs' &&
                        Array.from(
                          fragment(post.html).querySelectorAll('img'),
                          (img) => img.getAttribute('src') || ''
                        )
                          .filter(localImage)
                          .map((url, i) => (
                            <img className="ai-export-image" key={i} src={url} alt="笔记配图" />
                          ))}
                    </>
                  ) : (
                    <div className="ex-article" dangerouslySetInnerHTML={{ __html: preview }} />
                  )}
                </div>
              )}
              {content &&
                (content.warnings.length > 0 || (active === 'markdown' && preview !== content.text)) && (
                  <div className="ex-notes">
                    {active === 'markdown' && preview !== content.text && (
                      <p>预览折叠了图片编码，复制和下载会保留完整内容。</p>
                    )}
                    {content.warnings
                      .filter((warning) => warning !== imageAlert)
                      .map((warning) => (
                        <p key={warning}>{warning}</p>
                      ))}
                  </div>
                )}
            </div>
          </div>

          <div className="ex-actions">
            {imageAlert && (
              <p className="ex-alert" role="status">
                {imageAlert}
              </p>
            )}
            <div className="ex-tools">
              <button
                className="btn primary ex-main"
                disabled={!content || !preview.trim()}
                onClick={() => content && copy(content.text, plain ? undefined : content.html)}
              >
                <ClipboardCopy />
                复制正文
              </button>
              <button className="btn ex-save" disabled={!content} onClick={saveCurrent}>
                <Download />
                下载 {suffix.toUpperCase()}
              </button>
              <button className="btn" disabled={!post.title.trim()} onClick={() => copy(post.title)}>
                <Copy />
                复制标题
              </button>
              <button
                className="btn"
                disabled={!cover}
                onClick={() => downloadCover(cover, title).catch(err)}
                title={!cover ? '请先选择本地封面' : '下载封面'}
              >
                <ImageDown />
                下载封面
              </button>
            </div>
            <div className="ex-batch">
              <h3>打包格式</h3>
              <button
                className="ex-toggle"
                aria-expanded={expanded}
                aria-controls="ex-choices"
                onClick={() => setExpanded((value) => !value)}
              >
                打包格式 · {selected.length} <ChevronDown />
              </button>
              <div
                className="ex-choices"
                id="ex-choices"
                data-expanded={expanded}
                role="group"
                aria-label="打包格式"
              >
                {formats.map((id) => (
                  <label key={id}>
                    <input
                      type="checkbox"
                      checked={selected.includes(id)}
                      disabled={packing}
                      onChange={() => setSelected((list) => flip(list, id))}
                    />
                    <span aria-hidden="true">
                      <Check />
                    </span>
                    {names[id]}
                  </label>
                ))}
              </div>
              <button className="btn ex-zip" disabled={packing || !selected.length} onClick={saveZip}>
                <FileArchive />
                {packing ? '正在打包…' : '下载 ZIP'}
                <span aria-label={selected.length + ' 种格式'}>{selected.length}</span>
              </button>
            </div>
            <p className="ex-private">
              <LockKeyhole />
              {personal
                ? '私密随笔只保存在个人工作区，请妥善保管导出文件。'
                : '导出只生成文件，不会发布到官网或其他平台。'}
            </p>
          </div>
        </div>
      </div>
    </Dialog>
  )
}
