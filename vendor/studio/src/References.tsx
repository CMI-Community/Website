import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import type { Editor } from '@tiptap/react'
import { api, localImage } from './studio'
import type { Studio } from './useStudio'
import { Picker } from './site/Picker'
import { markup, type Action, type Result, type Row } from './site/catalog'
const preview = async (path: string) => {
  if (!localImage(path)) throw Error()
  return path
}
export function References({ s, editor, close }: { s: Studio; editor: Editor | null; close: () => void }) {
  const [data, setData] = useState<Result>()
  const [error, setError] = useState(''),
    [tick, refresh] = useState(0),
    [pending, wait] = useState(true)
  const pin = new URLSearchParams(location.search).get('clip') || ''
  function finish() {
    if (pin) history.replaceState(history.state, '', location.pathname)
    close()
  }
  useEffect(() => {
    let live = true
    api<Result>('/api/v1/admin/studio/library')
      .then((result) => {
        if (live) setData(result)
      })
      .catch(() => {
        if (live) setError('读取失败，请检查管理员登录或刷新素材。')
      })
      .finally(() => {
        if (live) wait(false)
      })
    return () => {
      live = false
    }
  }, [tick])
  async function pick(x: Row, action: Action, url: string) {
    const d = s.curr.current
    if ((action === 'image' || action === 'cover') && (!x.image || !localImage(x.image)))
      throw Error('图片地址不可用。')
    const html = markup(x, action, x.image || '', url)
    if (!d) {
      await s.create({ title: x.title.slice(0, 70), html, sources: [x.key] })
      if (s.curr.current) finish()
      return
    }
    if (html && (!editor || editor.isDestroyed || !editor.chain().focus().insertContent(html).run()))
      throw Error('请选择正文插入位置。')
    s.patch({
      sources:
        action === 'remove'
          ? d.sources.filter((k) => k !== x.key)
          : Array.from(new Set([...d.sources, x.key])),
      ...(action === 'cover' ? { cover: x.image } : {}),
    })
    await s.flush()
    toast.success(
      action === 'remove'
        ? '已解除关联，保留正文'
        : action === 'cover'
          ? '已设为封面'
          : html
            ? '已插入并关联来源'
            : '已关联来源'
    )
  }
  return (
    <Picker
      pin={pin}
      start={pin ? '采集箱' : '全部'}
      data={data}
      close={finish}
      error={error}
      pending={pending}
      refresh={() => {
        wait(true)
        setError('')
        refresh((n) => n + 1)
      }}
      hasDoc={!!s.doc}
      preview={preview}
      pick={pick}
      isLinked={(x) => !!s.doc?.sources.includes(x.key)}
      header={
        <>
          <span>CMI 官网 · 当前管理员</span>
          <span className="grow" />
          <a href="/admin/inbox" target="_blank" rel="noreferrer">
            整理采集箱 ↗
          </a>
          <a href="/admin/photos" target="_blank" rel="noreferrer">
            管理照片 ↗
          </a>
        </>
      }
    />
  )
}
