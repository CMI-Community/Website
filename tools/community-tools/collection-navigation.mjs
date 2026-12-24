import { head, navigation } from './navigation.mjs';

// Only the public catalogue passes through here. Keep its three language choices,
// search state and owner-provided HTML. Admin, API, print and asset responses pass through.
export async function withCollectionNavigation(upstream, url) {
  if (upstream.status !== 200 || !upstream.headers.get('content-type')?.startsWith('text/html')) {
    return new Response(upstream.body, upstream);
  }
  const lang = url.searchParams.get('lang') === 'en' ? 'en' : 'zh';
  const original = await upstream.text();
  const body = '<body class="site-page">';
  if (!original.includes(body) || !original.includes('</head>') || original.includes('class="cm-header"')) {
    return new Response(original, upstream);
  }
  const page = original.replace('</head>', head + `<style>
    .site-page .site-header{position:static}
    .site-page .header-inner{min-height:60px}
    @media(max-width:700px){
      .site-page .header-inner{display:flex;flex-wrap:wrap}
      .site-page .site-nav{flex:auto}
      .site-page .brand{margin-right:auto}
    }
    @media(max-width:560px){
      .site-page .header-inner{gap:4px;padding-block:6px}
      .site-page .brand{display:none}
    }
  </style></head>`)
    .replace(body, body + navigation['ukiyo-e'][lang])
    .replace(/<a class="cmi-home"[^>]*>.*?<\/a>/s, '');
  const headers = new Headers(upstream.headers);
  for (const name of ['content-length', 'content-encoding', 'etag', 'last-modified']) headers.delete(name);
  const csp = headers.get('content-security-policy');
  if (csp && !csp.includes('font-src')) headers.set('content-security-policy', csp + "; font-src 'self'");
  return new Response(page, { headers });
}
