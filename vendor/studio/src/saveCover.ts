import { toast } from 'sonner'
import { drawCover } from './cover'
import { upload, type Doc } from './studio'
import type { Studio } from './useStudio'
export const toFile = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('无法创建封面，请检查图片'))),
      'image/png'
    )
  )
export async function apply(s: Studio, d: Doc, image: Blob) {
  const sid = s.space!.id
  const url = await upload(sid, image)
  const asset = await s.addAsset(
    { kind: '图片', url, title: (d.title || '新稿').slice(0, 50) + ' · 封面' },
    sid
  )
  if (s.curr.current?.id !== d.id) return
  s.patch({ cover: url, sources: [...s.curr.current.sources, asset.id] })
  toast.success('已生成封面，并收纳到素材库')
}
export async function quickCover(s: Studio, d: Doc) {
  const canvas = document.createElement('canvas')
  await drawCover(canvas, {
    title: d.title || '未命名文稿',
    subtitle: d.collection,
    style: 'forest',
    ratio: d.channels.length === 1 && d.channels[0] === 'xhs' ? 'tall' : 'wide',
  })
  await apply(s, d, await toFile(canvas))
}
