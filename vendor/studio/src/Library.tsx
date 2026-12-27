import { useState, useMemo } from 'react'
import { Search, FileText, ChevronRight, FilterX, Plus, Lock, ArrowUpRight } from 'lucide-react'
import { names, platforms, when, type Doc } from './studio'
import { Dialog, Dot } from './ui'
import { fragment } from './formats/html'

export function Library({
  docs,
  preset,
  pick,
  close,
  create,
}: {
  docs: Doc[]
  preset: string
  pick: (id: string) => void
  close: () => void
  create: () => void
}) {
  const [q, setQ] = useState(''),
    [filters, set] = useState<Record<string, string>>({ status: preset })
  const full = useMemo(
    () =>
      docs.map((d) => ({
        d,
        text: [
          d.title,
          fragment(d.html || '').textContent,
          ...Object.values(d.variants || {}).flatMap((v) => [v.title, fragment(v.html).textContent]),
          d.collection,
          ...d.tags,
          d.kind,
          d.status,
          ...d.channels.map((t) => names[t]),
        ]
          .join(' ')
          .toLowerCase(),
      })),
    [docs]
  )
  const filtered = full.filter(
    ({ d, text }) =>
      text.includes(q.trim().toLowerCase()) &&
      (!filters.kind || d.kind === filters.kind) &&
      (!filters.status || d.status === filters.status) &&
      (!filters.collection || d.collection === filters.collection) &&
      (!filters.tag || d.tags.includes(filters.tag)) &&
      (!filters.channel || d.channels.some((c) => c === filters.channel))
  )
  const dimensions = [
    ['kind', '全部类型', docs.map((d) => d.kind)],
    ['status', '全部状态', [...docs.map((d) => d.status), '待发布']],
    ['collection', '全部专题', docs.map((d) => d.collection)],
    ['tag', '全部标签', docs.flatMap((d) => d.tags)],
    ['channel', '全部渠道', platforms],
  ] as const
  return (
    <Dialog title="内容库" large close={close}>
      <div className="library-top stack">
        <div className="row">
          <label className="searchbox">
            <Search />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜索标题、正文、标签或专题"
            />
          </label>
          <button className="btn primary" onClick={create}>
            <Plus />
            新建文稿
          </button>
        </div>
        <div className="row wrap">
          {dimensions.map(([key, label, values]) => (
            <select
              key={key}
              aria-label={label}
              className="btn"
              value={filters[key] || ''}
              onChange={(e) => set({ ...filters, [key]: e.target.value })}
            >
              <option value="">{label}</option>
              {Array.from(new Set(values as readonly string[]))
                .filter(Boolean)
                .map((v) => (
                  <option key={v} value={v}>
                    {key === 'channel' ? names[v as keyof typeof names] : v}
                  </option>
                ))}
            </select>
          ))}
          <button
            className="icon"
            title="清除筛选"
            onClick={() => {
              set({})
              setQ('')
            }}
          >
            <FilterX />
          </button>
        </div>
      </div>
      <div className="library-list">
        <div className="hint">{filtered.length} 篇文稿 · 按修改时间排序</div>
        {filtered.map(({ d }) => (
          <button key={d.id} onClick={() => pick(d.id)}>
            {d.kind === '私密随笔' ? <Lock /> : <FileText />}
            <div>
              <b>{d.title || '未命名文稿'}</b>
              <small>
                {[d.kind, d.collection, ...d.tags.map((t) => '#' + t)].filter(Boolean).join('　')}
              </small>
            </div>
            <span className="row">
              <Dot state={d.status} />
              {d.status}
            </span>
            <time>{when(d.updatedAt)}</time>
            <ChevronRight />
          </button>
        ))}
        {!filtered.length && (
          <p className="blank">
            没有匹配的文稿。可以调整筛选，或
            <button onClick={create}>
              新建文稿 <ArrowUpRight />
            </button>
          </p>
        )}
      </div>
    </Dialog>
  )
}
