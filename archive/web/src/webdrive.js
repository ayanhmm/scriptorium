/* Scriptorium: Google Drive as one more place stories can live (the web version only).
 *
 * A Drive account is made to look like a folder on the computer: it offers the same few calls as a FileSystemDirectoryHandle
 * (getDirectoryHandle, getFileHandle, entries, removeEntry, getFile, createWritable), so webstore.js keeps stories there with
 * exactly the same code it uses for a real folder.
 *
 * What it can see: only the narrow "drive.file" permission, so only the files and folders this app creates itself, in a folder
 * called "Scriptorium" in the person's My Drive. Their other files are invisible to it. Nothing goes to any server of ours:
 * the page talks straight to Google, with a sign-in that lives in the person's own browser (about an hour at a time; there is no
 * server to hold a longer one, so the page asks them to sign in again when it runs out).
 *
 * Google's own scripts and servers are only contacted when the person reaches for Drive (points at, tabs to or presses "Add Google Drive…") or uses a Drive folder they added.
 */
(function (g) {
  'use strict';
  var FOLDER = 'application/vnd.google-apps.folder', SCOPE = 'https://www.googleapis.com/auth/drive.file', APP_FOLDER = 'Scriptorium';
  var JSON_H = { 'Content-Type': 'application/json' };
  var X = {};   // exported as WSDrive; X.testFetch lets the tests stand in for Google

  function cfg() { return g.SCRIPTORIUM_CONFIG || {}; }
  function slash(u) { return u.charAt(u.length - 1) === '/' ? u : u + '/'; }
  // every address Google is reached at comes from the settings (settings.txt, written into config.js by the build), never from this code
  function api() { return slash(cfg().googleDriveApi); }
  function up() { return slash(cfg().googleDriveUpload); }
  function configured() { var c = cfg(); return !!(c.googleClientId && c.googleSignInScript && c.googleDriveApi && c.googleDriveUpload); }
  function err(name, msg) { var e = new Error(msg || name); e.name = name; return e; }

  /* ---------- the sign-in token (kept for this browser tab only) ---------- */
  var mem = {};
  function tkey(id) { return 'scriptorium:gtoken:' + id; }
  function setToken(id, token, secs) {
    var t = { token: token, exp: Date.now() + secs * 1000 };
    mem[id] = t;
    try { g.sessionStorage.setItem(tkey(id), JSON.stringify(t)); } catch (e) {}
  }
  function getToken(id) {
    var t = mem[id];
    if (!t) { try { t = JSON.parse(g.sessionStorage.getItem(tkey(id)) || 'null'); } catch (e) { t = null; } if (t) mem[id] = t; }
    return t && t.token && t.exp - Date.now() > 60000 ? t.token : null;
  }
  function forget(id) { delete mem[id]; try { g.sessionStorage.removeItem(tkey(id)); } catch (e) {} }

  /* ---------- talking to Google: never more than 4 requests at once, and a patient retry when Google says "slow down" ---------- */
  var active = 0, waiting = [];
  function slot() { return new Promise(function (res) { if (active < 4) { active++; res(); } else waiting.push(res); }); }
  function release() { var n = waiting.shift(); if (n) n(); else active--; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function http(ctx, url, init, tries) {
    tries = tries || 0;
    var tok = ctx.token(); if (!tok) return Promise.reject(err('AuthExpired', 'Your Google sign-in has expired.'));
    var f = X.testFetch || g.fetch.bind(g);
    init = Object.assign({}, init); init.headers = Object.assign({ Authorization: 'Bearer ' + tok }, init.headers || {});
    return slot().then(function () {
      return f(url, init).then(function (r) {
        release();
        return r;
      }, function () {
        release();
        throw err('NetworkError', 'Google Drive cannot be reached. Are you online?');
      });
    }).then(function (r) {
      if (r.ok) return r;
      if (r.status === 401) throw err('AuthExpired', 'Your Google sign-in has expired.');
      if (r.status === 404) throw err('NotFoundError', 'not found');
      return r.text().then(function (t) {
        var j = {}; try { j = JSON.parse(t); } catch (e) {}
        var reason = (j.error && j.error.errors && j.error.errors[0] && j.error.errors[0].reason) || '';
        var makes = (init && init.method === 'POST') || false;   // (a request that makes a file or folder is repeated only when Drive said 'slow down': after a hiccup it may already be made)
        if ((r.status === 429 || (r.status >= 500 && !makes) || (r.status === 403 && /ratelimit/i.test(reason))) && tries < 4) return sleep((X.retryMs === undefined ? 400 : X.retryMs) * Math.pow(2, tries)).then(function () { return http(ctx, url, init, tries + 1); });
        if (reason === 'storageQuotaExceeded') throw err('QuotaExceededError', 'Your Google Drive is full.');
        throw err('DriveError', (j.error && j.error.message) || ('Google Drive answered ' + r.status + '.'));
      });
    });
  }
  function jsonOf(r) { return r.json(); }

  function mimeOf(name) {
    var e = String(name).split('.').pop().toLowerCase();
    return { json: 'application/json', html: 'text/html', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' }[e] || 'application/octet-stream';
  }

  /* ---------- a folder in Drive ---------- */
  // _kids remembers what is in it (name -> { id, kind, t }) because Google's listings can lag a few seconds behind what was just
  // created or removed; entries made or removed in the last two minutes are trusted over the listing.
  function Dir(ctx, id, name) {
    this.kind = 'directory';
    this.name = name;
    this._drive = true;
    this._ctx = ctx;
    this._id = id;
    this._kids = {};
    this._gone = {};
    this._making = {};
  }
  Dir.prototype._list = function () {
    var self = this, base = api() + 'files?q=' + encodeURIComponent("'" + self._id + "' in parents and trashed=false") + '&fields=' + encodeURIComponent('nextPageToken,files(id,name,mimeType)') + '&pageSize=1000';
    function page(tok, acc) {
      return http(self._ctx, base + (tok ? '&pageToken=' + encodeURIComponent(tok) : '')).then(jsonOf).then(function (j) {
        acc = acc.concat(j.files || []);
        return j.nextPageToken ? page(j.nextPageToken, acc) : acc;
      });
    }
    return page('', []).then(function (files) {
      var now = Date.now(), seen = {};
      files.forEach(function (f) {
        if (self._gone[f.name] && now - self._gone[f.name] < 120000) return;
        seen[f.name] = 1; var old = self._kids[f.name], kind = f.mimeType === FOLDER ? 'directory' : 'file';
        self._kids[f.name] = { id: f.id, kind: kind, t: 0, obj: old && old.id === f.id ? old.obj : null };
      });
      Object.keys(self._kids).forEach(function (n) { if (!seen[n] && !(self._kids[n].t && now - self._kids[n].t < 120000)) delete self._kids[n]; });
      return Object.keys(self._kids).map(function (n) { return [n, self._kids[n]]; });
    });
  };
  // every file in this folder with its time, size and SHA-256 (as Google keeps them), in one listing: a story opens without downloading each file to stamp and
  // fingerprint it (review 2026-12-09 mac/web #14). [{ name, kind, modified, size, sha256 }]
  Dir.prototype.infoList = function () {
    var self = this, base = api() + 'files?q=' + encodeURIComponent("'" + self._id + "' in parents and trashed=false") + '&fields=' + encodeURIComponent('nextPageToken,files(id,name,mimeType,modifiedTime,size,sha256Checksum)') + '&pageSize=1000';
    function page(tok, acc) {
      return http(self._ctx, base + (tok ? '&pageToken=' + encodeURIComponent(tok) : '')).then(jsonOf).then(function (j) {
        acc = acc.concat(j.files || []);
        return j.nextPageToken ? page(j.nextPageToken, acc) : acc;
      });
    }
    return page('', []).then(function (files) {
      return files.map(function (f) {
        var kind = f.mimeType === FOLDER ? 'directory' : 'file', old = self._kids[f.name];
        if (!old || old.id !== f.id) self._kids[f.name] = { id: f.id, kind: kind, t: 0, obj: null };
        return { name: f.name, kind: kind, modified: Date.parse(f.modifiedTime) || 0, size: Number(f.size) || 0, sha256: typeof f.sha256Checksum === 'string' ? f.sha256Checksum.toLowerCase() : null };
      });
    });
  };
  // a file's words, straight from Google by the id the last listing gave (one request instead of two; for opening a story, review 2026-12-09 mac/web #14)
  Dir.prototype.readQuick = function (name) {
    var k = this._kids[name];
    if (!k || !k.id || k.kind !== 'file') return Promise.reject(err('NotFoundError'));
    return http(this._ctx, api() + 'files/' + k.id + '?alt=media').then(function (r) { return r.arrayBuffer(); }).then(function (b) { return new TextDecoder('utf-8', { fatal: true }).decode(b); });
  };
  Dir.prototype._handle = function (name, kid) {
    if (!kid.obj) kid.obj = kid.kind === 'directory' ? new Dir(this._ctx, kid.id, name) : new FileH(this, name, kid);
    return kid.obj;
  };
  Dir.prototype._find = function (name) {
    var self = this, k = this._kids[name];
    if (k) return Promise.resolve(k);
    return this._list().then(function () { return self._kids[name] || null; });
  };
  Dir.prototype._open = function (name, kind, o, make) {   // a child of this kind that is there, or (with { create: true }) make() a new one
    var self = this;
    return this._find(name).then(function (k) {
      if (k) { if (k.kind !== kind) throw err('TypeMismatchError'); return self._handle(name, k); }
      if (!(o && o.create)) throw err('NotFoundError');
      return make();
    });
  };
  // what this folder holds under this name now, asked of Drive again: the file remembered may have been removed, or removed and made again (another id), by someone else
  Dir.prototype._refresh = function (name) {
    var self = this;
    if (this._kids[name] && !this._kids[name].id && this._kids[name].made) return Promise.resolve(this._kids[name]);   // made here and not written yet: nothing in Drive to ask about
    delete this._kids[name];
    return this._list().then(function () { return self._kids[name] || null; });
  };
  Dir.prototype._forget = function (name) { delete this._kids[name]; this._gone[name] = Date.now(); };   // it is gone from this folder (removed or moved away)
  Dir.prototype.getDirectoryHandle = function (name, o) {
    var self = this;
    return this._open(name, 'directory', o, function () {
      if (self._making[name]) return self._making[name];   // two callers asking for the same new folder get the one folder
      var p = http(self._ctx, api() + 'files?fields=id', { method: 'POST', headers: JSON_H, body: JSON.stringify({ name: name, mimeType: FOLDER, parents: [self._id] }) }).then(jsonOf).then(function (j) {
        var kid = self._kids[name] = { id: j.id, kind: 'directory', t: Date.now(), obj: null };
        delete self._gone[name];
        delete self._making[name];
        return self._handle(name, kid);
      }, function (e) { delete self._making[name]; throw e; });
      self._making[name] = p; return p;
    });
  };
  Dir.prototype.getFileHandle = function (name, o) {
    var self = this;
    return this._open(name, 'file', o, function () {
      delete self._gone[name];
      var kid = self._kids[name] = { id: null, kind: 'file', t: Date.now(), obj: null, made: true };   // really created on the first write (made: by this page, so not looked for in Drive)
      return self._handle(name, kid);
    });
  };
  Dir.prototype.removeEntry = function (name, o) {   // goes to the Drive trash (recoverable), unless { permanent: true }
    var self = this;
    return this._find(name).then(function (k) {
      if (!k) throw err('NotFoundError');
      var done = function () { self._forget(name); };
      if (!k.id) { done(); return; }
      var p = o && o.permanent ? http(self._ctx, api() + 'files/' + k.id, { method: 'DELETE' }) : http(self._ctx, api() + 'files/' + k.id + '?fields=id', { method: 'PATCH', headers: JSON_H, body: '{"trashed":true}' });
      return p.then(done, function (e) { if (e.name === 'NotFoundError') { done(); return; } throw e; });
    });
  };
  Dir.prototype.moveEntry = function (name, dest, newName) {   // one call instead of copying every file: used to put a deleted story in "Deleted stories"
    var self = this; newName = newName || name;
    return this._find(name).then(function (k) {
      if (!k || !k.id) throw err('NotFoundError');
      return http(self._ctx, api() + 'files/' + k.id + '?addParents=' + encodeURIComponent(dest._id) + '&removeParents=' + encodeURIComponent(self._id) + '&fields=id', { method: 'PATCH', headers: JSON_H, body: JSON.stringify({ name: newName }) }).then(function () {
        self._forget(name); dest._kids[newName] = { id: k.id, kind: k.kind, t: Date.now(), obj: null }; delete dest._gone[newName];
      });
    });
  };
  Dir.prototype.isSameEntry = function (o) { return Promise.resolve(o === this); };
  Dir.prototype._electOne = function (name) {   // Drive can hold two files of one name, made at the same instant by two people: the earliest made is the one (the others are taken away). Answers whether ours is it
    var self = this, mine = this._kids[name] && this._kids[name].id, q = "'" + self._id + "' in parents and trashed=false and name='" + name.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
    return http(self._ctx, api() + 'files?q=' + encodeURIComponent(q) + '&fields=' + encodeURIComponent('files(id,createdTime)') + '&pageSize=50').then(jsonOf).then(function (j) {
      var fs = (j.files || []).slice().sort(function (a, b) { return (Date.parse(a.createdTime) || 0) - (Date.parse(b.createdTime) || 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
      if (fs.length < 2 || fs[0].id === mine) return true;
      self._kids[name] = { id: fs[0].id, kind: 'file', t: Date.now(), obj: null };   // the earliest one is the lock now
      return mine ? http(self._ctx, api() + 'files/' + mine, { method: 'DELETE' }).then(function () { return false; }, function () { return false; }) : false;
    });
  };
  Dir.prototype.entries = function () {
    var self = this, items = null, i = 0;
    var it = { next: function () {
      var go = items ? Promise.resolve() : self._list().then(function (l) { items = l; });
      return go.then(function () {
        if (i >= items.length) return { done: true, value: undefined };
        var e = items[i++];
        return { done: false, value: [e[0], self._handle(e[0], e[1])] };
      });
    } };
    if (typeof Symbol !== 'undefined' && Symbol.asyncIterator) it[Symbol.asyncIterator] = function () { return it; };
    return it;
  };

  /* ---------- a file in Drive ---------- */
  function FileH(dir, name, kid) { this.kind = 'file'; this.name = name; this._dir = dir; this._kid = kid; }
  // this file's id is gone (removed, or removed and made again by someone else): look in the folder again, once. Answers whether it is there now
  FileH.prototype._again = function () {
    var self = this;
    return this._dir._refresh(this.name).then(function (k) {
      if (k && k.kind === 'file' && k.id) { k.obj = self; self._kid = k; return true; }
      self._kid = { id: null, kind: 'file', t: Date.now(), obj: self };   // not there now: not remembered either (someone may make it again), so the next read or write asks Drive
      delete self._dir._kids[self.name];
      return false;
    });
  };
  FileH.prototype.getFile = function (again) {   // the answer is fresh from Google each time: the "changed elsewhere" check depends on it
    var self = this, ctx = this._dir._ctx, kid = this._kid;
    if (!kid.id && (kid.made || again)) return Promise.reject(err('NotFoundError'));
    if (!kid.id) return this._again().then(function (there) { if (!there) throw err('NotFoundError'); return self.getFile(true); });   // found gone earlier: maybe made again since
    return http(ctx, api() + 'files/' + kid.id + '?fields=modifiedTime,size,trashed').then(jsonOf).then(function (m) {
      if (m.trashed) throw err('NotFoundError');
      var body = function () { return http(ctx, api() + 'files/' + kid.id + '?alt=media'); };
      return {
        lastModified: Date.parse(m.modifiedTime) || 0, size: Number(m.size) || 0, text: function () {
          return body().then(function (r) { return r.text(); });
        }, arrayBuffer: function () {
          return body().then(function (r) { return r.arrayBuffer(); });
        }
      };
    }).catch(function (e) {
      if (e.name !== 'NotFoundError' || again) throw e;
      return self._again().then(function (there) { if (!there) throw e; return self.getFile(true); });
    });
  };
  FileH.prototype.createWritable = function () {
    var self = this, buf = null;
    return Promise.resolve({ write: function (d) { buf = d; return Promise.resolve(); }, close: function () { return self._put(buf === null ? '' : buf); } });
  };
  FileH.prototype._put = function (data, again) {
    var self = this, ctx = this._dir._ctx, kid = this._kid, name = this.name, parent = this._dir._id, mime = mimeOf(name), body = new Blob([data], { type: mime });
    if (!kid.id && !kid.made && !again) return this._again().then(function () { return self._put(data, true); });   // found gone earlier: written over the one made again since, if there is one (never a second file of one name)
    // written over the file it was: if that is gone (or only in the trash, where Drive still takes it), it is looked for again, or made new
    if (kid.id) {
      return http(ctx, up() + 'files/' + kid.id + '?uploadType=media&fields=id,trashed', { method: 'PATCH', headers: { 'Content-Type': mime }, body: body }).then(jsonOf).then(function (j) {
        if (j && j.trashed) throw err('NotFoundError');
      }).catch(function (e) {
        if (e.name !== 'NotFoundError' || again) throw e;
        return self._again().then(function () { return self._put(data, true); });
      });
    }
    var b = 'scriptorium' + Math.random().toString(36).slice(2);
    var head = '--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name: name, parents: [parent] }) + '\r\n--' + b + '\r\nContent-Type: ' + mime + '\r\n\r\n';
    return http(ctx, up() + 'files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: new Blob([head, body, '\r\n--' + b + '--']) }).then(jsonOf).then(function (j) {
      kid.id = j.id;
      kid.t = Date.now();
      self._dir._kids[name] = kid;   // (remembered again by this folder)
    });
  };

  /* ---------- signing in ---------- */
  var gisLoading = null;
  // Google's sign-in script, fetched only when the person reaches for Drive (points at, tabs to or presses "Add Google Drive…") or already uses it; fetched once
  function loadGis() {
    if (g.google && g.google.accounts && g.google.accounts.oauth2) return Promise.resolve();
    return gisLoading || (gisLoading = new Promise(function (res, rej) {
      var s = g.document.createElement('script'); s.src = cfg().googleSignInScript; s.async = true;
      s.onload = function () { res(); }; s.onerror = function () { gisLoading = null; rej(err('NetworkError', 'Google sign-in could not be loaded. Are you online?')); };
      g.document.head.appendChild(s);
    }));
  }
  function requestToken(o) {   // must run from a click, or the browser blocks Google's sign-in window
    return loadGis().then(function () {
      return new Promise(function (res, rej) {
        var conf = {   // only real settings: an empty or undefined one can turn into a bad parameter that Google answers with "400 malformed"
          client_id: cfg().googleClientId, scope: SCOPE,
          callback: function (r) {
            if (r.error) return rej(err('DriveError', r.error_description || r.error));
            if (!g.google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return rej(err('NotAllowedError', 'Scriptorium needs permission to keep its own files in your Google Drive. Try again and leave that box ticked.'));
            res({ token: r.access_token, secs: Number(r.expires_in) || 3600 });
          },
          error_callback: function (e) { rej(e && e.type === 'popup_closed' ? err('AbortError', 'closed') : (e && e.type === 'popup_failed_to_open' ? err('PopupBlocked', 'Your browser blocked the Google sign-in window. Allow pop-ups for this page and try again.') : err('DriveError', 'Google sign-in did not finish.'))); }
        };
        if (o.prompt) conf.prompt = o.prompt;
        if (o.hint) conf.hint = o.hint;
        var c = g.google.accounts.oauth2.initTokenClient(conf);
        c.requestAccessToken();
      });
    });
  }
  function signIn(id, hint) {   // signing in again for a folder already added: only the same account will do (another account's sign-in is never kept for it)
    return requestToken({ prompt: '', hint: hint }).then(function (t) {
      var ctx = { token: function () { return t.token; } };
      return http(ctx, api() + 'about?fields=user(emailAddress)').then(jsonOf).then(function (a) {
        var got = String(((a && a.user) || {}).emailAddress || '').toLowerCase();
        if (hint && got && got !== String(hint).toLowerCase()) throw err('WrongAccount', 'That is a different Google account (' + got + '). Sign in with ' + hint + ', the account this folder is in.');
        setToken(id, t.token, t.secs);
        return true;
      });
    });
  }
  function connect() {   // adds an account: sign in, then find (or make) the "Scriptorium" folder in its My Drive
    var tmp = null, ctx = { token: function () { return tmp; } }, out;
    return requestToken({ prompt: 'select_account' }).then(function (t) {
      tmp = t.token; out = t;
      return http(ctx, api() + 'about?fields=user(displayName,emailAddress)').then(jsonOf);
    }).then(function (a) {
      var u = a.user || {};
      var q = "name='" + APP_FOLDER + "' and mimeType='" + FOLDER + "' and 'root' in parents and trashed=false";
      return http(ctx, api() + 'files?q=' + encodeURIComponent(q) + '&fields=files(id)').then(jsonOf).then(function (j) {
        if (j.files && j.files.length) return j.files[0].id;
        return http(ctx, api() + 'files?fields=id', { method: 'POST', headers: JSON_H, body: JSON.stringify({ name: APP_FOLDER, mimeType: FOLDER, parents: ['root'] }) }).then(jsonOf).then(function (f) { return f.id; });
      }).then(function (folderId) { return { rec: { email: u.emailAddress || '', name: u.displayName || '', folderId: folderId }, token: out.token, secs: out.secs }; });
    });
  }
  function label(rec) { return 'Google Drive' + (rec.email ? ' (' + rec.email + ')' : ''); }
  function dir(rec, id) { return new Dir({ token: function () { return getToken(id); } }, rec.folderId, label(rec)); }

  g.WSDrive = X;
  X.configured = configured; X.prepare = loadGis; X.connect = connect; X.signIn = signIn; X.dir = dir; X.label = label;
  X.hasToken = function (id) { return !!getToken(id); }; X.setToken = setToken; X.forget = forget; X.SCOPE = SCOPE;
})(typeof window !== 'undefined' ? window : globalThis);
