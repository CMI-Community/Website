import { useState, useEffect, useRef, useCallback } from 'react'
import { toast } from 'sonner'
import type { Editor } from '@tiptap/react'
import {
  Send,
  Sparkles,
  Plus,
  ChevronsUpDown,
  FileText,
  Lightbulb,
  FolderOpen,
  PanelLeft,
  PanelRight,
  ArrowUpRight,
  ArrowDownToLine,
  BookmarkPlus,
  Check,
  Search,
  FileClock,
  Images,
  LockKeyhole,
  LibraryBig,
  Monitor,
  Plug,
  Maximize,
  Minimize,
  RefreshCw,
  NotebookPen,
  ChevronRight,

  Unlink,
  PenLine,
  BookOpenText,
  Newspaper,
  CircleCheck,
  Save,
  AlertCircle,
  Menu,
  SquarePen,
} from 'lucide-react'
import { useStudio, type Studio } from './useStudio'
import { Dialog, Dot, Icon, type Popup, type Panel } from './ui'
import { cleanHtml, fromText } from './formats'
import { err, kinds, type Asset } from './studio'
import { Writer } from './Writer'
import { Importer } from './Importers'
import { Inspector } from './Inspector'
import { Library } from './Library'
import { CoverMaker } from './CoverMaker'
import { quickCover } from './saveCover'
import { Export } from './Export'
import { References } from './References'

import { VariantEditor } from './VariantEditor'
import type { Channel } from './formats'

const descriptions = [
  '编辑长文，支持多渠道导出',
  '快速记下一段灵感',
  '为微信公众号整理图文',
  '准备图文、话题与封面',
  '保存到私有空间，不预选渠道',
]
const glyphs = [BookOpenText, Lightbulb, Newspaper, NotebookPen, LockKeyhole]
function Popups({
  s,
  p,
  show,
  editor,
  preset,
  choose,
  create,
  save,
}: {
  s: Studio
  p: Popup
  show: (p: Popup) => void
  editor: Editor | null
  preset: string
  choose: (id: string) => void
  create: (kind: string) => void
  save: (label: string) => void
}) {
  const close = () => show(null),
    d = s.doc
  const [value, setValue] = useState(p === 'link' ? editor?.getAttributes('link').href || 'https://' : '')
  if (!p) return null
  if (p === 'library')
    return <Library docs={s.docs} preset={preset} pick={choose} create={() => show('new')} close={close} />

  if (p === 'cover' && d) return <CoverMaker s={s} d={d} close={close} />
  if (p === 'import' || p === 'newAsset' || p === 'source' || p === 'clip')
    return <Importer s={s} editor={editor} close={close} mode={p} />
  if (p === 'new')
    return (
      <Dialog title="新建文稿" close={close}>
        <div className="form-scroll choose-kind">
          {kinds.map((k, i) => {
            const Glyph = glyphs[i]
            return (
              <button key={k} onClick={() => create(k)}>
                <Glyph />
                <div>
                  {k}
                  <small>{descriptions[i]}</small>
                </div>
                <ChevronRight />
              </button>
            )
          })}
        </div>
        <footer>
          <button className="btn" onClick={() => show('import')}>
            <ArrowDownToLine />
            从已有内容导入
          </button>
        </footer>
      </Dialog>
    )
  if (p === 'integration') return <References s={s} editor={editor} close={close} />
  const workspace = p === 'workspace',
    link = p === 'link'
  function submit() {
    if (workspace) {
      if (!value.trim()) return
      void s.createSpace(value.trim())
    } else if (link && editor) {
      try {
        const url = new URL(value)
        if (!['https:', 'http:', 'mailto:'].includes(url.protocol)) throw Error()
        if (editor.state.selection.empty && !editor.isActive('link'))
          editor
            .chain()
            .focus()
            .insertContent({
              type: 'text',
              text: value,
              marks: [{ type: 'link', attrs: { href: url.href } }],
            })
            .run()
        else editor.chain().focus().extendMarkRange('link').setLink({ href: url.href }).run()
      } catch {
        toast.error('请填写完整有效的网址')
        return
      }
    } else {
      save(value)
    }
    close()
  }
  return (
    <Dialog title={workspace ? '切换编辑空间' : link ? '编辑链接' : '保存版本'} close={close}>
      <div className="stack form-scroll">
        {workspace && (
          <>
            {s.spaces.map((w) => (
              <button
                key={w.id}
                className="space-item row"
                onClick={() => {
                  close()
                  if (w.id !== s.space!.id) void s.enter(w)
                }}
              >
                <FolderOpen />
                {w.name}
                {w.id === s.space!.id && <Check />}
              </button>
            ))}
            <hr />
            <p className="hint">创建一个空白空间，文稿和素材分别存储。仅当前登录的管理员可见。</p>
          </>
        )}
        <input
          className="field"
          autoFocus
          aria-label={workspace ? '新空间名称' : link ? '网址' : '版本名称'}
          value={value}
          placeholder={workspace ? '新空间名称' : link ? 'https://' : '版本名称，例如「发给伙伴前」'}
          maxLength={link ? 2000 : 100}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (!e.nativeEvent.isComposing && e.key === 'Enter') submit()
          }}
        />
      </div>
      <footer>
        {link && editor?.isActive('link') && (
          <button
            className="btn"
            onClick={() => {
              editor.chain().focus().extendMarkRange('link').unsetLink().run()
              close()
            }}
          >
            <Unlink />
            移除链接
          </button>
        )}
        <button className="btn primary" onClick={submit} disabled={workspace && !value.trim()}>
          {workspace ? '创建空间' : link ? '应用' : '保存版本'}
        </button>
      </footer>
    </Dialog>
  )
}

