// A stand-in for the small part of Google Drive's REST API that web/src/webdrive.js uses, so the store can be tested without Google.
// Supports: about, list (children of a folder, or the app folder in root), create folder, download, metadata, trash/move/rename
// (PATCH), delete, multipart create and media update. It can also misbehave on purpose: listings that lag, an expired token,
// "slow down" answers.
module.exports = function fakeDrive() {
  const files = new Map(); let n = 0, clock = 0;
  const d = { token: 'tok1', files, calls: [], lagMs: 0, fail: [], rootId: 'ROOT', email: 'writer@example.com' };
  files.set('ROOT', { id: 'ROOT', name: 'My Drive', mimeType: 'application/vnd.google-apps.folder', parents: [], trashed: false, content: Buffer.alloc(0), modified: 1, created: 0 });
  const stamp = () => { clock = Math.max(clock + 1, Date.now()); return clock; };
  const res = (status, body) => {
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body ?? {}));
    return { ok: status >= 200 && status < 300, status, json: async () => JSON.parse(buf.toString()), text: async () => buf.toString(), arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
  };
  const meta = f => ({ id: f.id, name: f.name, mimeType: f.mimeType, modifiedTime: new Date(f.modified).toISOString(), size: String(f.content.length), sha256Checksum: f.mimeType === 'application/vnd.google-apps.folder' ? undefined : require('crypto').createHash('sha256').update(f.content).digest('hex'), trashed: f.trashed, createdTime: new Date(f.created || 0).toISOString() });
  const bodyBuf = async b => b == null ? Buffer.alloc(0) : Buffer.isBuffer(b) ? b : typeof b === 'string' ? Buffer.from(b) : Buffer.from(await b.arrayBuffer());
  function multipart(buf, ct) {
    const b = /boundary=(.+)$/.exec(ct)[1], delim = Buffer.from('--' + b), parts = []; let pos = buf.indexOf(delim);
    while (pos >= 0) { const next = buf.indexOf(delim, pos + delim.length); if (next < 0) break; let seg = buf.slice(pos + delim.length, next); seg = seg.slice(2, seg.length - 2); const he = seg.indexOf('\r\n\r\n'); parts.push({ head: seg.slice(0, he).toString(), body: seg.slice(he + 4) }); pos = next; }
    return parts;
  }
  d.fetch = async (url, init = {}) => {
    const u = new URL(url), method = (init.method || 'GET').toUpperCase(), p = u.pathname;
    d.calls.push(method + ' ' + p);
    if ((init.headers || {}).Authorization !== 'Bearer ' + d.token) return res(401, { error: { code: 401, message: 'Invalid Credentials' } });
    if (d.fail.length) { const f = d.fail.shift(); return res(f, { error: { code: f, errors: [{ reason: f === 403 ? 'userRateLimitExceeded' : 'backendError' }], message: 'slow down' } }); }
    const id = x => (x === 'root' ? 'ROOT' : x);
    if (p === '/drive/v3/about') return res(200, { user: { displayName: 'A Writer', emailAddress: d.email } });
    if (p === '/drive/v3/files' && method === 'GET') {
      const q = u.searchParams.get('q') || '', par = /'([^']+)' in parents/.exec(q), nm = /name='([^']+)'/.exec(q), mt = /mimeType='([^']+)'/.exec(q), now = Date.now();
      const out = [...files.values()].filter(f => f.id !== 'ROOT' && !f.trashed && (!par || f.parents.includes(id(par[1]))) && (!nm || f.name === nm[1]) && (!mt || f.mimeType === mt[1]) && !(d.lagMs && now - f.created < d.lagMs)).map(meta);
      return res(200, { files: out });
    }
    if (p === '/drive/v3/files' && method === 'POST') {
      const j = JSON.parse((await bodyBuf(init.body)).toString()), f = { id: 'id' + ++n, name: j.name, mimeType: j.mimeType || 'application/octet-stream', parents: (j.parents || ['ROOT']).map(id), trashed: false, content: Buffer.alloc(0), modified: stamp(), created: Date.now() };
      files.set(f.id, f); return res(200, { id: f.id });
    }
    if (p === '/upload/drive/v3/files' && method === 'POST') {
      const parts = multipart(await bodyBuf(init.body), init.headers['Content-Type']), j = JSON.parse(parts[0].body.toString());
      const f = { id: 'id' + ++n, name: j.name, mimeType: /Content-Type: ([^\r\n]+)/.exec(parts[1].head)[1], parents: (j.parents || ['ROOT']).map(id), trashed: false, content: parts[1].body, modified: stamp(), created: Date.now() };
      files.set(f.id, f); return res(200, { id: f.id });
    }
    let m = /^\/upload\/drive\/v3\/files\/([^/]+)$/.exec(p);
    if (m && method === 'PATCH') { const f = files.get(m[1]); if (!f) return res(404, {}); f.content = await bodyBuf(init.body); f.modified = stamp(); return res(200, { id: f.id, trashed: f.trashed }); }   // as Drive does: a file in the trash still takes a new content
    m = /^\/drive\/v3\/files\/([^/]+)$/.exec(p);
    if (m) {
      const f = files.get(m[1]); if (!f) return res(404, { error: { message: 'File not found' } });
      if (method === 'GET') return u.searchParams.get('alt') === 'media' ? (f.trashed ? res(404, {}) : res(200, f.content)) : res(200, meta(f));
      if (method === 'DELETE') { files.delete(f.id); return res(204, ''); }
      if (method === 'PATCH') {
        const j = JSON.parse((await bodyBuf(init.body)).toString() || '{}');
        if (j.trashed !== undefined) f.trashed = !!j.trashed; if (j.name) f.name = j.name;
        const add = u.searchParams.get('addParents'), rem = u.searchParams.get('removeParents');
        if (rem) f.parents = f.parents.filter(x => x !== id(rem)); if (add) f.parents.push(id(add));
        f.modified = stamp(); return res(200, { id: f.id });
      }
    }
    return res(404, { error: { message: 'not handled: ' + method + ' ' + p } });
  };
  return d;
};
