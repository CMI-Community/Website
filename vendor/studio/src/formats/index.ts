import type { Variant } from '../studio'
import { cleanHtml, fragment, fromText, imageSource, plainText } from './html'
export { cleanHtml, fromMarkdown, fromText, toText } from './html'

export type Channel = 'wechat' | 'xhs' | 'blog' | 'substack' | 'markdown'
export interface PostInput {
  title: string
  html: string
  tags: string[]
  cover: string
  variants?: Partial<Record<Channel, Variant>>
}
// A saved platform draft replaces both fields, including deliberately empty values.
// Project only publishable fields. Never include drafts for other channels.
export function channelPost(doc: PostInput, channel: Channel): Omit<PostInput, 'variants'> {
  const draft = doc.variants?.[channel] ?? doc
  return {
    title: draft.title,
    html: draft.html,
    tags: draft.tags ?? doc.tags,
    cover: draft.cover ?? doc.cover,
  }
}
export interface PostOutput {
  html: string
  text: string
  warnings: string[]
}

// Only fetch images from our own library. Never follow redirects to external hosts.
async function localImage(src: string) {
  if (!/^\/(?:studio-assets\/logo\.png|media\/poster-colors\/[\w.-]+|api\/v1\/admin\/(?:media\/[\w-]+|inbox\/[\w-]+\/[\w-]+\/\d+|photos\/[\w-]+\/(?:image|preview)|studio\/spaces\/[\w-]+\/files\/[\w-]+))$/.test(src)) return ''
  const response = await fetch(src, { redirect: 'error', mode: 'same-origin' })
  if (!response.ok) return ''
  const blob = await response.blob()
  if (!/^image\/(?:jpeg|png|gif|webp)$/i.test(blob.type) || blob.size > 12 * 1024 * 1024) return ''
  return new Promise<string>((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => resolve('')
    reader.readAsDataURL(blob)
  })
}

export async function embedImages(
  root: HTMLElement,
  warnings: string[],
  cache = new Map<string, Promise<string>>()
) {
  let external = 0
  let missing = 0
  for (const img of root.querySelectorAll('img')) {
    const src = img.getAttribute('src') || ''
    if (/^data:/i.test(src)) continue
    if (/^https?:/i.test(src)) {
      external++
      const a = img.ownerDocument.createElement('a')
      a.setAttribute('href', src)
      a.setAttribute('rel', 'noopener noreferrer')
      a.textContent = '〔' + (img.alt || '查看原图') + '〕'
      if (img.closest('a')) img.replaceWith(a.textContent)
      else img.replaceWith(a)
      continue
    }
    if (!cache.has(src))
      cache.set(
        src,
        localImage(src).catch(() => '')
      )
    const data = await cache.get(src)
    if (data) img.setAttribute('src', data)
    else {
      missing++
      img.replaceWith('〔' + (img.alt || '图片需重新上传') + '〕')
    }
  }
  if (external) warnings.push(external + ' 张外链图片未抓取，已保留链接。若要随文导出，请先换成本地图片。')
  if (missing) warnings.push(missing + ' 张本地图片读取失败，导出中仅保留说明，请检查后重试。')
}

const inline: Record<string, string> = {
  h1: 'font-size:25px;font-weight:700;line-height:1.45;margin:24px 0 16px;',
  h2: 'font-size:20px;font-weight:700;line-height:1.55;color:#1c5547;margin:30px 0 12px;',
  h3: 'font-size:18px;font-weight:700;line-height:1.6;margin:24px 0 12px;',
  p: 'margin:0 0 16px;font-size:16px;line-height:1.85;',
  img: 'display:block;max-width:100%;height:auto;margin:16px auto;',
  blockquote:
    'border-left:3px solid #538372;color:#425c51;background:#f3f7f5;margin:20px 0;padding:14px 16px 1px;',
  a: 'color:#256752;text-decoration:underline;overflow-wrap:anywhere;',
  strong: 'font-weight:700;',
  em: 'font-style:italic;',
  mark: 'background-color:#fff1b8;',
  ul: 'list-style:disc;padding-left:24px;margin:12px 0;',
  ol: 'list-style:decimal;padding-left:24px;margin:12px 0;',
  li: 'margin:0 0 6px;line-height:1.8;',
  hr: 'border:0;border-top:1px solid #d6dfdc;margin:24px auto;',
  pre: 'padding:14px;background:#edf2ef;white-space:pre-wrap;overflow-wrap:anywhere;',
  code: 'font-size:14px;font-family:monospace;background:#edf2ef;white-space:pre-wrap;',
  table: 'border-collapse:collapse;width:100%;font-size:14px;margin:16px 0;word-break:break-word;',
  th: 'background:#edf2ef;border:1px solid #d3ded9;padding:6px;text-align:left;',
  td: 'border:1px solid #d3ded9;padding:6px;',
}

