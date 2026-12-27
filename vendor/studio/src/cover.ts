export type CoverOptions = {
  title: string
  subtitle: string
  style: 'forest' | 'sunset' | 'photo'
  ratio: 'wide' | 'tall' | 'square'
  image?: string
}

type Pen = CanvasRenderingContext2D
const sizes = { wide: [1410, 600], tall: [1080, 1440], square: [1080, 1080] }
const serif = '"Songti SC", "STSong", "Noto Serif CJK SC", "Source Han Serif SC", "SimSun", Georgia, serif'
const sans = '"PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", Arial, sans-serif'
const renders = new WeakMap<HTMLCanvasElement, symbol>()

function disc(c: Pen, x: number, y: number, r: number, fill: string) {
  c.beginPath()
  c.arc(x, y, r, 0, 2 * Math.PI)
  c.fillStyle = fill
  c.fill()
}

// A seeded, repeating grain keeps previews and the final PNG identical.
export function paper(c: Pen, w: number, h: number) {
  const pattern = document.createElement('canvas')
  pattern.width = pattern.height = 211
  const pen = pattern.getContext('2d')!
  const pixels = pen.createImageData(211, 211)
  let n = 79
  for (let i = 0; i < pixels.data.length; i += 4) {
    n = (Math.imul(n, 1664525) + 1013904223) | 0
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = n < 0 ? 0 : 255
    pixels.data[i + 3] = n & 15
  }
  pen.putImageData(pixels, 0, 0)
  c.fillStyle = c.createPattern(pattern, 'repeat')!
  c.fillRect(0, 0, w, h)
}

function hills(c: Pen, w: number, h: number, light: boolean) {
  const wide = w > h
  const sx = w * (wide ? 0.803 : 0.714)
  const sy = h * (wide ? 0.393 : w === h ? 0.64 : 0.615)
  const r = Math.min(w, h) * (wide ? 0.205 : 0.136)
  const sky = c.createLinearGradient(0, 0, w, h)
  sky.addColorStop(0, light ? '#fff1d8' : '#083739')
  sky.addColorStop(1, light ? '#f2d6aa' : '#0c5952')
  c.fillStyle = sky
  c.fillRect(0, 0, w, h)

  c.strokeStyle = light ? '#a74b2c69' : '#ffe5a384'
  c.lineWidth = 1.35
  for (const scale of [1.14, 1.24, 1.47]) {
    c.beginPath()
    c.arc(sx, sy, scale * r, 0, Math.PI * 2)
    c.stroke()
  }
  disc(c, sx, sy, r, light ? '#e3522a' : '#f5754a')
  c.save()
  c.clip()
  c.fillStyle = light ? '#ffb05d' : '#ffb976'
  for (let i = 0; i < 12; i++) c.fillRect(sx - r, sy + r * (i * 0.075 - 0.085), 2 * r, i * 0.62 + 0.55)
  c.restore()

  // Each ridge is a separate print layer. Draw the same paths into the
  // foreground a second time, shifted by a few pixels, as contour lines.
  c.save()
  const horizon = wide ? 0 : 0.416
  c.translate(0, h * horizon)
  c.scale(w, h * (1 - horizon))
  const layers = [
    'M0 .92 C.31 .95 .58 .80 .705 .535 C.795 .344 .84 .68 1 .32',
    'M0 1 C.36 .94 .68 .97 .81 .59 C.89 .40 .92 .533 1 .50',
    'M0 .848 C.20 .727 .44 .955 .632 .724 C.747 .59 .867 .715 1 .913',
    'M0 .926 C.18 .788 .33 .956 .46 .938 C.75 .894 .874 .71 1 .629',
    'M0 .96 C.25 .82 .42 .99 .61 .876 C.75 .785 .88 .895 1 1.03',
  ]
  const ink = light
    ? ['#dda26d', '#bd6a47', '#598275', '#215657', '#0a3b3c']
    : ['#6ca68f', '#49847c', '#276a64', '#104944', '#052d30']
  layers.forEach((d, i) => {
    c.fillStyle = ink[i]
    c.fill(new Path2D(d + ' L1 1.5 L0 1.5Z'))
    if (i < 2) return
    const ridge = new Path2D(d)
    c.save()
    c.lineWidth = 0.00138
    c.strokeStyle = i === 4 ? '#ffc9779a' : '#fff0b949'
    for (let j = 1; j <= (i === 4 ? 13 : 6); j++) {
      c.translate(0.003, 0.007 + 0.001 * j)
      c.stroke(ridge)
    }
    c.restore()
  })
  c.restore()
  paper(c, w, h)
}

