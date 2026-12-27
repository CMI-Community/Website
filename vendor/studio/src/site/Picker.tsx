import { useState, useMemo, useEffect, useRef, type ReactNode } from 'react'
import {
  ExternalLink,
  Link2,
  Plus,
  Search,
  Check,
  Image as Photo,
  FileText,
  RefreshCw,
  ArrowLeft,
} from 'lucide-react'
import { Dialog } from '../ui'
import { err } from '../studio'
import { library, isWechat, type Row, type Result, type Action } from './catalog'
import './picker.css'
export type Preview = (path: string) => Promise<string>
type Props = {
  data?: Result
  error: string
  pending: boolean
  refresh: () => void
  close: () => void
  header: ReactNode
  pin?: string
  hasDoc: boolean
  preview: Preview
  isLinked: (x: Row) => boolean
  pick: (x: Row, a: Action, url: string) => Promise<void>
  local?: boolean
  start?: string
}
function PreviewImage({ path, preview }: { path: string; preview: Preview }) {
  const [src, setSrc] = useState(''),
    [failed, setFailed] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let alive = true,
      url = ''
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        observer.disconnect()
        preview(path)
          .then((v) => {
            if (alive) {
              url = v
              setSrc(v)
            } else if (v.startsWith('blob:')) URL.revokeObjectURL(v)
          })
          .catch(() => {
            if (alive) setFailed(true)
          })
      },
      { rootMargin: '90px' }
    )
    observer.observe(ref.current!)
    return () => {
      alive = false
      observer.disconnect()
      if (url.startsWith('blob:')) URL.revokeObjectURL(url)
    }
  }, [path, preview])
  return (
    <div className="site-photo" ref={ref}>
      {failed ? (
        <small>暂无预览</small>
      ) : src ? (
        <img src={src} alt="" onError={() => setFailed(true)} />
      ) : (
        <Photo />
      )}
    </div>
  )
}
export function Picker({
  data,
  error,
  pending,
  refresh,
  close,
  header,
  hasDoc,
  preview,
  isLinked,
  pick,
  local,
  pin,
  start,
}: Props) {
  const [query, setQuery] = useState(''),
    [kind, setKind] = useState(start || '全部'),
    [limit, setLimit] = useState(24)
  const [focus, setFocus] = useState(''),
    [filter, setFilter] = useState(pin || ''),
    [busy, setBusy] = useState('')
  const { entries, related } = useMemo(() => library(data || { options: [], clips: [] }), [data])
  useEffect(() => {
    if (data?.admin) {
      setKind('采集箱')
      setFocus('')
      setLimit(24)
      setQuery('')
    }
  }, [data?.admin])
  const needle = query.toLowerCase().replace(/\s/g, '')
  const group = entries.filter((x) => !filter || x.key.startsWith(filter + ':'))
  const types = ['全部', '采集箱', '照片', '活动', '栏目', '博客', '已引用', '其他']
  const known = ['照片', '活动', '栏目', '博客']
  const match = (x: Row, t: string) =>
    t === '全部' ||
    (t === '已引用'
      ? isLinked(x)
      : t === '采集箱'
        ? x.clip
        : t === '其他'
          ? !x.clip && !known.includes(x.kind)
          : x.kind === t)
  const list = group.filter(
    (x) => (focus ? related.get(focus)?.has(x.key) : match(x, kind)) && x.search.includes(needle)
  )
  const focused = entries.find((x) => x.key === focus)
  const action = async (x: Row, a: Action, url = '') => {
    if (busy) return
    setBusy(x.key)
    try {
      await pick(x, a, url)
    } catch (e) {
      err(e)
    } finally {
      setBusy('')
    }
  }
  function choose(t: string) {
    setKind(t)
    setLimit(24)
    setFocus('')
    setFilter('')
  }
  return (
    <Dialog
      title="引用官网素材"
      large
      close={() => {
        if (!busy) close()
      }}
    >
      <div className="site-picker">
        <div className="site-head">
          <label>
            <Search />
            <input
              aria-label="搜索官网和剪藏"
              value={query}
              onChange={(e) => {
                if (!query && e.target.value && !focus && !filter) setKind('全部')
                setQuery(e.target.value)
                setLimit(24)
              }}
              placeholder="搜活动、栏目、照片、剪藏或公众号链接"
            />
          </label>
          <button className="btn" disabled={pending || !!busy} onClick={refresh}>
            <RefreshCw />
            刷新素材
          </button>
        </div>
        <div className="site-meta">{header}</div>
        {focused || filter ? (
          <button
            className="site-back"
            onClick={() => {
              choose('全部')
              setQuery('')
            }}
          >
            <ArrowLeft />
            {focused ? '相关素材 · ' + focused.title : '指定剪藏'} · 返回全部
          </button>
        ) : (
          <nav className="site-tabs">
            {types
              .filter((t) => t !== '其他' || entries.some((x) => match(x, t)))
              .map((t) => (
                <button key={t} aria-pressed={kind === t} onClick={() => choose(t)}>
                  {t}
                  <small>
                    {t === '采集箱' && local && !data?.admin
                      ? '登录'
                      : entries.filter((x) => match(x, t)).length}
                  </small>
                </button>
              ))}
          </nav>
        )}
        {data?.archiveAvailable === false && <p className="hint">历史活动暂不可用，已列出其余来源。</p>}
        <div className="site-list" key={query + kind + focus + filter}>
          {pending || error || !list.length ? (
            <p className="site-empty" role="status">
              {pending
                ? '正在读取官网目录…'
                : error ||
                  (kind === '采集箱' && local && !data?.admin
                    ? '登录官网后可查看自己收到的剪藏和照片。'
                    : '没有匹配的素材，换个关键词或分类试试。')}
            </p>
          ) : null}
          {!pending &&
            !error &&
            list.slice(0, limit).map((x) => {
              const linked = isLinked(x),
                count = related.get(x.key)?.size || 0
              const path =
                x.preview || x.image?.replace(/^(\/api\/v1\/admin\/photos\/[^/]+)\/image$/, '$1/preview')
              const sources = [...x.links, ...(x.page && !x.links.includes(x.page) ? [x.page] : [])]
              return (
                <article className={linked ? 'is-linked' : ''} key={x.key}>
                  {path ? (
                    <PreviewImage key={path} path={path} preview={preview} />
                  ) : (
                    <div className="site-type">
                      <FileText />
                    </div>
                  )}
                  <div className="site-main">
                    <div className="site-label">
                      <span>{x.kind}</span>
                      {x.clip ? '私有' : x.status && x.status !== 'published' ? '未公开' : ''}
                      {linked && (
                        <b>
                          <Check />
                          已关联
                        </b>
                      )}
                      <span className="grow" />
                      {count > 0 && (
                        <button
                          onClick={() => {
                            setFocus(x.key)
                            setFilter('')
                            setQuery('')
                            setLimit(24)
                          }}
                        >
                          相关素材 {count} ↗
                        </button>
                      )}
                    </div>
                    <strong>{x.title}</strong>
                    {x.detail && <small>{x.detail}</small>}
                    {x.text && x.text !== x.title && (
                      <details>
                        <summary>
                          {x.text.slice(0, 86)}
                          {x.text.length > 86 ? '… 展开' : ''}
                        </summary>
                        <p>{x.text}</p>
                      </details>
                    )}
                    {sources.map((url, i) => (
                      <div className="site-url" key={url}>
                        <a href={url} target="_blank" rel="noreferrer" title={url}>
                          <ExternalLink />
                          {isWechat(url) ? '公众号原文' : url === x.page ? '官网页面' : new URL(url).hostname}
                          {sources.length > 2 ? ' ' + (i + 1) : ''}
                        </a>
                        <button disabled={!!busy} onClick={() => action(x, 'cite', url)}>
                          <Link2 />
                          {isWechat(url) ? '引用公众号原文' : url === x.page ? '插入官网页' : '引用原链接'}
                        </button>
                      </div>
                    ))}
                    {x.attachment && (
                      <a
                        className="site-file"
                        href={local ? 'https://cmi.community/admin/inbox' : x.attachment}
                        target="_blank"
                        rel="noreferrer"
                      >
                        在采集箱查看附件 ↗
                      </a>
                    )}
                    <div className="site-ops">
                      {(!x.image || x.kind === '活动') && !x.attachment && (
                        <button disabled={!!busy} className="btn primary" onClick={() => action(x, 'text')}>
                          <Plus />
                          {hasDoc ? (x.text ? '插入文字' : '插入标题') : '用文字起稿'}
                        </button>
                      )}
                      {x.image && (
                        <>
                          <button
                            disabled={!!busy}
                            className={x.kind === '活动' ? 'btn' : 'btn primary'}
                            onClick={() => action(x, 'image')}
                          >
                            {x.kind === '活动' ? '插入海报' : hasDoc ? '插入图片' : '用图片起稿'}
                          </button>
                          {hasDoc && (
                            <button disabled={!!busy} className="btn" onClick={() => action(x, 'cover')}>
                              设为封面
                            </button>
                          )}
                        </>
                      )}
                      {hasDoc && (
                        <button
                          className="site-assoc"
                          disabled={!!busy}
                          onClick={() => action(x, linked ? 'remove' : 'link')}
                        >
                          {busy === x.key ? '处理中…' : linked ? '解除关联' : '只关联'}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          {list.length > limit && !pending && (
            <button className="btn" onClick={() => setLimit((n) => n + 24)}>
              继续查看 · 还有 {list.length - limit} 项
            </button>
          )}
        </div>
      </div>
      <footer>
        <small className="grow">
          {local
            ? '选用的素材存入当前空间。仅关联不会插入正文。'
            : '解除关联会保留正文。私有附件仅供后台查看。'}
        </small>
        <button className="btn primary" disabled={!!busy} onClick={close}>
          完成
        </button>
      </footer>
    </Dialog>
  )
}
