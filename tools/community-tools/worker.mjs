import { head, navigation, files, catalog } from './navigation.mjs';
import { withCollectionNavigation, withShaodianNavigation } from './collection-navigation.mjs';
import { renderHome, NOT_FOUND, UNAVAILABLE } from './pages.mjs';
import { PROJECT_IMAGES } from './project-images.mjs';
import { PROJECTS, SHAODIAN } from './projects.mjs';

const PUBLIC_ORIGIN = 'https://tool.cmi.community';
const RELEASE = 'directory-20261224-subpages';
const PROXIED_PROJECTS = PROJECTS.filter(project => project.prefix && project.binding);
const LEGACY_ASSETS = new Set([
  '/app.js', '/board.js', '/account.js', '/components.js', '/route.js', '/flight.js',
  '/style.css', '/components.css', '/brand/cmi-community-logo.png',
]);
const LEGACY_SCRIPT = "if(['#board','#composer','#mine'].includes(location.hash)){location.replace('/shaodian/'+location.search+location.hash)};";

function response(body, status = 200, headers = {}) {
  return new Response(body, {
    status,
    headers: { 'cache-control': 'no-store', 'x-cmi-tools-version': RELEASE, ...headers },
  });
}
function html(request, body, status = 200) {
  return response(request.method === 'HEAD' ? null : body, status, {
    'content-type': 'text/html; charset=utf-8',
    'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'x-robots-tag': 'noindex, nofollow',
  });
}
function redirect(target, status = 308) {
  return response(null, status, { location: target });
}

async function projectRequest(request, env, project, prefixed) {
  if (project.binding === 'UKIYO_E') {
    // Use the original path for Access. Only pass the signed assertion to the editor.
    if (!env.UKIYO_E) return response('作品目录暂不可用',503);
    const headers = new Headers(request.headers);
    headers.delete('cookie');
    headers.delete('authorization');
    headers.delete('x-ukiyo-access');
    const assertion = request.headers.get('cf-access-jwt-assertion');
    if (assertion && new URL(request.url).pathname.startsWith('/ukiyo-e/admin')) {
      headers.set('x-ukiyo-access',assertion);
    }
    try {
      const upstream = await env.UKIYO_E.fetch(new Request(request,{headers}));
      const url = new URL(request.url);
      const result = request.method === 'GET' && url.pathname === '/ukiyo-e/'
        ? await withCollectionNavigation(upstream, url)
        : new Response(upstream.body, upstream);
      result.headers.set('x-cmi-tools-version', RELEASE);
      return result;
    } catch {
      return response('作品目录暂不可用',503);
    }
  }
  const publicUrl = new URL(request.url);
  const upstreamUrl = new URL(request.url);
  if (prefixed) upstreamUrl.pathname = publicUrl.pathname.slice(project.prefix.length - 1);
  const headers = new Headers(request.headers);
  // Preserve the established trust boundary between the two Workers.
  headers.set('x-shaodian-client-ip', request.headers.get('cf-connecting-ip') || 'unknown');
  const upstreamRequest = new Request(upstreamUrl, new Request(request, { headers }));
  if (!env[project.binding]) return unavailable();
  try {
    const upstream = await env[project.binding].fetch(upstreamRequest);
    const outgoing = request.method === 'GET' && publicUrl.pathname === SHAODIAN.prefix
      ? await withShaodianNavigation(upstream, publicUrl)
      : new Response(upstream.body, upstream);
    outgoing.headers.set('x-cmi-tools-version', RELEASE);
    const location = upstream.headers.get('location');
    if (prefixed && location) {
      const target = new URL(location, upstreamUrl);
      if (target.origin === PUBLIC_ORIGIN && !target.pathname.startsWith(project.prefix)) {
        const canonical = new URL(PUBLIC_ORIGIN);
        canonical.pathname = project.prefix.slice(0, -1) + target.pathname;
        canonical.search = target.search;
        canonical.hash = target.hash;
        outgoing.headers.set('location', canonical.href);
      }
    }
    // Cookies keep their established names, values, Domain and Path, so existing
    // browser identities continue to reach the same origin and backend records.
    return outgoing;
  } catch {
    return unavailable();
  }
  function unavailable() {
    return upstreamUrl.pathname.startsWith('/api/')
      ? response(JSON.stringify({ error: '捎点服务暂时无法连接，请稍后重试。' }), 503, { 'content-type': 'application/json; charset=utf-8' })
      : html(request, UNAVAILABLE, 503);
  }
}

export default {
  async fetch(request, env = {}) {
    const url = new URL(request.url);
    if (url.hostname !== 'tool.cmi.community') return response('Not found', 404);
    if (url.protocol === 'http:') {
      url.protocol = 'https:';
      return redirect(url.href);
    }
    if (/^\/ukiyo-e(?:\/|$)/i.test(url.pathname) && !url.pathname.startsWith('/ukiyo-e/')) {
      return redirect('/ukiyo-e/' + url.pathname.slice('/ukiyo-e/'.length) + url.search);
    }
    for (const project of PROXIED_PROJECTS) {
      if (url.pathname === project.prefix.slice(0, -1)) return redirect(project.prefix + url.search);
      if (url.pathname === project.prefix + 'index.html') return redirect(project.prefix + url.search);
      if (url.pathname.startsWith(project.prefix)) return projectRequest(request, env, project, true);
    }
    // Previously opened root-based pages must still be able to finish their
    // requests without losing cookies, request bodies, methods or the Origin.
    if (url.pathname.startsWith('/api/') || LEGACY_ASSETS.has(url.pathname)) {
      return projectRequest(request, env, SHAODIAN, false);
    }
    if (!['GET', 'HEAD'].includes(request.method)) return response(null, 405, { allow: 'GET, HEAD' });
    if (url.pathname === '/legacy-shaodian.js') {
      return response(request.method === 'HEAD' ? null : LEGACY_SCRIPT, 200, {
        'content-type': 'application/javascript; charset=utf-8',
        'x-content-type-options': 'nosniff',
      });
    }
    const file = files.get(url.pathname);
    if (file) return response(request.method === 'HEAD' ? null : file.body, 200, {
      'content-type': file.type, 'cache-control': 'public, max-age=3600, must-revalidate',
      'x-content-type-options': 'nosniff',
    });
    const image = PROJECT_IMAGES.get(url.pathname);
    if (image) {
      return response(request.method === 'HEAD' ? null : image, 200, {
        'content-type': 'image/webp',
        'content-length': String(image.byteLength),
        'cache-control': 'public, max-age=86400',
        'x-content-type-options': 'nosniff',
      });
    }
    const home = url.pathname === '/' || url.pathname === '/index.html';
    if (!home) return html(request, NOT_FOUND, 404);
    const lang = url.searchParams.get('lang') === 'en' ? 'en' : 'zh';
    const page = renderHome(lang, catalog[lang]).replace('<!--CMI_HEAD-->', head).replace('<!--CMI_NAV-->', navigation.tools[lang]);
    return html(request, page);
  },
};