async function photo(c: Pen, w: number, h: number, src?: string) {
  if (
    !src ||
    !(
      /^data:image\/(?:jpeg|png|webp|gif);base64,/i.test(src) ||
      (/^\/(?:samples\/|api\/workspaces\/[\w-]+\/files\/)/.test(src) &&
        new URL(src, location.href).origin === location.origin)
    )
  ) {
    throw new Error('请选择一张已存入本机素材库的图片。')
  }
  const image = new Image()
  image.src = src
  try {
    await image.decode()
  } catch {
    throw new Error('图片无法读取，请更换本机素材。')
  }
  const k = Math.max(w / image.width, h / image.height)
  const iw = image.width * k,
    ih = image.height * k
  c.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih)
  const wide = w > h
  const shade = wide ? c.createLinearGradient(0, 0, w, 0) : c.createLinearGradient(0, h, 0, 0)
  shade.addColorStop(0, '#011e22ef')
  shade.addColorStop(wide ? 0.61 : 0.46, '#09292cb5')
  shade.addColorStop(0.9, '#061d2020')
  shade.addColorStop(1, '#01191a1a')
  c.fillStyle = shade
  c.fillRect(0, 0, w, h)
  if (!wide) {
    const top = c.createLinearGradient(0, 0, 0, h * 0.26)
    top.addColorStop(0, '#001c20a0')
    top.addColorStop(1, '#001c2000')
    c.fillStyle = top
    c.fillRect(0, 0, w, h * 0.26)
  }
}

function shorten(c: Pen, text: string, max: number) {
  if (c.measureText(text).width <= max) return text
  const chars = Array.from(text)
  while (chars.length && c.measureText(chars.join('') + '…').width > max) chars.pop()
  return chars.join('').trimEnd() + '…'
}

// Prefer whole words in Chinese and Latin scripts when the browser has ICU.
export function wordEnds(text: string) {
  const { Segmenter } = Intl as typeof Intl & {
    Segmenter?: new (
      lang: string,
      options: { granularity: string }
    ) => {
      segment(value: string): Iterable<{ segment: string }>
    }
  }
  const ends = new Set<number>()
  if (!Segmenter) return ends
  const words = new Segmenter('zh-CN', { granularity: 'word' })
  let end = 0
  for (const { segment } of words.segment(text)) {
    end += Array.from(segment).length
    ends.add(end)
  }
  return ends
}

export function linesFor(c: Pen, text: string, max: number, limit: number, ends: Set<number>) {
  const chars = Array.from(text)
  const length = chars.length
  const lines: string[] = []
  while (chars.length && lines.length < limit) {
    const rest = chars.join('')
    if (lines.length === limit - 1 || c.measureText(rest).width <= max) return [...lines, rest]
    let count = 1
    while (count < chars.length && c.measureText(chars.slice(0, count + 1).join('')).width <= max) count++
    const ideal = Math.ceil(chars.length / Math.min(limit - lines.length, Math.ceil(chars.length / count)))
    let split = count,
      cost = Infinity
    for (let i = 1; i <= count; i++) {
      const a = chars[i - 1],
        b = chars[i]
      const score =
        Math.abs(i - ideal) +
        (/^[。。，、！？；：”）】》」,.!?:;]/.test(b) ? 100 : 0) +
        (/[（“【《「]/.test(a) ? 100 : 0) +
        (/[a-z0-9]/i.test(a) && /[a-z0-9]/i.test(b) ? 5 : 0) +
        (ends.size && !ends.has(length - chars.length + i) ? 1.9 : 0) -
        (/[，。！？：、,?!: ]/.test(a) ? 2.5 : 0)
      if (score < cost) {
        split = i
        cost = score
      }
    }
    lines.push(chars.splice(0, split).join('').trim())
    while (chars[0] === ' ') chars.shift()
  }
  return lines
}

