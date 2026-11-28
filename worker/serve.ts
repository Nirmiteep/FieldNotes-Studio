interface SiteAsset {type: string; binary: boolean; size: number; data: string}

function displayName(headers: Headers) {
  if (!headers.get('oai-authenticated-user-id')) return '';
  const name = headers.get('oai-authenticated-user-full-name') || '';
  let decoded = name;
  if (headers.get('oai-authenticated-user-full-name-encoding') === 'percent-encoded-utf-8') {
    try { decoded = decodeURIComponent(name); } catch { decoded = ''; }
  }
  const fallback = (headers.get('oai-authenticated-user-email') || '')
    .split('@')[0].split('+')[0].replace(/[._-]+/g, ' ')
    .replace(/(^|\s)\p{L}/gu, character => character.toLocaleUpperCase());
  const visible = decoded.trim() || fallback;
  return Array.from(visible.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()).slice(0, 80).join('');
}

function htmlAttribute(value: string) {
  return value.replace(/[&<>"']/g, char => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  } as Record<string, string>)[char] ?? char);
}

function byteRange(value: string, size: number): [number, number] | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2])) return null;
  if (!match[1]) {
    const suffix = Number(match[2]);
    return suffix > 0 ? [Math.max(0, size-suffix), size-1] : null;
  }
  const start = Number(match[1]);
  const end = match[2] ? Math.min(size-1, Number(match[2])) : size-1;
  return start < size && end >= start ? [start, end] : null;
}

function makeWorker(assets: Record<string, SiteAsset>) {
  return {
    fetch(request: Request) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response('Method not allowed', {status:405, headers:{allow:'GET, HEAD'}});
      }
      const path = new URL(request.url).pathname;
      const key = path === '/' ? '/index.html' : path;
      const asset = Object.hasOwn(assets,key) ? assets[key] : undefined;
      if (!asset) return new Response('Page not found', {status:404});
      const head = request.method === 'HEAD';
      const headers = new Headers({
        'content-type':asset.type,
        'cache-control':'private, max-age=0, must-revalidate',
        'x-content-type-options':'nosniff'
      });
      if (key === '/index.html') {
        const name = htmlAttribute(displayName(request.headers));
        const html = asset.data.replace('content="" data-display-name', () => 'content="'+name+'" data-display-name');
        headers.set('cache-control','private, no-store');
        return new Response(head ? null : html, {headers});
      }
      if (!asset.binary) return new Response(head ? null : asset.data, {headers});

      headers.set('accept-ranges','bytes');
      let start = 0;
      let end = asset.size-1;
      let status = 200;
      const range = request.headers.get('range');
      if (range) {
        const slice = byteRange(range,asset.size);
        if (!slice) {
          headers.set('content-range','bytes */'+asset.size);
          return new Response(null,{status:416,headers});
        }
        [start,end] = slice;
        status = 206;
        headers.set('content-range',`bytes ${start}-${end}/${asset.size}`);
      }
      headers.set('content-length',String(end-start+1));
      if (head) return new Response(null,{status,headers});
      const from = Math.floor(start/3)*4;
      const to = Math.ceil((end+1)/3)*4;
      const decoded = atob(asset.data.slice(from,to));
      const offset = start%3;
      const body = new Uint8Array(end-start+1);
      for (let i = 0; i < body.length; i++) body[i] = decoded.charCodeAt(i+offset);
      return new Response(body,{status,headers});
    }
  };
}