function wechat(root: HTMLElement) {
  for (const el of root.querySelectorAll('*')) {
    const style = inline[el.localName]
    if (style) el.setAttribute('style', style + (el.getAttribute('style') || ''))
  }
  return (
    '<section style="font-family:-apple-system,BlinkMacSystemFont,PingFang SC,Microsoft YaHei,sans-serif;line-height:1.85;font-size:16px;color:#282f2d;letter-spacing:0.5px;overflow-wrap:anywhere;">' +
    root.innerHTML +
    '</section>'
  )
}

async function markdown(root: HTMLElement) {
  const { default: Turndown } = await import('turndown')
  const md = new Turndown({ headingStyle: 'atx', bulletListMarker: '-', codeBlockStyle: 'fenced' })
  const escape = md.escape.bind(md)
  md.escape = (text) => escape(text).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  // Preserve merged cells and inline formatting without turning tables into flat text.
  md.keep(['table', 'sub', 'sup', 'mark', 'u'])
  md.addRule('strike', { filter: ['s', 'del'], replacement: (text) => '~~' + text + '~~' })
  md.addRule('image', {
    filter: 'img',
    replacement: (_, node) => {
      const img = node as HTMLImageElement
      const alt = img.alt.replace(/[[\]\\<>\r\n]/g, ' ')
      return '![' + alt + '](' + img.getAttribute('src') + ')'
    },
  })
  return md.turndown(root)
}

function addHeader(root: HTMLElement, doc: PostInput) {
  const cover = imageSource(doc.cover)
  if (cover) {
    const img = root.ownerDocument.createElement('img')
    img.setAttribute('src', cover)
    img.alt = '封面'
    root.prepend(img)
  }
  if (doc.title.trim()) {
    const title = root.ownerDocument.createElement('h1')
    title.textContent = doc.title.trim()
    root.prepend(title)
  }
}

export async function formatPost(input: PostInput, channel: Channel): Promise<PostOutput> {
  const doc = channelPost(input, channel)
  const warnings: string[] = []
  const root = fragment(cleanHtml(doc.html))
  if (channel === 'xhs') {
    const body = plainText(root, true)
    const hashtags = new Set(doc.tags.map((t) => t.replace(/[\s#＃]+/gu, '')).filter(Boolean))
    const tags = Array.from(hashtags, (tag) => '#' + tag).filter((tag) => !body.includes(tag))
    const text = [body, tags.join(' ')].filter(Boolean).join('\n\n')
    if (root.querySelector('img') || doc.cover)
      warnings.push('小红书导出的正文为纯文字，封面和配图可在 ZIP 中单独获取。')
    return { html: fromText(text), text, warnings }
  }
  if (channel === 'blog' || channel === 'markdown') addHeader(root, doc)
  await embedImages(root, warnings)
  if (channel === 'wechat' && root.querySelector('a'))
    warnings.push('公众号可能限制外链，请在粘贴后检查链接。')
  if (['wechat', 'substack'].includes(channel) && root.querySelector('img')) {
    warnings.push('图片已嵌入导出内容。平台可能过滤内嵌图片，请在目标草稿中逐张预览。')
  }
  const text = channel === 'markdown' ? await markdown(root) : plainText(root)
  const html = channel === 'wechat' ? wechat(root) : root.innerHTML
  return { html, text, warnings }
}