function type(c: Pen, w: number, h: number, o: CoverOptions) {
  const wide = w > h,
    picture = o.style === 'photo',
    light = o.style === 'sunset'
  const ink = light ? '#0a3f3c' : '#fff2d7'
  const x = w * (wide ? 0.063 : 0.078)
  const top = wide ? 76 : 94
  const unit = wide ? 1 : 1.17
  c.save()
  c.translate(x + unit * 17, top)
  c.strokeStyle = light ? '#ed572c' : '#ff9364'
  c.lineWidth = 3.75 * unit
  for (let i = 0; i < 8; i++) {
    c.rotate(Math.PI / 8)
    c.beginPath()
    c.moveTo(0, -17 * unit)
    c.lineTo(0, 17 * unit)
    c.stroke()
  }
  c.restore()
  c.fillStyle = ink
  c.font = 'bold ' + Math.round(21 * unit) + 'px Arial, sans-serif'
  c.textBaseline = 'middle'
  c.fillText('C M I   /   S T U D I O', x + unit * 51, top + 1)
  const max = w * (wide ? (picture ? 0.698 : 0.591) : 0.844)
  const title = o.title.trim().replace(/\s+/g, ' ').slice(0, 240)
  const ends = wordEnds(title)
  const limit = wide ? 2 : 3
  const room = h * (wide ? 0.455 : picture ? 0.394 : 0.278)
  let size = wide ? 121 : 138
  let lines: string[] = []
  const min = wide ? 56 : 57
  for (; size >= min; size -= 2) {
    c.font = 'bold ' + size + 'px ' + serif
    lines = linesFor(c, title, max, limit, ends)
    if (
      size - 2 < min ||
      (lines.length * size * 1.17 <= room && lines.every((t) => c.measureText(t).width <= max))
    )
      break
  }
  const step = size * 1.17
  const subtitleSize = wide ? 29 : 35
  const gap = o.subtitle.trim() ? subtitleSize * 1.86 : 0
  const anchor = wide ? h * 0.465 : picture ? h * 0.742 : h * 0.285
  const y = anchor - ((lines.length - 1) * step + gap) / 2
  lines.forEach((line, i) => c.fillText(shorten(c, line, max), x - 3, y + i * step))
  if (gap) {
    const bottom = y + (lines.length - 1) * step + step * 0.56 + subtitleSize
    c.font = '500 ' + subtitleSize + 'px ' + sans
    c.fillStyle = light ? '#28594e' : '#fff2db'
    c.fillText(shorten(c, o.subtitle.trim().replace(/\s+/g, ' ').slice(0, 160), max), x, bottom)
  }
}

export async function drawCover(canvas: HTMLCanvasElement, opts: CoverOptions): Promise<void> {
  const key = Symbol()
  renders.set(canvas, key)
  const [w, h] = sizes[opts.ratio]
  const buffer = document.createElement('canvas')
  buffer.width = w
  buffer.height = h
  const c = buffer.getContext('2d')!
  if (opts.style === 'photo') await photo(c, w, h, opts.image)
  else hills(c, w, h, opts.style === 'sunset')
  if (renders.get(canvas) !== key) return
  type(c, w, h, opts)
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(buffer, 0, 0)
}
