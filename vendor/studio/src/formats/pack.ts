import { strToU8, zipSync } from 'fflate'
import { cleanHtml, fragment, imageSource } from './html'
import { channelPost, embedImages, formatPost, type Channel, type PostInput } from './index'

const names: Record<Channel, string> = {
  wechat: '微信公众号',
  xhs: '小红书',
  blog: '官网博客',
  substack: 'Substack',
  markdown: 'Markdown',
}

// Only sanitized, generated article markup belongs inside the copy area.
// Headings, controls and clipboard status outside it stay out of the payload.
export function copyPage(html: string, platform: string) {
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, '0')
  ).join('')
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${platform} · 复制正文</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f5f6f4;color:#203d34;font:16px/1.8 system-ui,sans-serif;overflow-wrap:anywhere}
header{position:sticky;top:0;display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding:12px max(16px,calc((100vw - 680px)/2));background:#f5f6f4;border-bottom:1px solid #dae1dc}
header span{flex:1;font-size:13px;color:#53665b}button{background:#185a47;color:white;padding:9px 18px;border:0;border-radius:8px;font:inherit;cursor:pointer}
main{max-width:740px;margin:22px auto;background:white;color:#262b28;padding:clamp(18px,5vw,36px)}
img{display:block;max-width:100%;height:auto;margin:1em auto}table{border-collapse:collapse}td,th{border:1px solid #ccd6d1;padding:6px}pre{white-space:pre-wrap}
</style>
</head>
<body>
<header><strong>${platform}</strong><span role="status">粘贴到目标草稿后，请逐张检查图片。</span><button type="button">复制正文</button></header>
<main>${html}</main>
<script nonce="${nonce}">
const article=document.querySelector('main'), statusText=document.querySelector('[role=status]')
document.querySelector('button').addEventListener('click',async()=>{
  const done='正文已复制，请粘贴到目标草稿。'
  try{
    const item=new ClipboardItem({
      'text/html':new Blob([article.innerHTML],{type:'text/html'}),
      'text/plain':new Blob([article.innerText],{type:'text/plain'})
    })
    await navigator.clipboard.write([item])
    statusText.textContent=done
  }catch{
    const range=document.createRange(), selection=getSelection()
    range.selectNodeContents(article)
    selection.removeAllRanges()
    selection.addRange(range)
    statusText.textContent='正文已选中，请按 ⌘C 或 Ctrl+C 复制。'
    if(document.execCommand('copy'))statusText.textContent=done
  }
})
</script>
</body>
</html>`
}

export async function pack(doc: PostInput, channels: Channel[]): Promise<{ blob: Blob; warnings: string[] }> {
  const targets = Array.from(new Set(channels))
  if (!targets.length || targets.some((c) => !Object.hasOwnProperty.call(names, c))) {
    throw new Error('请先选择至少一个有效的导出平台。')
  }
  const files: Record<string, Uint8Array> = {}
  const warnings: string[] = []
  const imageCache = new Map<string, Promise<string>>()
  async function readCover(doc: PostInput) {
    const cover = fragment('')
    if (doc.cover) {
      const src = imageSource(doc.cover)
      if (src && !/^https?:/i.test(src)) {
        const img = cover.ownerDocument.createElement('img')
        img.setAttribute('src', src)
        cover.append(img)
        await embedImages(cover, [], imageCache)
      }
      if (!cover.querySelector('img')) warnings.push('封面未能打包，请选择本地图片后重试。')
    }
    return cover.querySelector('img')?.getAttribute('src') || ''
  }

  // Only prepare the master if at least one selected target uses it. A package
  // containing solely platform drafts must not include excluded master images.
  async function prepare(post: PostInput, folder = '') {
    const coverData = await readCover(post)
    const root = fragment(cleanHtml(post.html))
    const problems: string[] = []
    await embedImages(root, problems, imageCache)
    const label = folder ? folder.slice(0, -1) : '主文'
    warnings.push(...problems.map((problem) => label + ' · ' + problem))
    const ready: PostInput = { title: post.title, html: root.innerHTML, cover: coverData, tags: post.tags }
    const paths = new Map<string, string>()
    files[folder + '图片/'] = new Uint8Array()
    function addImage(data: string, label: string) {
      const match = /^data:image\/(png|jpeg|gif|webp);base64,/i.exec(data)
      if (!match) return
      const ext = match[1].toLowerCase().replace('jpeg', 'jpg')
      const path = '图片/' + label + '.' + ext
      try {
        files[folder + path] = Uint8Array.from(atob(data.slice(match[0].length)), (c) => c.charCodeAt(0))
        paths.set(data, (folder ? './' : '../') + path)
      } catch {
        warnings.push(label + ' 无法解码，请检查图片。')
      }
    }
    if (coverData) addImage(coverData, '封面')
    let sequence = 0
    for (const img of root.querySelectorAll('img')) {
      const data = img.getAttribute('src') || ''
      if (!paths.has(data)) addImage(data, '正文-' + String(++sequence).padStart(2, '0'))
    }
    return { ready, paths }
  }
  let master: Awaited<ReturnType<typeof prepare>> | undefined
  for (const target of targets) {
    const name = names[target]
    const post = channelPost(doc, target)
    const { ready, paths } = doc.variants?.[target]
      ? await prepare(post, name + '/')
      : (master ??= await prepare(post))
    // The original image nodes are omitted from plain text, including remote images.
    const output = await formatPost(target === 'xhs' ? post : ready, target)
    warnings.push(...output.warnings)
    files[name + '/标题.txt'] = strToU8(post.title)
    if (target === 'xhs') files[name + '/正文.txt'] = strToU8(output.text)
    else if (target === 'markdown') {
      const md = output.text.replace(
        /data:image\/(?:png|jpeg|gif|webp);base64,[\da-z+/]+=*/gi,
        (src) => paths.get(src) || src
      )
      files[name + '/正文.md'] = strToU8(md)
    } else {
      files[name + '/正文.html'] = strToU8(copyPage(output.html, name))
    }
  }
  const unique = Array.from(new Set(warnings))
  const notes = [
    '请先解压整个文件夹，打开对应平台的正文，再复制到目标草稿。此操作只生成文件。',
    '公众号、Substack 和小红书的标题单独存放。博客和 Markdown 正文已包含标题和可用封面。',
    '已内嵌的图片可在 HTML 中离线查看。Markdown 使用相对路径，请保留图片文件夹。',
    ...(targets.some((t) => doc.variants?.[t])
      ? ['独立版的图片在对应平台目录内，沿用主文的渠道共用根目录中的图片。']
      : []),
    ...unique,
  ]
  files['导出说明.txt'] = strToU8(notes.join('\n\n'))
  const bytes = zipSync(files, { level: 3 })
  return { blob: new Blob([new Uint8Array(bytes)], { type: 'application/zip' }), warnings: unique }
}
