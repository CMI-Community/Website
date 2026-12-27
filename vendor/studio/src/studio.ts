import { toast } from 'sonner'
import type { Channel } from './formats'
export type Platform = Exclude<Channel, 'markdown'>
export type Variant = {
  title: string
  html: string
  baseRevision: number
  cover?: string
  tags?: string[]
  ai?: boolean
  aiArtwork?: boolean
  alternatives?: string[]
  coverLine?: string
  artwork?: string
  imageNote?: string
  check?: string
}
export type Doc = {
  variants?: Partial<Record<Channel, Variant>>
  id: string
  title: string
  html: string
  raw: string
  cover: string
  kind: string
  status: string
  collection: string
  tags: string[]
  channels: Platform[]
  sources: string[]
  revision: number
  createdAt: string
  updatedAt: string
}
export type Asset = { id: string; title: string; kind: string; html: string; url: string; createdAt: string }
export type Space = { id: string; name: string; seeded: boolean }
export type Version = { id: string; createdAt: string; label: string; doc: Doc }
export type Patch = (changes: Partial<Doc>) => void
export const kinds = ['博客', '想法', '公众号文章', '小红书笔记', '私密随笔']
export const states = ['草稿', '待审核', '待发布', '已归档']
export const platforms: Platform[] = ['wechat', 'xhs', 'blog', 'substack']
export const names: Record<Channel, string> = {
  wechat: '微信公众号',
  blog: '官网博客',
  xhs: '小红书',
  substack: 'Substack',
  markdown: 'Markdown',
}
export const base = (space: string) => '/api/workspaces/' + space
export function safeFile(title: string) {
  return (title.trim() || '未命名文稿').slice(0, 75).replace(/[\\/:*?"<>|]/g, '-')
}
export function when(dt: string) {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(dt))
}
export function flip<T>(list: T[], value: T) {
  return list.includes(value) ? list.filter((t) => t !== value) : [...list, value]
}
export function err(e: unknown) {
  toast.error(e instanceof Error ? e.message : '操作未完成，请重试')
}
export class ApiError extends Error {
  constructor(
    public status: number,
    msg: string
  ) {
    super(msg)
  }
}
export async function api<T>(url: string, body?: unknown, method = 'POST'): Promise<T> {
  const opts: RequestInit =
    body === undefined
      ? {}
      : {
          method,
          headers: { 'Content-Type': body instanceof Blob ? body.type : 'application/json' },
          body: body instanceof Blob ? body : JSON.stringify(body),
        }
  const resp = await fetch(url.replace(/^\/api\/workspaces/, '/api/v1/admin/studio/spaces'), {...opts,cache:'no-store',credentials:'same-origin',redirect:'error'})
  const data = await resp.json().catch(() => null)
  if (!resp.ok || !data)
    throw new ApiError(resp.status, data?.error?.message || '连接中断，请检查登录状态')
  return data
}
export function upload(space: string, file: Blob) {
  return api<{ url: string }>(base(space) + '/files', file).then((r) => r.url)
}
export function saveBlob(blob: Blob, file: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = file
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
export const localImage = (src: string) =>
  /^\/(studio-assets\/|media\/poster-colors\/|api\/v1\/admin\/(?:inbox|photos|studio|media)\/)|^data:image\/(jpeg|png|gif|webp);base64,/.test(src)
export async function copy(text: string, html?: string) {
  try {
    if (html)
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/plain': new Blob([text], { type: 'text/plain' }),
          'text/html': new Blob([html], { type: 'text/html' }),
        }),
      ])
    else await navigator.clipboard.writeText(text)
  } catch {
    const onCopy = (event: ClipboardEvent) => {
      event.preventDefault()
      event.clipboardData?.setData('text/plain', text)
      if (html) event.clipboardData?.setData('text/html', html)
    }
    document.addEventListener('copy', onCopy)
    let ok = false
    try {
      ok = document.execCommand('copy')
    } finally {
      document.removeEventListener('copy', onCopy)
    }
    if (!ok) {
      toast.error('浏览器未允许复制，可选中预览手动复制或下载文件')
      return
    }
  }
  toast.success(html ? '已复制带格式的正文，请在目标草稿检查图片和排版' : '已复制')
}
