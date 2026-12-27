import { useEffect, useRef, useState } from 'react'
import { EditorContent, type Editor } from '@tiptap/react'
import { useMinimalTiptapEditor } from './components/minimal-tiptap/hooks/use-minimal-tiptap'
import { useTiptapEditor } from './components/minimal-tiptap/hooks/use-tiptap-editor'
import {
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Quote,
  ImagePlus,
  Link2,
  Undo2,
  Redo2,
  ChevronDown,
  Highlighter,
  Ellipsis,
  WandSparkles,
  CodeXml,
  Table2,
  RemoveFormatting,
  Strikethrough,
  AlignCenter,
  Minus,
  NotebookPen,
  Images,
  Clock3,
  TextCursorInput,
  SquarePen,
  FileInput,
} from 'lucide-react'
import { Icon, type Popup } from './ui'
import { cleanHtml, toText } from './formats'
import { err, upload, localImage, type Doc } from './studio'
import type { Studio } from './useStudio'
import { toast } from 'sonner'

export function Toolbar({
  editor,
  open,
  tidy,
  photo,
  variant = false,
}: {
  variant?: boolean
  editor: Editor
  open: (p: Popup) => void
  tidy: () => void
  photo: () => void
}) {
  useTiptapEditor(editor)
  const more = useRef<HTMLDetailsElement>(null)
  const cmd = () => editor.chain().focus()
  const level = editor.getAttributes('heading').level || 0
  useEffect(() => {
    function close(e: Event) {
      if (more.current && !more.current.contains(e.target as Node)) more.current.open = false
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [])
  return (
    <div className="tool">
      <div className="tool-inner">
        <div className="tools">
          <Icon label="撤销 ⌘Z" disabled={!editor.can().undo()} action={() => cmd().undo().run()}>
            <Undo2 />
          </Icon>
          <Icon label="重做 ⇧⌘Z" disabled={!editor.can().redo()} action={() => cmd().redo().run()}>
            <Redo2 />
          </Icon>
          <i />
          <label className="heading-select">
            {level ? '标题 ' + level : '正文'}
            <ChevronDown />
            <select
              aria-label="段落样式"
              value={level}
              onChange={(e) => {
                const level = Number(e.target.value) as 0 | 1 | 2 | 3 | 4 | 5 | 6
                if (level) cmd().setHeading({ level }).run()
                else cmd().setParagraph().run()
              }}
            >
              {['正文', '标题 1', '标题 2', '标题 3', '标题 4', '标题 5', '标题 6'].map((s, i) => (
                <option key={i} value={i}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <i />
          <Icon label="粗体 ⌘B" active={editor.isActive('bold')} action={() => cmd().toggleBold().run()}>
            <Bold />
          </Icon>
          <Icon label="斜体 ⌘I" active={editor.isActive('italic')} action={() => cmd().toggleItalic().run()}>
            <Italic />
          </Icon>
          <Icon
            label="下划线 ⌘U"
            active={editor.isActive('underline')}
            action={() => cmd().toggleUnderline().run()}
          >
            <Underline />
          </Icon>
          <Icon
            label="高亮"
            active={editor.isActive('highlight')}
            action={() => cmd().toggleHighlight({ color: '#ffdf95' }).run()}
          >
            <Highlighter />
          </Icon>
          <i />
          <Icon
            label="无序列表"
            active={editor.isActive('bulletList')}
            action={() => cmd().toggleBulletList().run()}
          >
            <List />
          </Icon>
          <Icon
            label="有序列表"
            active={editor.isActive('orderedList')}
            action={() => cmd().toggleOrderedList().run()}
          >
            <ListOrdered />
          </Icon>
          <Icon
            label="引用"
            active={editor.isActive('blockquote')}
            action={() => cmd().toggleBlockquote().run()}
          >
            <Quote />
          </Icon>
          <Icon
            label="编辑链接"
            active={editor.isActive('link')}
            action={() => {
              if (!variant) {
                open('link')
                return
              }
              const href = window.prompt(
                '网址（留空移除链接）',
                editor.getAttributes('link').href || 'https://'
              )
              if (href === null) return
              if (!href) cmd().extendMarkRange('link').unsetLink().run()
              else if (/^https?:\/\/[^\s]+$/i.test(href))
                cmd().extendMarkRange('link').setLink({ href }).run()
              else toast.error('请填写完整网址')
            }}
          >
            <Link2 />
          </Icon>
          <Icon label="插入图片" action={photo}>
            <ImagePlus />
          </Icon>
        </div>
        <details
          ref={more}
          className="more"
          onKeyDown={(e) => {
            if (e.key === 'Escape') more.current!.open = false
          }}
        >
          <summary className="icon" title="更多格式" aria-label="更多格式">
            <Ellipsis />
          </summary>
          <div
            className="menu"
            onClick={(e) => {
              if ((e.target as Element).closest('button')) more.current!.open = false
            }}
          >
            {!variant && (
              <>
                <button onClick={() => open('clip')}>
                  <NotebookPen />
                  选段存为摘录
                </button>
                <button onClick={() => open('import')}>
                  <FileInput />
                  导入内容
                </button>
                <button onClick={() => open('source')}>
                  <CodeXml />
                  查看与编辑 HTML
                </button>
                <hr />
              </>
            )}
            <button onClick={() => cmd().toggleStrike().run()}>
              <Strikethrough />
              删除线
            </button>
            <button onClick={() => cmd().toggleTextAlign('center').run()}>
              <AlignCenter />
              居中
            </button>
            <button onClick={() => cmd().toggleCodeBlock().run()}>
              <CodeXml />
              代码块
            </button>
            <button onClick={() => cmd().setHorizontalRule().run()}>
              <Minus />
              分隔线
            </button>
            {editor.isActive('table') ? (
              <>
                <button onClick={() => cmd().addColumnAfter().run()}>添加一列</button>
                <button onClick={() => cmd().addRowAfter().run()}>添加一行</button>
                <button onClick={() => cmd().deleteTable().run()}>删除表格</button>
              </>
            ) : (
              <button onClick={() => cmd().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>
                <Table2 />
                插入表格
              </button>
            )}
            <button onClick={() => cmd().unsetAllMarks().clearNodes().run()}>
              <RemoveFormatting />
              清除格式
            </button>
            <label className="palette">
              文字颜色
              <input
                type="color"
                aria-label="文字颜色"
                onChange={(e) => cmd().setColor(e.target.value).run()}
              />
            </label>
          </div>
        </details>
        <button className="tidy" onClick={tidy}>
          <WandSparkles />
          清理排版
        </button>
      </div>
    </div>
  )
}

export function Writer({
  s,
  d,
  open,
  bind,
  generate,
}: {
  s: Studio
  d: Doc
  open: (p: Popup) => void
  bind: (e: Editor | null) => void
  generate: () => void
}) {
  const [tidying, setTidying] = useState(false)
  const file = useRef<HTMLInputElement>(null),
    title = useRef<HTMLTextAreaElement>(null)
  const sid = s.space!.id
  const editor = useMinimalTiptapEditor({
    content: d.html,
    placeholder: '从这里开始写，或粘贴网页、公众号图文…',
    output: 'html',
    uploader: (file) => upload(sid, file),
    onUpdate: (value) => s.patch({ html: String(value) }),
    editorProps: {
      attributes: { 'aria-label': '正文', spellcheck: 'false', lang: 'zh-CN' },
      transformPastedHTML: (html) => cleanHtml(html),
      handlePaste(_, e) {
        const raw = e.clipboardData?.getData('text/html')
        if (!raw) return false
        if (
          e.clipboardData?.files.length &&
          !toText(raw)
            .replace(/〔[^〕]*〕/g, '')
            .trim()
        )
          return false
        e.preventDefault()
        const cleaned = cleanHtml(raw)
        if (!cleaned) {
          toast.error('没有找到可插入的正文')
          return true
        }
        const keep = new Blob([raw]).size <= 4 * 1024 * 1024
        s.patch({ raw: keep ? raw : '' })
        editor?.chain().focus().insertContent(cleaned).run()
        toast.success(
          keep
            ? '已粘贴图文，原始 HTML 可在「更多格式」中查看'
            : '已粘贴图文，原始 HTML 超过 4 MB，未单独存储源码'
        )
        return true
      },
    },
  })
  useEffect(() => {
    bind(editor)
    return () => bind(null)
  }, [editor, bind])
  useEffect(() => {
    const el = title.current
    if (!el) return
    const resize = () => {
      el.style.height = '0'
      el.style.height = el.scrollHeight + 'px'
    }
    const watch = new ResizeObserver(resize)
    watch.observe(el.parentElement!)
    resize()
    return () => watch.disconnect()
  }, [d.title, editor])
  const beganEmpty = useRef(!d.title && !d.html)
  useEffect(() => {
    if (beganEmpty.current) title.current?.focus()
  }, [editor])
  async function tidy() {
    if (!editor || tidying) return
    if (editor.isEmpty) {
      toast('写入或粘贴内容后再整理')
      return
    }
    setTidying(true)
    try {
      await s.version('清理排版前')
      if (!editor.isDestroyed) editor.chain().focus().setContent(cleanHtml(editor.getHTML(), true)).run()
      toast.success('已清理空行、空格与冗余样式。可撤销或从版本恢复')
    } catch (e) {
      err(e)
    } finally {
      setTidying(false)
    }
  }
  const count = editor?.getText().replace(/\s/g, '').length || 0
  const remote = (d.html.match(/<img\b[^>]*\ssrc=["']https?:/gi) || []).length
  return (
    <div className="writer">
      {editor && <Toolbar editor={editor} open={open} photo={() => file.current?.click()} tidy={tidy} />}
      <input
        ref={file}
        hidden
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        onChange={async (e) => {
          const images = Array.from(e.target.files || [])
          e.target.value = ''
          try {
            for (const f of images) {
              const src = await upload(sid, f)
              if (editor && !editor.isDestroyed)
                editor
                  .chain()
                  .focus()
                  .insertContent({ type: 'image', attrs: { src, alt: f.name } })
                  .run()
            }
          } catch (e) {
            err(e)
          }
        }}
      />
      <div className="paper-scroll">
        <article className="paper">
          <textarea
            aria-label="文稿标题"
            className="title"
            rows={1}
            ref={title}
            placeholder="无标题"
            maxLength={2000}
            value={d.title}
            onChange={(e) => s.patch({ title: e.target.value.replace(/\n/g, '') })}
            onKeyDown={(e) => {
              if (!e.nativeEvent.isComposing && e.key === 'Enter') {
                e.preventDefault()
                editor?.commands.focus('start')
              }
            }}
          />
          <div className="byline">
            <span>
              <TextCursorInput />
              {count} 字
            </span>
            <span>
              <Clock3 />约 {Math.max(1, Math.ceil(count / 400))} 分钟阅读
            </span>

            <button onClick={() => open('source')} title="查看与编辑 HTML">
              <CodeXml />
              源码
            </button>
          </div>
          {d.cover && localImage(d.cover) ? (
            <div className="hero">
              <img src={d.cover} alt="文稿封面" onClick={() => open('cover')} />
              <button onClick={() => open('cover')}>
                <SquarePen />
                更换封面
              </button>
            </div>
          ) : (
            <div className="empty-cover">
              <button onClick={() => open('cover')}>
                <Images />
                添加封面
              </button>
              <button onClick={generate}>
                <WandSparkles />
                一键生成
              </button>
            </div>
          )}
          {remote > 0 && (
            <button className="warn" onClick={() => open('source')}>
              {remote} 张外链图片未加载，点此收纳微信配图或用本地图片替换
            </button>
          )}
          <div className="minimal-tiptap-editor">
            <EditorContent editor={editor} />
          </div>
        </article>
      </div>
    </div>
  )
}
