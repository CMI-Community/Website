import { useState, useEffect } from 'react'
import {
  BookOpen,
  ChevronDown,
  Folder,
  Tags,
  Plus,
  Check,
  X,
  FileText,
  Clock3,
  StickyNote,
  Image as Picture,
  Search,
  Link2,
  PanelRightClose,
  ChevronRight,
  History,
  Undo2,
  Layers,
  Globe2,
  BookmarkPlus,
  RefreshCw,
  Palette,
} from 'lucide-react'
import {
  api,
  base,
  err,
  states,
  kinds,
  flip,
  platforms,
  when,
  localImage,
  type Asset,
  type Doc,
  type Version,
} from './studio'
import { ChannelToggle, Dot, Icon, type Panel, type Popup } from './ui'
import { cleanHtml, toText } from './formats'
import type { Studio } from './useStudio'
import { toast } from 'sonner'

type Props = {
  s: Studio
  tab: Panel
  setTab: (p: Panel) => void
  open: (p: Popup) => void
  hide: () => void
  applyAsset: (a: Asset, how: 'insert' | 'cover' | 'start') => void
}
function Info({ s, d, open, setTab }: { s: Studio; d: Doc; open: Props['open']; setTab: Props['setTab'] }) {
  const [tag, setTag] = useState('')
  const personal = /私密|私有|private/i.test(d.kind + ' ' + d.status)
  function add(v: string) {
    const next = v
      .split(/[，,、\s#]+/)
      .map((t) => t.trim())
      .filter(Boolean)
    if (next.some((t) => t.length > 128)) {
      toast.error('单个标签不能超过 128 个字')
      return
    }
    if (next.length) s.patch({ tags: Array.from(new Set([...d.tags, ...next])) })
    setTag('')
  }
  const collections = Array.from(new Set(s.docs.map((d) => d.collection).filter(Boolean)))
  const refs = d.sources.map((id) => s.assets.find((a) => a.id === id)).filter((a): a is Asset => !!a)
  return (
    <div className="meta">
      <section>
        <h3>文稿信息</h3>
        <div className="fieldrow">
          <label>
            <Clock3 />
            状态
          </label>
          <div className="selectwrap">
            <Dot state={d.status} />
            <select
              value={d.status}
              aria-label="文稿状态"
              onChange={(e) => s.patch({ status: e.target.value })}
            >
              {Array.from(new Set([d.status, ...states])).map((st) => (
                <option key={st}>{st}</option>
              ))}
            </select>
            <ChevronDown />
          </div>
        </div>
        <div className="fieldrow">
          <label>
            <BookOpen />
            类型
          </label>
          <div className="selectwrap">
            <select
              aria-label="内容类型"
              value={d.kind}
              onChange={(e) =>
                s.patch({
                  kind: e.target.value,
                  ...(e.target.value === '私密随笔' ? { channels: [], status: '草稿' } : {}),
                })
              }
            >
              {Array.from(new Set([d.kind, ...kinds])).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <ChevronDown />
          </div>
        </div>
        <div className="fieldrow">
          <label htmlFor="series">
            <Folder />
            专题
          </label>
          <div className="selectwrap">
            <input
              id="series"
              aria-label="专题"
              maxLength={150}
              placeholder="输入或选择"
              list="collections"
              value={d.collection}
              onChange={(e) => s.patch({ collection: e.target.value })}
            />
            <datalist id="collections">
              {collections.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </datalist>
          </div>
        </div>
        <div className="tagtitle">
          <Tags />
          标签
        </div>
        <div className="tags">
          {d.tags.map((t) => (
            <button key={t} onClick={() => s.patch({ tags: flip(d.tags, t) })} title={'移除 ' + t}>
              {t}
              <X />
            </button>
          ))}
          <label>
            <Plus />
            <input
              type="text"
              placeholder="添加"
              aria-label="添加标签"
              value={tag}
              onBlur={() => add(tag)}
              onChange={(e) => setTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) add(tag)
              }}
            />
          </label>
        </div>
      </section>
      <section>
        <h3>
          发布渠道 <small>{d.channels.length} / 4</small>
        </h3>
        {personal ? (
          <p className="hint">私密随笔不选择发布渠道。修改内容类型后可以重新选择。</p>
        ) : (
          platforms.map((id) => (
            <ChannelToggle
              key={id}
              id={id}
              on={d.channels.includes(id)}
              toggle={() => s.patch({ channels: flip(d.channels, id) })}
            />
          ))
        )}
      </section>
      <section>
        <h3>
          引用素材{' '}
          <button title="添加引用" onClick={() => setTab('素材')}>
            <Plus />
          </button>
        </h3>
        <button className="btn" style={{width:'100%',marginBottom:10}} onClick={()=>open('integration')}>官网来源 · {d.sources.length-refs.length} 项</button>
        {refs.length ? (
          refs.map((a) => (
            <div className="ref" key={a.id}>
              <button onClick={() => setTab('素材')} title={a.title}>
                {a.kind === '图片' ? <Picture /> : <StickyNote />}
                <span>{a.title}</span>
              </button>
              <button title="解除关联，保留正文" onClick={() => s.patch({ sources: flip(d.sources, a.id) })}>
                <X />
              </button>
            </div>
          ))
        ) : (
          <button className="hint" onClick={() => setTab('素材')}>
            从素材库选取图片和摘录
          </button>
        )}
      </section>
      <section>
        <button className="row" onClick={() => open('cover')}>
          <Palette />
          制作封面
          <ChevronRight />
        </button>
      </section>
    </div>
  )
}
function Assets({ s, applyAsset, open }: Pick<Props, 's' | 'applyAsset' | 'open'>) {
  const [q, setQ] = useState(''),
    [filter, setFilter] = useState('全部')
  const items = s.assets.filter(
    (a) =>
      (filter === '全部' ||
        (filter === '图片'
          ? a.kind === '图片'
          : filter === '已引用'
            ? s.doc?.sources.includes(a.id)
            : a.kind !== '图片')) &&
      [a.title, a.kind, a.url.slice(0, 160), toText(a.html)].join(' ').toLowerCase().includes(q.toLowerCase())
  )
  return (
    <div className="pad assets-pane">
      <button className="btn" style={{width:"100%",marginBottom:10}} onClick={()=>open("integration")}>引用官网与采集箱</button>
      <div className="row">
        <button className="btn primary grow" onClick={() => open('newAsset')}>
          <Plus />
          收纳素材
        </button>
        <Icon label="从后台重新读取" action={s.refresh}>
          <RefreshCw />
        </Icon>
      </div>
      <label className="searchbox">
        <Search />
        <input placeholder="搜索图片、想法与来源" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <div className="filters">
        {['全部', '摘录', '图片', '已引用'].map((f) => (
          <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>
            {f}
          </button>
        ))}
      </div>
      <div className="asset-list">
        {!items.length && <p className="hint">没有符合条件的素材。</p>}
        {items.map((a) => {
          const pic = a.kind === '图片' && localImage(a.url)
          return (
            <details className="asset" key={a.id}>
              <summary>
                {pic ? (
                  <img src={a.url} alt="" />
                ) : (
                  <span className="asseticon">{a.url ? <Globe2 /> : <StickyNote />}</span>
                )}
                <div>
                  <strong>{a.title || '未命名素材'}</strong>
                  <small>
                    {a.kind}
                    {s.doc?.sources.includes(a.id) ? ' · 已引用' : ''}
                  </small>
                </div>
                <ChevronDown />
              </summary>
              {pic ? <img src={a.url} alt={a.title} /> : <div className="snippet">{toText(a.html)}</div>}
              {/^https?:/.test(a.url) && (
                <a className="row" href={a.url} target="_blank" rel="noreferrer">
                  <Link2 />
                  查看原文
                </a>
              )}
              <div className="row wrap">
                {s.doc && (
                  <button className="btn" onClick={() => applyAsset(a, 'insert')}>
                    插入正文
                  </button>
                )}
                {pic && s.doc ? (
                  <button className="btn" onClick={() => applyAsset(a, 'cover')}>
                    设为封面
                  </button>
                ) : (
                  <button className="btn" onClick={() => applyAsset(a, 'start')}>
                    转为新稿
                  </button>
                )}
              </div>
            </details>
          )
        })}
      </div>
      <button className="row hint" onClick={() => open('integration')}>
        接入备忘录、Substack 和官网图库
        <ChevronRight />
      </button>
    </div>
  )
}
function Versions({ s, open }: { s: Studio; open: Props['open'] }) {
  const [list, setList] = useState<Version[]>([]),
    [preview, setPreview] = useState<Version>()
  const d = s.doc!
  useEffect(() => {
    let cancel = false
    api<Version[]>(base(s.space!.id) + '/docs/' + d.id + '/versions')
      .then((v) => {
        if (!cancel) setList(v)
      })
      .catch(err)
    return () => {
      cancel = true
    }
  }, [d.id, d.revision, s.epoch, s.space, s.vstamp])
  return (
    <div className="pad">
      {preview ? (
        <>
          <button className="row" onClick={() => setPreview(undefined)}>
            ← 返回版本记录
          </button>
          <h3>{preview.label}</h3>
          <p className="hint">
            {when(preview.createdAt)} · {preview.doc.kind} · {preview.doc.status}
          </p>
          <div className="version-body">
            <b>{preview.doc.title}</b>
            {localImage(preview.doc.cover) && <img src={preview.doc.cover} alt="封面" />}
            <div
              className="rich"
              dangerouslySetInnerHTML={{ __html: cleanHtml(preview.doc.html) }}
              onClick={(e) => e.preventDefault()}
            />
          </div>
          <p className="hint">恢复时会新增版本，原有记录仍可查看。</p>
          <button
            className="btn primary wide"
            onClick={async () => {
              await s.restore(preview.id)
              setPreview(undefined)
            }}
          >
            <Undo2 />
            恢复此版本
          </button>
        </>
      ) : (
        <>
          <button className="btn wide" onClick={() => open('save')}>
            <BookmarkPlus />
            保存命名版本
          </button>
          <p className="hint">同一分钟内的自动保存会合并。手动保存和 Agent 编辑各自保留。</p>
          {list.map((v, i) => (
            <button className="version" key={v.id} onClick={() => setPreview(v)}>
              <History />
              <div>
                {v.label}
                <small>
                  v{v.doc.revision} · {when(v.createdAt)}
                </small>
              </div>
              {i === 0 ? <Check /> : <ChevronRight />}
            </button>
          ))}
        </>
      )}
    </div>
  )
}
export function Inspector(p: Props) {
  const { s, tab, setTab, hide, open } = p
  return (
    <aside className="inspector">
      <div className="tabs">
        {(['文稿', '素材', '版本'] as Panel[]).map((t, i) => (
          <button
            key={t}
            className={t === tab ? 'on' : ''}
            disabled={!s.doc && i !== 1}
            onClick={() => setTab(t)}
          >
            {[<FileText />, <Layers />, <History />][i]}
            {t}
          </button>
        ))}
        <button className="close-pane" title="收起面板" onClick={hide}>
          <PanelRightClose />
        </button>
      </div>
      <div className="inspect-scroll" key={tab + s.doc?.id}>
        {tab === '素材' || !s.doc ? (
          <Assets {...p} />
        ) : tab === '版本' ? (
          <Versions s={s} open={open} />
        ) : (
          <Info d={s.doc} s={s} open={open} setTab={setTab} />
        )}
      </div>
    </aside>
  )
}
