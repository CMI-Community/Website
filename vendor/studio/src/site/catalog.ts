export type Item = {
  key: string
  kind: string
  title: string
  detail?: string
  text?: string
  status?: string
  image?: string
  preview?: string
  href?: string
  page?: string
  related?: string[]
  links?: string[]
  clip?: boolean
  attachment?: string
}
type Clip = {
  id: string
  source: string
  detail?: string
  received: string
  files: { name: string; mime: string; path?: string }[]
  data: { title: string; note: string; text: string; refs: string[]; archived: boolean }
  original?: { note: string; text: string }
}
export type Result = { options: Item[]; clips: Clip[]; archiveAvailable?: boolean; admin?: boolean }
export function publicLink(value?: string) {
  if (!value || value.length > 4096 || !/^https?:\/\//i.test(value)) return ''
  try {
    const u = new URL(value)
    if (
      u.username ||
      u.password ||
      /^(localhost|127\.|0\.|\[|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(u.hostname) ||
      !u.hostname.includes('.')
    )
      return ''
    if (
      /^\/(admin|api|login|auth)(\/|$)/i.test(decodeURIComponent(u.pathname)) ||
      Array.from(u.searchParams.keys()).some((k) =>
        /^(?:token|access_token|secret|session|auth|key|signature|pass_ticket|api_key)$/i.test(k)
      )
    )
      return ''
    return u.href
  } catch {
    return ''
  }
}
export function isWechat(href: string) {
  return /^https?:\/\/mp\.weixin\.qq\.com\/s(?:[/?#]|$)/i.test(href)
}
function linksIn(text: string) {
  return (text.match(/https?:\/\/[^\s<>"'，。、；：！？「」《》（）【】\u4e00-\u9fff]+/gi) || [])
    .map((x) => publicLink(x.replace(/[).,;!]+$/, '')))
    .filter(Boolean)
}
export function library(data: Result) {
  const rows: Item[] = []
  for (const c of data.clips) {
    const base = 'clip:' + c.source + ':' + c.id
    const { note, text, title, archived, refs } = c.data
    const name = title || note || text || c.files[0]?.name || '剪藏'
    const detail = [
      archived ? '已归档' : '',
      c.received.slice(0, 10),
      c.detail,
      ...refs.filter((r) => r.startsWith('informal:')).map((r) => r.slice(9)),
    ]
      .filter(Boolean)
      .join(' · ')
    const links = linksIn([note, text, c.original?.text, c.original?.note].join('\n'))
    const meta = { detail, links, clip: true, related: refs }
    const offset = rows.length
    if (note)
      rows.push({ ...meta, kind: '备注', key: base + ':note', title: title || note.slice(0, 75), text: note })
    if (text)
      rows.push({ ...meta, kind: '原文', key: base + ':text', title: title || text.slice(0, 75), text })
    c.files.forEach((f, i) => {
      const path = f.path || '/api/v1/admin/inbox/' + c.source + '/' + c.id + '/' + i
      if (!/^\/api\/v1\/admin\/inbox\/[\w-]+\/[\w-]+\/\d+$/.test(path)) return
      const image = f.mime === 'image/jpeg'
      rows.push({
        ...meta,
        key: base + ':' + i,
        kind: image ? '采集照片' : '附件',
        title: f.name,
        detail: detail + ' · ' + name.slice(0, 120),
        ...(image ? { image: path } : { attachment: path }),
      })
    })
    // A note, a URL and several photographs collected together belong to one clip.
    const siblings = rows.slice(offset)
    for (const x of siblings)
      x.related = [...refs, ...siblings.filter((s) => s.key !== x.key).map((s) => s.key)]
  }
  rows.push(...data.options)
  const byKey = new Map(rows.map((x) => [x.key, x]))
  const related = new Map<string, Set<string>>()
  function join(a: string, b: string) {
    if (a === b || !byKey.has(b)) return
    if (!related.has(a)) related.set(a, new Set())
    related.get(a)!.add(b)
  }
  for (const x of rows) {
    for (const k of x.related || []) {
      join(k, x.key)
      join(x.key, k)
    }
  }
  const entries = rows.map((x) => {
    const parents = (x.related || []).map((k) => byKey.get(k)).filter((p): p is Item => !!p)
    const relatedNames = parents
      .filter((p) => !p.clip)
      .map((p) => p.title)
      .filter((t) => !x.detail?.split(' · ').includes(t))
      .join(' · ')
    const links = Array.from(
      new Set(
        [
          x.href,
          ...(x.links || []),
          ...parents.filter((p) => p.kind === '活动' || p.kind === '博客').map((p) => p.href),
        ]
          .map(publicLink)
          .filter(Boolean)
      )
    )
    const page = publicLink(x.page)
    const detail = [x.detail, relatedNames].filter(Boolean).join(' · ')
    return {
      ...x,
      detail,
      links,
      page,
      search: [x.title, detail, x.text, ...links, page].join(' ').toLowerCase().replace(/\s/g, ''),
    }
  })
  return { entries, related }
}
export type Row = ReturnType<typeof library>['entries'][number]
export type Action = 'text' | 'image' | 'cover' | 'cite' | 'link' | 'remove'
export function markup(x: Row, action: Action, src: string, href: string) {
  const root = document.createElement('div')
  const para = (s: string) => {
    const p = document.createElement('p')
    p.textContent = s
    root.append(p)
  }
  if (action === 'image' && src) {
    const img = document.createElement('img')
    img.alt = x.title.slice(0, 220)
    img.setAttribute('src', src)
    root.append(img)
  } else if (action === 'text') {
    if (!x.clip || !x.text) para(x.title)
    for (const p of (x.text || '').split(/\n+/).filter(Boolean)) para(p)
  } else if (action === 'cite' && publicLink(href)) {
    const link = document.createElement('a')
    link.href = href
    link.textContent =
      (isWechat(href) ? '公众号原文' : href === x.page ? '官网页面' : '来源') + ' · ' + x.title.slice(0, 70)
    const p = document.createElement('p')
    p.append(link)
    root.append(p)
  }
  return root.innerHTML
}
