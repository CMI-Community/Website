import { head, navigation } from './navigation.mjs';

// Only the public catalogue passes through here. Keep its three language choices,
// search state and owner-provided HTML. Admin, API, print and asset responses pass through.
export const withCollectionNavigation = (upstream, url) => wrap(upstream, url, 'ukiyo-e');
export const withShaodianNavigation = (upstream, url) => wrap(upstream, url, 'shaodian');

async function wrap(upstream, url, tool) {
  if (upstream.status !== 200 || !upstream.headers.get('content-type')?.startsWith('text/html')) {
    return new Response(upstream.body, upstream);
  }
  const lang = url.searchParams.get('lang') === 'en' ? 'en' : 'zh';
  const original = await upstream.text();
  const board = tool === 'shaodian';
  const body = board ? '<body>' : '<body class="site-page">';
  if (!original.includes(body) || !original.includes('</head>') || original.includes('class="cm-header"')) {
    return new Response(original, upstream);
  }
  // Run navigation before the board's first hash assignment, so a new visit
  // has one history entry and a shared #mine or #composer still works.
  const insert = board && original.includes('<script type="module"') ? '<script type="module"' : '</head>';
  const document = original.replace(insert, head + insert);
  const page = board ? document
    .replace(body, '<body class="cm-shaodian">' + navigation.shaodian[lang])
    .replace('class="nav-actions" aria-label="主导航"', 'class="nav-actions" aria-label="捎点功能"')
    .replaceAll('href="https://cmi.community/" target="_blank" rel="noopener noreferrer"', 'href="https://cmi.community/' + (lang === 'zh' ? '?lang=zh' : '') + '"')
    .replace('了解社区与近期活动 ↗', '了解社区与近期活动 →')
    : document
    .replace('id="viewer" class="viewer"', 'id="viewer" class="viewer" data-cm-layer')
    .replace('id="closeViewer"', 'id="closeViewer" data-cm-dismiss')
    .replace(body, body + navigation['ukiyo-e'][lang])
    .replaceAll('href="https://tool.cmi.community/"', 'href="https://cmi.community/tools' + (lang === 'en' ? '?lang=en' : '') + '"')
    .replace(/<a class="cmi-home"[^>]*>.*?<\/a>/s, '');
  const headers = new Headers(upstream.headers);
  for (const name of ['content-length', 'content-encoding', 'etag', 'last-modified']) headers.delete(name);
  const csp = headers.get('content-security-policy');
  if (csp && !csp.includes('font-src')) headers.set('content-security-policy', csp + "; font-src 'self'");
  return new Response(page, { headers });
}
