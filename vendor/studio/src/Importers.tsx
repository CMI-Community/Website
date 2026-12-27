import { useRef, useState, type ClipboardEvent } from 'react'
import { toast } from 'sonner'
import type { Editor } from '@tiptap/react'
import {
  ArrowDownToLine,
  Copy,
  FileUp,
  Link2,
  Plus,
  Check,
  ClipboardPaste,
  Replace,
  ExternalLink,
} from 'lucide-react'
import { Dialog, type Popup } from './ui'
import { api, base, copy, err, upload, type Asset } from './studio'
import { cleanHtml, fromMarkdown, fromText, toText } from './formats'
import { fragment } from './formats/html'
import type { Studio } from './useStudio'
type InputProps = { s: Studio; close: () => void; editor: Editor | null; mode: Popup }
const contentTypes = ['富文本', 'Markdown', 'HTML', '纯文本']
function safeRaw(raw: string) {
  if (new Blob([raw]).size > 4 * 1024 * 1024) {
    toast('原始 HTML 超过 4 MB，只保存已整理正文')
    return ''
  }
  return raw
}
export function Importer({ s, close, editor, mode }: InputProps) {
  const source = mode === 'source',
    asset = mode === 'newAsset' || mode === 'clip'
  const d = s.doc
  const sid = s.space!.id
  const sel = editor?.state.selection
  const selected = mode === 'clip' && sel ? editor!.state.doc.textBetween(sel.from, sel.to, '\n') : ''
  const [kind, setKind] = useState('摘录'),
    [format, setFormat] = useState(source ? '当前 HTML' : selected ? '纯文本' : '富文本')
  const [data, setData] = useState(source ? d!.html : selected),
    [title, setTitle] = useState(''),
    [url, setUrl] = useState('')
  const [working, setWorking] = useState(false),
    [filename, setFilename] = useState(''),
    [stored, setStored] = useState('')
  const [feed, setFeed] = useState<{ title: string; index: number; url: string }[]>([])
  const [readyUrl, setReadyUrl] = useState('')
  const [receipt, setReceipt] = useState('')
  const [fetching, setFetching] = useState(false)
  const imported = useRef(new Map<string, string>())
  const original = useRef<string>()
  const stop = useRef(false)
  const readRaw = format === '粘贴原文'
  const input = readRaw ? d!.raw : data
  const formatted =
    format === '纯文本' ? fromText(input) : format === 'Markdown' ? fromMarkdown(input) : cleanHtml(input)
  const dom = fragment(formatted)
  const remote = Array.from(dom.querySelectorAll('img'))
    .map((img) => img.getAttribute('src') || '')
    .filter((src) => /^https?:/.test(src))
  const wx = Array.from(new Set(remote)).filter((url) => /^https:\/\/mmbiz\.(qpic|qlogo)\.cn\//i.test(url))
  async function importPictures() {
    if (working || !wx.length) return
    stop.current = false
    setWorking(true)
    setFetching(true)
    const queue = wx.slice(0, 12)
    let count = 0,
      issue = ''
    const rememberRaw = () => {
      if (!source && original.current === undefined && ['富文本', 'HTML'].includes(format))
        original.current = input
    }
    async function takeNext() {
      while (!stop.current && queue.length) {
        const url = queue.shift()!
        try {
          const file = await api<{ url: string }>(base(sid) + '/wechat-image', { url })
          const images = Array.from(dom.querySelectorAll('img')).filter((i) => i.getAttribute('src') === url)
          const label =
            images[0]?.alt || (title.trim() || d?.title || '公众号') + ' · 配图 ' + (wx.indexOf(url) + 1)
          const saved = s.assets.find((a) => a.kind === '图片' && a.url === file.url)
          const id =
            imported.current.get(file.url) ||
            saved?.id ||
            (await s.addAsset({ kind: '图片', title: label.slice(0, 160), url: file.url }, sid)).id
          imported.current.set(file.url, id)
          images.forEach((i) => i.setAttribute('src', file.url))
          count++
          setReceipt('已收纳 ' + count + ' 张图片，正在处理其余图片…')
        } catch (e) {
          issue = e instanceof Error ? e.message : '图片未导入'
        }
      }
    }
    setReceipt('正在从微信图片服务器读取…')
    try {
      await Promise.all([takeNext(), takeNext(), takeNext()])
      if (count) {
        rememberRaw()
        setData(dom.innerHTML)
        setFormat(source ? '当前 HTML' : 'HTML')
      }
      setReceipt(
        '已收纳 ' +
          count +
          ' 张。' +
          (wx.length > count ? '剩余 ' + (wx.length - count) + ' 张可继续导入或本地替换。' : '') +
          (issue ? ' ' + issue : '')
      )
    } finally {
      setWorking(false)
      setFetching(false)
    }
  }
  const showSub = asset && kind === 'Substack',
    pic = asset && kind === '图片'
  async function previewSubstack(item?: number) {
    setWorking(true)
    try {
      const result = await api<{ items?: typeof feed; asset?: Asset }>(base(sid) + '/substack', {
        url: url.trim(),
        item,
      })
      setFeed(result.items || [])
      if (result.asset) {
        const a = result.asset
        setTitle(a.title)
        setFormat('富文本')
        setData(a.html)
        setUrl(a.url)
        setReadyUrl(a.url)
      }
    } catch (e) {
      err(e)
    } finally {
      setWorking(false)
    }
  }
  function paste(e: ClipboardEvent<HTMLTextAreaElement>) {
    if (format !== '富文本') return
    e.preventDefault()
    const raw = e.clipboardData.getData('text/html') || fromText(e.clipboardData.getData('text/plain'))
    original.current = undefined
    setReceipt('')
    setData(raw)
  }
  async function loadFile(file: File) {
    if (file.size > 4 * 1024 * 1024) throw new Error('文本文件需在 4 MB 以内')
    original.current = undefined
    setReceipt('')
    const isHtml = /\.html?$/i.test(file.name)
    setFormat(isHtml ? 'HTML' : /\.md$/i.test(file.name) ? 'Markdown' : '纯文本')
    setData(await file.text())
    if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''))
    setFilename(file.name)
  }
  async function replace(src: string, file: File) {
    setWorking(true)
    try {
      const local = await upload(sid, file)
      if (!source && original.current === undefined && ['富文本', 'HTML'].includes(format))
        original.current = input
      dom.querySelectorAll('img').forEach((i) => {
        if (i.getAttribute('src') === src) i.setAttribute('src', local)
      })
      setData(dom.innerHTML)
      setFormat(source ? '当前 HTML' : 'HTML')
    } catch (e) {
      err(e)
    } finally {
      setWorking(false)
    }
  }
  async function submit(action: 'new' | 'insert' | 'replace' | 'asset') {
    setWorking(true)
    try {
      const html = data.trim() || readRaw ? formatted : ''
      const text = toText(html)
      const inferred =
        title.trim() ||
        dom.querySelector('h1')?.textContent?.trim() ||
        text.split('\n')[0].slice(0, 42) ||
        url ||
        '未命名'
      if (action === 'asset') {
        if (pic && !stored) throw new Error('请选择图片')
        if (!pic && !url.trim() && !text && !dom.querySelector('img')) throw new Error('请填写正文或来源链接')
        await s.addAsset({
          kind,
          title: inferred.slice(0, 500),
          url: pic ? stored : url.trim(),
          html: pic ? '' : html,
        })
        toast.success('已收纳到素材库')
        close()
        return
      }
      if (!text && !dom.querySelector('img')) throw new Error('请先粘贴正文或导入文件')
      const raw =
        format === 'HTML' || format === '富文本'
          ? safeRaw(original.current ?? input)
          : readRaw || source
            ? d?.raw || ''
            : ''
      const sources = [
        ...new Set(
          Array.from(dom.querySelectorAll('img')).flatMap((i) => {
            const assetId = imported.current.get(i.getAttribute('src') || '')
            return assetId ? [assetId] : []
          })
        ),
      ]
      if (action === 'new') {
        const h1 = dom.querySelector('h1')
        if (h1?.textContent?.trim() === inferred) h1.remove()
        await s.create({ kind: '博客', title: inferred, html: dom.innerHTML || html, raw, sources })
      } else if (editor) {
        if (action === 'replace') {
          await s.version('替换正文前')
          editor.chain().focus().setContent(html).run()
        } else editor.chain().focus().insertContent(html).run()
        if (raw) s.patch({ raw })
        if (sources.length)
          s.patch({ sources: Array.from(new Set([...(s.curr.current?.sources || []), ...sources])) })
      }
      close()
    } catch (e) {
      err(e)
    } finally {
      setWorking(false)
    }
  }
  function switchFormat(f: string) {
    if (source) {
      setFormat(f)
      return
    }
    if (f === '纯文本' && format === '富文本') setData(toText(data))
    if (f === '富文本' && format !== 'HTML') setData(formatted)
    setFormat(f)
  }
  return (
    <Dialog
      title={source ? '查看与编辑源码' : asset ? '收纳素材' : '导入内容'}
      close={() => {
        if (fetching) stop.current = true
        else if (!working) close()
      }}
    >
      <div
        className="form-scroll stack"
        ref={(el) => {
          if (el) el.inert = working
        }}
      >
        {asset && (
          <div className="filters wrap">
            {['摘录', '网页', '备忘录', '图片'].map((k) => (
              <button
                key={k}
                className={kind === k ? 'on' : ''}
                onClick={() => {
                  setKind(k)
                  original.current = undefined
                  setReceipt('')
                  setFeed([])
                }}
              >
                {k}
              </button>
            ))}
          </div>
        )}
        {!source && (
          <input
            className="field"
            placeholder={asset ? '素材名称（可选）' : '文稿标题（可选）'}
            aria-label="名称"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        )}
        {asset && !pic && (
          <div className="row">
            <input
              className="field"
              aria-label="来源地址"
              placeholder={showSub ? 'https://作者.substack.com/feed 或 /p/文章名' : '来源网址（可选）'}
              value={url}
              onChange={(e) => {
                setUrl(e.target.value)
                setFeed([])
                if (readyUrl) {
                  setData('')
                  setTitle('')
                  setReadyUrl('')
                }
              }}
            />
            {showSub && (
              <button className="btn" disabled={!url.trim() || working} onClick={() => previewSubstack()}>
                <Link2 />
                读取公开内容
              </button>
            )}
          </div>
        )}
        {showSub && (
          <p className="hint">
            仅在点击读取后访问该 Substack 公开地址，不携带账号登录信息。可粘贴授权内容或导入 HTML。
          </p>
        )}
        {feed.length > 0 && (
          <div className="feed">
            {feed.map((i) => (
              <button key={i.index} disabled={working} onClick={() => previewSubstack(i.index)}>
                {i.index} {i.title}
              </button>
            ))}
          </div>
        )}
        {pic ? (
          <>
            <label className="btn">
              <FileUp />
              选择本地图片
              <input
                hidden
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  setWorking(true)
                  try {
                    setStored(await upload(sid, f))
                    if (!title) setTitle(f.name)
                  } catch (e) {
                    err(e)
                  } finally {
                    setWorking(false)
                  }
                }}
              />
            </label>
            {stored && <img src={stored} alt="" className="picked" />}
          </>
        ) : (
          <>
            <div className="row spread wrap">
              <div className="filters">
                {(source ? ['当前 HTML', '粘贴原文'] : contentTypes).map((f) => (
                  <button key={f} className={f === format ? 'on' : ''} onClick={() => switchFormat(f)}>
                    {f}
                  </button>
                ))}
              </div>
              {!source && (
                <label className="btn">
                  <FileUp />
                  {filename || '打开文件'}
                  <input
                    type="file"
                    accept=".md,.markdown,.html,.htm,.txt"
                    hidden
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) void loadFile(file).catch(err)
                      e.target.value = ''
                    }}
                  />
                </label>
              )}
            </div>
            {format === '富文本' ? (
              <>
                <textarea
                  className="field dropzone"
                  aria-label="粘贴图文"
                  placeholder="在此右键粘贴网页或公众号图文，保留剪贴板中的格式。也可以直接在编辑器粘贴。"
                  value=""
                  onChange={() => {}}
                  onPaste={paste}
                />
                {data && (
                  <div
                    className="rich snippet"
                    onClick={(e) => e.preventDefault()}
                    dangerouslySetInnerHTML={{ __html: formatted }}
                  />
                )}
              </>
            ) : (
              <textarea
                className="field code"
                readOnly={readRaw}
                value={input}
                aria-label={format}
                placeholder={
                  readRaw
                    ? '没有保留的剪贴板 HTML。'
                    : format === '纯文本'
                      ? '写下想法或摘录…'
                      : '输入或粘贴 ' + format
                }
                onChange={(e) => setData(e.target.value)}
              />
            )}
            {source && (
              <p className="hint">
                原文仅保留最近一次富文本粘贴或 HTML
                导入，按纯文本展示。应用时会过滤脚本和不支持的样式，并在版本中保留当前正文。
              </p>
            )}
            {false && (wx.length > 0 || receipt) && (
              <section className="wechat-pictures">
                {wx.length > 0 && (
                  <>
                    <b>公众号配图 · {wx.length} 张</b>
                    <p className="hint">
                      点击后从微信图片服务器获取原图并保存到本空间素材库。请只导入有权使用的图片，每批最多 12
                      张。
                    </p>
                    <button className="btn" disabled={working} onClick={importPictures}>
                      <ArrowDownToLine />
                      批量收纳公众号图片
                    </button>
                  </>
                )}
                {receipt && (
                  <p role="status" className="hint">
                    {receipt}
                  </p>
                )}
              </section>
            )}
            {Array.from(new Set(remote)).map((src) => (
              <div className="row replace" key={src}>
                <a target="_blank" rel="noreferrer" href={src} title={src}>
                  <ExternalLink />
                  {new URL(src).hostname}
                </a>
                <label className="btn">
                  <Replace />
                  本地替换
                  <input
                    type="file"
                    hidden
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) void replace(src, f)
                    }}
                  />
                </label>
              </div>
            ))}
          </>
        )}
      </div>
      <footer>
        {fetching ? (
          <button
            className="btn"
            onClick={() => {
              stop.current = true
              setReceipt('正在等待本批已开始的请求结束…')
            }}
          >
            停止后续读取
          </button>
        ) : (
          source && (
            <button className="btn" onClick={() => copy(input)}>
              <Copy />
              复制源码
            </button>
          )
        )}
        {!source && !asset && editor && (
          <button className="btn" disabled={working} onClick={() => submit('insert')}>
            <ClipboardPaste />
            插入当前文稿
          </button>
        )}
        <button
          className="btn primary"
          disabled={working}
          onClick={() => submit(asset ? 'asset' : source ? 'replace' : 'new')}
        >
          {working ? (
            '处理中…'
          ) : asset ? (
            <>
              <Plus />
              收纳素材
            </>
          ) : source ? (
            <>
              <Check />
              应用到当前正文
            </>
          ) : (
            <>
              <ArrowDownToLine />
              存为新稿
            </>
          )}
        </button>
      </footer>
    </Dialog>
  )
}