export default function App() {
  const s = useStudio(),
    d = s.doc
  const [popup, setPopup] = useState<Popup>(new URLSearchParams(location.search).has("clip") ? "integration" : null),
    [tab, setTab] = useState<Panel>('文稿'),
    [preset, setPreset] = useState('')
  const [left, setLeft] = useState(innerWidth > 850),
    [right, setRight] = useState(innerWidth > 1080),
    [focus, setFocus] = useState(false)

  const [channel, chooseChannel] = useState<Channel>()
  const ref = useRef<Editor | null>(null)
  const [boundEditor, setBoundEditor] = useState<Editor | null>(null)
  const bind = useCallback((e: Editor | null) => {
    ref.current = e
    setBoundEditor(e)
  }, [])
  const hideLeft = () => {
    if (innerWidth <= 850) setLeft(false)
  }
  function showPanel(t: Panel) {
    hideLeft()
    setFocus(false)
    setRight(true)
    setTab(t)
  }
  function show(p: Popup) {
    if (p === 'library' || p === 'import' || p === 'new') hideLeft()
    if (p === 'newAsset' || p === 'clip') showPanel('素材')
    if (p === 'clip' && ref.current?.state.selection.empty) {
      toast('请先在正文中选中要收纳的文字')
      return
    }
    if (p === 'export' || p === 'route' || p === 'ai') {

      hideLeft()
      if (!d) {
        toast('请先选择或创建文稿')
        return
      }
      chooseChannel(undefined)
      s.flush()
        .then(() => setPopup(p))
        .catch(() => {})
      return
    }
    setPopup(p)
  }
  function library(status = '') {
    setPreset(status)
    hideLeft()
    show('library')
  }
  function wrote() {
    hideLeft()
    setTab('文稿')
    if (innerWidth <= 1080) setRight(false)
    setPopup(null)
  }
  async function select(id: string) {
    wrote()
    await s.select(id)
  }
  async function create(kind: string) {
    wrote()
    await s.create({
      kind,
      channels:
        kind === '公众号文章'
          ? ['wechat']
          : kind === '小红书笔记'
            ? ['xhs']
            : kind === '博客'
              ? ['blog']
              : [],
    })
  }
  async function save(name: string) {
    try {
      const v = await s.version(name)
      toast.success('已保存版本「' + v.label + '」')
    } catch (e) {
      err(e)
    }
  }
  function applyAsset(a: Asset, how: 'insert' | 'cover' | 'start') {
    const ed = ref.current
    const pic = a.kind === '图片'
    const html = pic ? '<img src="' + a.url.replace(/"/g, '%22') + '">' : a.html || fromText(a.title)
    const link = document.createElement('a')
    if (!pic && /^https?:/.test(a.url)) {
      link.href = a.url
      link.textContent = a.title || '原文'
    }
    const part = cleanHtml(html + (link.href ? '<p>' + link.outerHTML + '</p>' : ''))
    if (how === 'start') {
      wrote()
      void s.create({ kind: '想法', title: a.title, html: part, sources: [a.id], cover: pic ? a.url : '' })
      return
    }
    if (!d || !ed) return
    if (how === 'insert') ed.chain().focus().insertContent(part).run()
    s.patch({
      sources: Array.from(new Set([...d.sources, a.id])),
      ...(how === 'cover' ? { cover: a.url } : {}),
    })
    toast.success(how === 'cover' ? '已设为封面' : '已插入正文并关联素材')
    if (innerWidth <= 1080) setRight(false)
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (popup || !s.space || e.isComposing) return
      if (e.key === 'Escape') {
        setFocus(false)
        hideLeft()
        if (innerWidth <= 1080) setRight(false)
      }
      if (!e.metaKey && !e.ctrlKey) return
      if (e.key.toLowerCase() === 's' && d) {
        e.preventDefault()
        if (e.shiftKey) show('save')
        else void save('')
      }
      if (e.key.toLowerCase() === 'k') {
        e.preventDefault()
        library()
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  })
  useEffect(() => {
    const f = () => {
      if (innerWidth <= 850) setLeft(false)
      if (innerWidth <= 1080) setRight(false)
    }
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  useEffect(() => {
    document.title = (d?.title || '内容编辑中心') + ' · CMI Studio'
  }, [d?.title])
  const spaceId = s.space?.id
  useEffect(() => {
    if (spaceId) {
      if (innerWidth <= 850) setLeft(false)
      if (innerWidth <= 1080) setRight(false)
      setTab('文稿')
      setPopup(new URLSearchParams(location.search).has('clip')?'integration':null)
      setFocus(false)
    }
  }, [spaceId])
  if (!s.space)
    return (
      <div className="empty">
        <img src="/studio-assets/logo.png" alt="CMI" />
        {s.fatal || '正在打开编辑空间…'}
        {s.fatal && (
          <button className="btn" onClick={() => location.reload()}>
            重试
          </button>
        )}
      </div>
    )
  const recent = s.docs.slice(0, 10)
  const openedLeft = left && !focus,
    openedRight = right && !focus
  return (
    <main className="studio">
      <div className="main-area" aria-busy={s.busy}>
        {openedLeft && (
          <>
            <button className="shade for-left" aria-label="关闭导航" onClick={() => setLeft(false)} />
            <aside className="rail">
              <button
                className="brand"
                onClick={() => {
                  hideLeft()
                  show('workspace')
                }}
              >
                <img alt="" src="/studio-assets/logo.png" />
                <div>
                  <b>CMI Studio</b>
                  <small>{s.space.name}</small>
                </div>
                <ChevronsUpDown />
              </button>
              <div className="rail-actions">
                <button
                  className="btn primary"
                  onClick={() => {
                    hideLeft()
                    show('new')
                  }}
                >
                  <Plus />
                  新建文稿
                </button>
                <button
                  className="btn"
                  title="导入内容"
                  aria-label="导入内容"
                  onClick={() => {
                    hideLeft()
                    show('import')
                  }}
                >
                  <ArrowDownToLine />
                </button>
              </div>
              <nav>
                <button onClick={() => library()}>
                  <Search />
                  搜索文稿<kbd>⌘ K</kbd>
                </button>
                <button onClick={() => library()}>
                  <LibraryBig />
                  内容库<small>{s.docs.length}</small>
                </button>
                <button onClick={() => library('待发布')}>
                  <FileClock />
                  待发布<small>{s.docs.filter((d) => d.status === '待发布').length}</small>
                </button>
                <button onClick={() => showPanel('素材')}>
                  <Images />
                  素材库<small>{s.assets.length}</small>
                </button>
                <button onClick={() => show('integration')}>
                  <Send />
                  引用官网素材
                </button>
              </nav>
              <div className="recent">
                <h4>
                  最近编辑
                  <button className="icon" title="所有文稿" onClick={() => library()}>
                    <ChevronRight />
                  </button>
                </h4>
                {recent.map((r) => {
                  const t = r.id === d?.id ? d : r,
                    Glyph = glyphs[kinds.indexOf(t.kind)] || FileText
                  return (
                    <button
                      key={r.id}
                      className={t.id === d?.id ? 'active' : ''}
                      title={t.title}
                      onClick={() => select(r.id)}
                    >
                      <Glyph />
                      <span>{t.title || '未命名文稿'}</span>
                    </button>
                  )
                })}
              </div>
              <div className="rail-bottom">
                <button
                  onClick={() => {
                    hideLeft()
                    location.assign('/admin/inbox')
                  }}
                >
                  <Plug />
                  返回采集箱
                  <ChevronRight />
                </button>
                <button
                  onClick={() => {
                    hideLeft()
                    void s.refresh()
                  }}
                  title="重新读取私有空间"
                >
                  <Monitor />
                  刷新文稿
                  <RefreshCw />
                </button>
              </div>
            </aside>
          </>
        )}
        <div className="stage">
          <header className="top">
            {!focus && (
              <Icon
                label="切换导航"
                action={() => {
                  setLeft(!left)
                  if (innerWidth <= 1080) setRight(false)
                }}
              >
                <PanelLeft className="desktop" />
                <Menu className="mobile" />
              </Icon>
            )}
            <div className="crumb">
              <button onClick={() => library()}>内容库</button>
              {d && (
                <>
                  <ChevronRight />
                  <span>{d.collection || d.kind}</span>
                </>
              )}
            </div>
            {d && (
              <>
                <button className="state" onClick={() => showPanel('文稿')}>
                  <Dot state={d.status} />
                  {d.status}
                </button>
                <button
                  className={'saved ' + (s.status === '保存失败' ? 'fail' : '')}
                  onClick={() => s.flush().catch(() => {})}
                  title="立即保存"
                >
                  {s.status === '已保存' ? (
                    <CircleCheck />
                  ) : s.status === '保存失败' ? (
                    <AlertCircle />
                  ) : (
                    <Save />
                  )}
                  <span>{s.status}</span>
                </button>
                <Icon label="保存版本 ⌘S" action={() => show('save')}>
                  <BookmarkPlus />
                </Icon>
                <Icon label={focus ? '退出专注' : '专注写作'} action={() => setFocus(!focus)}>
                  {focus ? <Minimize /> : <Maximize />}
                </Icon>
                <button className="btn ai-launch" aria-label="引用素材" onClick={() => show('integration')}>
                  <Sparkles />
                  引用<span>素材</span>
                </button>
                <button
                  aria-label="预览与导出"
                  title="预览与导出"
                  className="btn primary export-btn"
                  onClick={() => show('export')}
                >
                  <span>预览与导出</span>
                  <ArrowUpRight />
                </button>
              </>
            )}
            {!focus && (
              <Icon
                label="切换文稿面板"
                action={() => {
                  hideLeft()
                  setRight(!right)
                  if (!d) setTab('素材')
                }}
              >
                <PanelRight />
              </Icon>
            )}
          </header>
          {s.conflict && (
            <div className="conflict">
              已检测到其他编辑。请先保留你的改动。
              <button
                className="btn"
                onClick={async () => {
                  await s.create({ ...d, title: (d?.title || '未命名') + '（独立副本）' }, true)
                  await s.refresh()
                }}
              >
                另存为副本
              </button>
            </div>
          )}
          <div className="desk">
            {d ? (
              <Writer
                s={s}
                d={d}
                key={s.epoch}
                open={show}
                bind={bind}
                generate={() => quickCover(s, d).catch(err)}
              />
            ) : (
              <div className="empty">
                <PenLine />
                <h2>{s.space.name}</h2><button className="btn" onClick={()=>show("integration")}>从采集箱起稿</button>
                <div className="row">
                  <button className="btn primary" onClick={() => show('new')}>
                    <SquarePen />
                    新建文稿
                  </button>
                  <button className="btn" onClick={() => show('import')}>
                    导入内容
                  </button>
                </div>
                <button className="hint" onClick={() => show('workspace')}>
                  切换编辑空间
                </button>
              </div>
            )}
            {openedRight && (
              <>
                <button className="shade for-right" aria-label="关闭面板" onClick={() => setRight(false)} />
                <Inspector
                  s={s}
                  tab={d ? tab : '素材'}
                  setTab={setTab}
                  open={show}
                  hide={() => setRight(false)}
                  applyAsset={applyAsset}
                />
              </>
            )}
          </div>
        </div>
      </div>
      {d && popup === 'export' ? (
        <Export
          d={d}
          close={() => setPopup(null)}
          initialChannel={channel}
          onEdit={(c) => {
            chooseChannel(c)
            setPopup('variant')
          }}
        />
      ) : d && popup === 'variant' && channel ? (
        <VariantEditor s={s} d={d} channel={channel} back={() => setPopup('export')} />
      ) : (
        popup && (
          <Popups
            key={popup}
            s={s}
            p={popup}
            show={show}
            preset={preset}
            editor={boundEditor}
            choose={select}
            create={create}
            save={save}
          />
        )
      )}
    </main>
  )
}
