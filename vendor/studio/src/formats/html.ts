import DOMPurify from 'dompurify'
import { marked } from 'marked'

const tags =
  'article main section div figure figcaption p h1 h2 h3 h4 h5 h6 hr br blockquote pre code ul ol li table thead tbody tfoot tr th td caption a img b strong i em s del strike mark sub sup u span'.split(
    ' '
  )
const blocks =
  'p,h1,h2,h3,h4,h5,h6,hr,blockquote,pre,ol,ul,li,table,figure,figcaption,article,main,div,section'
const lazy = ['data-src', 'data-original', 'data-actualsrc', 'data-lazy-src', 'src']

// Keep parsed images in a document without a browsing context. No remote lookup.
export function fragment(html: string): HTMLDivElement {
  const template = document.createElement('template')
  template.innerHTML = html
  const root = template.content.ownerDocument.createElement('div')
  root.append(template.content)
  return root
}

function webAddress(value: string) {
  if (!/^(?:https?:)?\/\//i.test(value)) return ''
  try {
    const u = new URL(value.startsWith('//') ? 'https:' + value : value)
    return !u.username && !u.password && /^https?:$/.test(u.protocol) ? u.href : ''
  } catch {
    return ''
  }
}

export function imageSource(value: string) {
  if (!value) return ''
  if (/^data:image\/(?:jpeg|png|gif|webp);base64,[a-z0-9+/]+={0,2}$/i.test(value)) return value
  try {
    const u = new URL(value, location.origin)
    if (u.origin === location.origin) {
      return /^\/(?:studio-assets\/logo\.png|media\/poster-colors\/[\w.-]+|api\/v1\/admin\/(?:media\/[\w-]+|inbox\/[\w-]+\/[\w-]+\/\d+|photos\/[\w-]+\/(?:image|preview)|studio\/spaces\/[\w-]+\/files\/[\w-]+))$/.test(u.pathname) &&
        !/%2e|%2f|%5c/i.test(u.pathname)
        ? u.pathname
        : ''
    }
  } catch {
    return ''
  }
  return webAddress(value)
}

function link(value: string) {
  return /^(?:mailto:|tel:|#)[^\s<>"]+$/i.test(value) ? value : webAddress(value)
}

function color(value: string) {
  return /^(?:#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([0-9.% ,/+-]+\)|[a-z]{1,24})$/i.test(value) &&
    !/^(?:transparent|inherit|initial|unset|currentcolor)$/i.test(value)
    ? value
    : ''
}

// Flatten layout containers while preserving actual paragraph breaks.
function unwrapLayout(el: HTMLElement, alignment: string) {
  const doc = el.ownerDocument
  const out = doc.createDocumentFragment()
  let p = doc.createElement('p')
  const flush = () => {
    if (p.textContent?.trim() || p.querySelector('br,img')) out.append(p)
    p = doc.createElement('p')
  }
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === 1 && (node as Element).matches(blocks)) {
      flush()
      out.append(node)
    } else p.append(node)
  }
  flush()
  if (/^(left|right|center|justify)$/.test(alignment)) {
    for (const child of out.querySelectorAll<HTMLElement>('p,h1,h2,h3,h4,h5,h6')) {
      if (!child.style.textAlign) child.style.textAlign = alignment
    }
  }
  el.replaceWith(out)
}

function normalize(el: HTMLElement) {
  const doc = el.ownerDocument
  const tag = el.localName
  const attr = (name: string) => el.getAttribute(name)?.trim() || ''
  const { fontWeight, fontStyle, textDecorationLine, display, visibility, textAlign } = el.style
  const ink = color(el.style.color)
  const highlight = color(el.style.backgroundColor) || color(attr('data-color'))
  if (el.hidden || attr('aria-hidden') === 'true' || display === 'none' || visibility === 'hidden') {
    el.remove()
    return
  }

  // Rebuild attributes from scratch. Never pass pasted CSS through to the editor.
  const keep: Record<string, string> = {}
  if (tag === 'img') {
    keep.src = lazy.map((key) => imageSource(attr(key))).find(Boolean) || ''
    keep.alt = attr('alt')
    if (!keep.src) {
      el.replaceWith(doc.createTextNode(keep.alt || '〔图片需重新上传〕'))
      return
    }
    keep.referrerpolicy = 'no-referrer'
  } else if (tag === 'a') {
    keep.href = link(attr('href'))
    if (!keep.href) {
      el.replaceWith(...el.childNodes)
      return
    }
    keep.rel = 'noopener noreferrer'
  } else if (tag === 'td' || tag === 'th') {
    for (const key of ['colspan', 'rowspan']) {
      if (/^[1-9]\d?$/.test(attr(key))) keep[key] = attr(key)
    }
  } else if (tag === 'ol' && /^\d{1,6}$/.test(attr('start'))) keep.start = attr('start')
  else if (tag === 'code' && /^language-[\w+-]+$/.test(attr('class'))) keep.class = attr('class')
  for (const key of el.getAttributeNames()) el.removeAttribute(key)
  for (const [key, value] of Object.entries(keep)) el.setAttribute(key, value)
  if (el.matches('p,h1,h2,h3,h4,h5,h6,td,th') && /^(left|right|center|justify)$/.test(textAlign)) {
    el.style.textAlign = textAlign
  }
  if (ink && el.matches('span,strong,em,u,s,p,h1,h2,h3,h4,h5,h6,mark,a')) el.style.color = ink
  if (tag === 'mark' && highlight) {
    el.style.backgroundColor = highlight
    el.setAttribute('data-color', highlight)
  }

  if (tag === 'pre') {
    for (const br of el.querySelectorAll('br')) br.replaceWith('\n')
    return
  }
  if (el.matches('div,section,article,main,figure,figcaption')) {
    unwrapLayout(el, textAlign)
    return
  }
  if (el.matches('span,b,i,strike,del,p,a,strong,em,u,s,mark')) {
    const wrappers = new Set<string>()
    if (tag === 'span' && highlight && !/^(white|rgb\(255, 255, 255\))$/i.test(highlight))
      wrappers.add('mark')
    if (
      (tag === 'b' && fontWeight !== 'normal' && fontWeight !== '400') ||
      fontWeight === 'bold' ||
      Number(fontWeight) >= 600
    )
      wrappers.add('strong')
    if (tag === 'i' || fontStyle === 'italic') wrappers.add('em')
    if (textDecorationLine.includes('underline')) wrappers.add('u')
    if (tag === 'strike' || tag === 'del' || textDecorationLine.includes('line-through')) wrappers.add('s')
    for (const name of wrappers) {
      if (tag === name || !el.hasChildNodes()) continue
      const wrapper = doc.createElement(name)
      if (name === 'mark') {
        wrapper.style.backgroundColor = highlight
        wrapper.setAttribute('data-color', highlight)
      }
      wrapper.append(...el.childNodes)
      el.append(wrapper)
    }
    if (el.matches('b,i,strike,del') || (tag === 'span' && !ink)) el.replaceWith(...el.childNodes)
  }
}

function tidyBlocks(root: HTMLElement) {
  const walk = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const node = walk.currentNode as Text
    if (!node.parentElement?.closest('pre,code')) {
      node.data = node.data.replace(/[\u200b\ufeff]/g, '').replace(/[\t \u00a0]+/g, ' ')
    }
  }
  // Adjacent CSS selectors skip text nodes and would collapse actual lines.
  for (const br of root.querySelectorAll('br')) {
    if (br.previousSibling?.nodeName === 'BR' && !br.closest('pre,code')) br.remove()
  }
  for (const p of root.querySelectorAll('p,h1,h2,h3,h4,h5,h6,blockquote')) {
    if (!p.textContent?.trim() && !p.querySelector('img,hr,table,pre')) p.remove()
    else {
      if (p.firstChild?.nodeType === 3) (p.firstChild as Text).data = (p.firstChild as Text).data.trimStart()
      if (p.lastChild?.nodeType === 3) (p.lastChild as Text).data = (p.lastChild as Text).data.trimEnd()
    }
  }
}

