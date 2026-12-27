import { drawCover, linesFor, wordEnds, paper } from '../cover'
import { upload, type Variant, localImage } from '../studio'

export const pair = ['wechat', 'xhs'] as const
export type Target = (typeof pair)[number]
export type Plan = {
  title: string
  alternatives: string[]
  tags: string[]
  coverLine: string
  card: string
  check: string
  paragraphs: { type: 'p' | 'heading' | 'quote'; text: string }[]
  imageAfter: number
  art: string
  photo: string
  alt: string
  imageWarning?: string
}
type Ctx = CanvasRenderingContext2D
function canvas(w: number, h: number) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  return el.getContext('2d')!
}
function writeImage(sid: string, c: Ctx) {
  return new Promise<Blob>((ok, fail) =>
    c.canvas.toBlob((b) => (b ? ok(b) : fail(new Error('图片编码失败'))), 'image/jpeg', 0.91)
  ).then((blob) => upload(sid, blob))
}
async function readImage(src: string) {
  if (!localImage(src)) throw new Error('配图需要先收纳到当前空间。')
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}
function label(c: Ctx) {
  const { width: w, height: h } = c.canvas
  c.save()
  c.fillStyle = '#15242aae'
  c.beginPath()
  c.roundRect(w - 124, h - 54, 104, 36, 18)
  c.fill()
  c.fillStyle = '#fff'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '500 20px "PingFang SC", sans-serif'
  c.fillText('AI 生成', w - 72, h - 36)
  c.restore()
}
async function illustration(sid: string, v: Plan) {
  if (!v.art) return ''
  const img = await readImage(v.art)
  const c = canvas(1080, Math.round((1080 * img.naturalHeight) / img.naturalWidth))
  c.drawImage(img, 0, 0, 1080, c.canvas.height)
  label(c)
  return writeImage(sid, c)
}
async function quoteCard(sid: string, channel: Target, v: Plan) {
  const wx = channel === 'wechat',
    w = 1080,
    h = wx ? 700 : 1350
  const c = canvas(w, h)
  const ink = wx ? '#154539' : '#442419',
    accent = wx ? '#1c725d' : '#e34d2c'
  c.fillStyle = wx ? '#f3efdc' : '#ffdf96'
  c.fillRect(0, 0, w, h)
  let top = wx ? 150 : 305
  if (v.photo && !wx) {
    const img = await readImage(v.photo)
    const height = 635
    const r = Math.max(w / img.width, height / img.height)
    c.drawImage(img, (w - img.width * r) / 2, (height - img.height * r) / 2, img.width * r, img.height * r)
    c.fillStyle = '#ffdf96'
    c.fillRect(0, height, w, h - height)
    top = height + 112
  }
  if (wx || !v.photo) {
    c.save()
    c.beginPath()
    c.arc(932, 50, 216, 0, Math.PI * 2)
    c.clip()
    c.fillStyle = wx ? '#f9c273' : '#fb9c47'
    c.fillRect(600, 0, 490, 270)
    c.fillStyle = accent
    c.beginPath()
    c.arc(946, 98, 72, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = ink
    c.lineWidth = 3
    for (let i = 0; i < 12; i++) {
      c.beginPath()
      c.moveTo(650, 160 + i * 9)
      c.bezierCurveTo(815, 55 + i * 8, 932, 300 + i * 6, 1090, 92 + i * 7)
      c.stroke()
    }
    c.restore()
  }
  c.fillStyle = accent
  c.font = 'bold 27px Arial'
  c.fillText('CMI   /   ' + (wx ? 'JOURNAL' : 'NOTES'), 72, top - 33)
  const room = h - top - 140
  const maxLines = wx ? 4 : 6
  let lines: string[] = [],
    size = wx ? 88 : 98
  for (; size >= 30; size -= 2) {
    c.font = 'bold ' + size + 'px "Songti SC", "Noto Serif CJK SC", serif'
    lines = linesFor(c, v.card, 930, maxLines, wordEnds(v.card))
    if (lines.length * size * 1.34 < room && lines.every((l) => c.measureText(l).width < 940)) break
  }
  c.fillStyle = ink
  c.textBaseline = 'middle'
  const y = top + room / 2 - ((lines.length - 1) * size * 1.34) / 2
  lines.forEach((line, i) => c.fillText(line, 72, y + i * size * 1.34, 930))
  c.fillStyle = accent
  c.fillRect(74, h - 106, 72, 6)
  c.font = '500 27px "PingFang SC", sans-serif'
  c.fillText(v.coverLine, 170, h - 102, 826)
  paper(c, w, h)
  label(c)
  return writeImage(sid, c)
}
export async function platformCover(sid: string, c: Target, text: string, src?: string, generated = false) {
  const ctx = canvas(1, 1)
  await drawCover(ctx.canvas, {
    title: text,
    subtitle: '',
    ratio: c === 'wechat' ? 'wide' : 'tall',
    style: src ? 'photo' : c === 'wechat' ? 'forest' : 'sunset',
    image: src,
  })
  if (generated) label(ctx)
  return writeImage(sid, ctx)
}
export async function renderVariant(sid: string, c: Target, v: Plan, revision: number): Promise<Variant> {
  const wx = c === 'wechat'
  const art = await illustration(sid, v)
  const image = art || (await quoteCard(sid, c, v))
  const artwork = art ? v.art : v.photo
  const cover = await platformCover(sid, c, v.coverLine, artwork, Boolean(v.art))
  const page = document.createElement('div')
  const appendImage = (src: string, alt: string) => {
    const img = document.createElement('img')
    img.setAttribute('src', src)
    img.alt = alt
    page.append(img)
  }
  v.paragraphs.forEach((p, i) => {
    const tag = wx ? (p.type === 'heading' ? 'h2' : p.type === 'quote' ? 'blockquote' : 'p') : 'p'
    const el = document.createElement(tag)
    const inner = tag === 'blockquote' ? document.createElement('p') : el
    inner.textContent = p.text
    if (el !== inner) el.append(inner)
    page.append(el)
    if (wx && i + 1 === v.imageAfter) appendImage(image, art ? '文章插画 · AI 生成' : '图文卡 · AI 生成')
  })
  if (!wx) appendImage(image, art ? '笔记插画 · AI 生成' : '图文卡 · AI 生成')
  return {
    title: v.title,
    alternatives: v.alternatives,
    html: page.innerHTML,
    baseRevision: revision,
    tags: v.tags,
    cover,
    artwork,
    aiArtwork: Boolean(art),
    coverLine: v.coverLine,
    ai: true,
    check: v.check,
    imageNote: [v.imageWarning, art ? 'AI 原创插画' : v.photo ? '原图与 AI 图文卡' : 'AI 图文卡']
      .filter(Boolean)
      .join(' · '),
  }
}
