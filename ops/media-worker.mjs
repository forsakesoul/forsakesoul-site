const hosts = new Set(['forsakesoul.cc','palmhelm.forsakesoul.cc','nakama.forsakesoul.cc',
  'routecheck.forsakesoul.cc','probelet.forsakesoul.cc','skills.forsakesoul.cc']);

function reject(status, headers = {}) {
  return new Response(null, {status, headers:{'Cache-Control':'no-store', ...headers}});
}

export function span(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2])) return null;
  const offset = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size-1) : size-1;
  if (offset > end || offset >= size) return null;
  return {offset, length:end-offset+1};
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.slice(1);
    const download = path.startsWith('downloads/files/');
    if (!hosts.has(url.hostname) || (download && url.hostname !== 'forsakesoul.cc')) return reject(404);
    if (!['GET','HEAD'].includes(request.method)) return reject(405, {Allow:'GET, HEAD'});
    if (/^_astro\/[\w.-]+\.css$/.test(path)) return fetch(request);
    if (url.search || url.protocol !== 'https:') return reject(403);
    const ref = request.headers.get('Referer');
    if (ref && !URL.canParse(ref)) return reject(403);
    if (ref && !hosts.has(new URL(ref).host)) return reject(403);
    if (!/^(?:(?:_astro|films|social)\/[\w.-]+\.(?:webp|jpg|png|svg|mp4)|mark\.svg|stack\.svg|share\.png|downloads\/files\/[\w.-]+\.(?:zip|dmg|tar\.gz))$/.test(path)) return reject(404);
    const ip = request.headers.get('CF-Connecting-IP');
    const limit = download ? env.DOWNLOAD_LIMIT : env.MEDIA_LIMIT;
    if (!ip || !(await limit.limit({key:ip})).success) return reject(429,{'Retry-After':'10'});
    const range = request.headers.get('Range');
    if (range && !/^bytes=(?:\d{1,15}-\d{0,15}|-\d{1,15})$/.test(range)) return reject(416);

    const cacheable = !download && request.method === 'GET' && !range;
    const cacheKey = request.url + '?storage=r2-v1';
    if (cacheable) {
      const hit = await caches.default.match(cacheKey);
      if (hit) return hit;
    }
    let key = 'assets/'+path;
    if (download) {
      const pointer = await env.MEDIA.get('active.json');
      if (!pointer) return reject(503);
      key = (await pointer.json())[path];
      if (!key) return reject(404);
    }
    let part;
    if (range) {
      const meta = await env.MEDIA.head(key);
      if (!meta) return reject(404);
      if (!request.headers.has('If-Range') || request.headers.get('If-Range') === meta.httpEtag) {
        part = span(range,meta.size);
        if (!part) return reject(416,{'Content-Range':'bytes */'+meta.size});
      }
    }
    const obj = request.method === 'HEAD' ? await env.MEDIA.head(key)
      : await env.MEDIA.get(key,part ? {range:part} : {});
    if (!obj) return reject(404);
    const headers = new Headers({
      'Content-Type':obj.httpMetadata?.contentType || 'application/octet-stream',
      'Content-Length':String(part ? part.length : obj.size),
      'Accept-Ranges':'bytes', 'ETag':obj.httpEtag, 'X-Site-Storage':'R2',
      'X-Content-Type-Options':'nosniff',
      'Cache-Control':download ? 'no-store, no-transform' : 'public, max-age=300, s-maxage=3600'
    });
    if (download) headers.set('Content-Disposition','attachment');
    if (part) headers.set('Content-Range','bytes '+part.offset+'-'+(part.offset+part.length-1)+'/'+obj.size);
    const response = new Response(obj.body ?? null, {status:part ? 206 : 200, headers});
    if (cacheable) ctx.waitUntil(caches.default.put(cacheKey,response.clone()));
    return response;
  }
};