export function cleanHtml(html: string, tidy = false) {
  const initial = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: tags,
    ALLOWED_ATTR: [
      ...lazy,
      'href',
      'alt',
      'style',
      'class',
      'hidden',
      'aria-hidden',
      'colspan',
      'rowspan',
      'start',
      'data-color',
    ],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  })
  const root = fragment(initial)
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('*')).reverse()) normalize(el)
  if (tidy) tidyBlocks(root)
  return DOMPurify.sanitize(root.innerHTML, {
    ALLOWED_TAGS: tags,
    ALLOWED_ATTR: [
      'href',
      'rel',
      'src',
      'alt',
      'class',
      'colspan',
      'rowspan',
      'start',
      'referrerpolicy',
      'style',
      'data-color',
    ],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  })
}

export function fromMarkdown(md: string) {
  return cleanHtml(marked.parse(md, { async: false, gfm: true }))
}

export function fromText(text: string) {
  const root = fragment('')
  root.textContent = text.replace(/\r\n?/g, '\n')
  return '<p>' + root.innerHTML.replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>') + '</p>'
}

// Text for plain-text paste, captions and reading previews; keep list numbering.
export function plainText(root: HTMLElement, skipImages = false) {
  function render(node: Node): string {
    if (node.nodeType === 3) return (node.textContent || '').replace(/[\n\r\t]+/g, ' ')
    const el = node as HTMLElement
    const tag = el.localName
    if (tag === 'br') return '\n'
    if (tag === 'hr') return '\n\n——\n\n'
    if (tag === 'img') return skipImages ? '' : '〔' + (el.getAttribute('alt') || '图片') + '〕'
    if (tag === 'pre') return '\n\n' + el.textContent + '\n\n'
    const inner = Array.from(el.childNodes, render).join('')
    if (tag === 'li') {
      const list = el.parentElement as HTMLOListElement | null
      const marker =
        list?.localName === 'ol' ? list.start + Array.from(list.children).indexOf(el) + '. ' : '• '
      return marker + inner.trim() + '\n'
    }
    if (tag === 'tr') return inner.trim() + '\n'
    if (tag === 'td' || tag === 'th') return inner.trim() + '\t'
    return el.matches(blocks) ? '\n\n' + inner.trim() + '\n\n' : inner
  }
  return render(root)
    .replace(/[ \t]*\n[ \t]*(?=\n)/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function toText(html: string) {
  return plainText(fragment(cleanHtml(html)))
}
