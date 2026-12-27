import { useEffect, useState, useRef } from 'react'
import { toFile, apply } from './saveCover'
import { Check, Upload, Download, ImagePlus, WandSparkles } from 'lucide-react'
import { drawCover, type CoverOptions } from './cover'
import { Dialog } from './ui'
import { err, localImage, upload, safeFile, saveBlob, type Doc } from './studio'
import type { Studio } from './useStudio'
export function CoverMaker({ s, d, close }: { s: Studio; d: Doc; close: () => void }) {
  const [style, setStyle] = useState<CoverOptions['style']>('forest'),
    [ratio, setRatio] = useState<CoverOptions['ratio']>('wide'),
    [title, setTitle] = useState(d.title),
    [subtitle, setSubtitle] = useState(d.collection),
    [image, setImage] = useState(localImage(d.cover) ? d.cover : '/studio-assets/logo.png'),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let current = true
    setReady(false)
    const timer = setTimeout(() => {
      drawCover(canvas.current!, { title, subtitle, ratio, style, image })
        .then(() => current && setReady(true))
        .catch(err)
    }, 80)
    return () => {
      clearTimeout(timer)
      current = false
    }
  }, [title, subtitle, ratio, style, image])
  async function make(download = false) {
    setBusy(true)
    try {
      const blob = await toFile(canvas.current!)
      if (download) saveBlob(blob, safeFile(title) + '.png')
      else {
        await apply(s, d, blob)
        close()
      }
    } catch (e) {
      err(e)
    } finally {
      setBusy(false)
    }
  }
  async function file(f: File) {
    setBusy(true)
    try {
      const url = await upload(s.space!.id, f)
      await s.addAsset({ kind: '图片', title: f.name, url })
      setImage(url)
      setStyle('photo')
    } catch (e) {
      err(e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog title="制作封面" close={close}>
      <div className="form-scroll stack">
        <div className="canvas-box">
          <canvas ref={canvas} />
        </div>
        <div className="row spread wrap">
          <div className="filters">
            {(['forest', 'sunset', 'photo'] as const).map((t, i) => (
              <button className={style === t ? 'on' : ''} key={t} onClick={() => setStyle(t)}>
                {['山林', '落日', '图片'][i]}
              </button>
            ))}
          </div>
          <select
            className="btn"
            aria-label="封面比例"
            value={ratio}
            onChange={(e) => setRatio(e.target.value as typeof ratio)}
          >
            <option value="wide">横版 2.35∶1</option>
            <option value="tall">竖版 3∶4</option>
            <option value="square">方形 1∶1</option>
          </select>
        </div>
        <input
          className="field"
          aria-label="封面标题"
          value={title}
          placeholder="封面标题"
          onChange={(e) => setTitle(e.target.value)}
        />
        <input
          className="field"
          aria-label="副标题"
          value={subtitle}
          placeholder="专题或副标题"
          onChange={(e) => setSubtitle(e.target.value)}
        />
        <div className="row spread">
          <label className="btn">
            <Upload />
            上传图片
            <input
              type="file"
              hidden
              accept="image/png,image/jpeg,image/gif,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void file(f)
              }}
            />
          </label>
          {style === 'photo' && (
            <button
              className="btn"
              onClick={() => {
                const a = s.assets.find((a) => a.url === image)
                s.patch({ cover: image, ...(a && { sources: Array.from(new Set([...d.sources, a.id])) }) })
                close()
              }}
            >
              <ImagePlus />
              直接用原图
            </button>
          )}
        </div>
        <div className="picker">
          {Array.from(
            new Set([
              ...s.assets.filter((a) => a.kind === '图片' && localImage(a.url)).map((a) => a.url),
              image,
            ])
          ).map((u) => (
            <button
              key={u}
              aria-label="选择底图"
              className={style === 'photo' && u === image ? 'on' : ''}
              onClick={() => {
                setImage(u)
                setStyle('photo')
              }}
            >
              <img src={u} alt="" />
            </button>
          ))}
        </div>
        <p className="hint">在本机用模板排版。封面文字可单独修改，长标题可能省略。请以预览为准。</p>
      </div>
      <footer>
        {d.cover && (
          <button
            className="subtle"
            onClick={() => {
              s.patch({ cover: '' })
              close()
            }}
          >
            移除封面
          </button>
        )}
        <button disabled={busy || !ready} className="btn" onClick={() => make(true)}>
          <Download />
          PNG
        </button>
        <button disabled={busy || !ready} className="btn primary" onClick={() => make()}>
          {busy ? <WandSparkles /> : <Check />}生成并应用
        </button>
      </footer>
    </Dialog>
  )
}
