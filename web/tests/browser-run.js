// Runs page checks in the built website (web/site/) in a headless Chrome, as the Mac app's test mode runs them in its window.
// Used by web/tests/run-tests.py:  node web/tests/browser-run.js <job.json>
// The job: { chrome, origin, start, store, upload: { 'scriptorium-test': dir, 'scriptorium-test2': dir }, scripts: [path, ...], out, downloads, timeout }
//   origin   the local server for web/site/ (only localhost: the web store's private test storage works only there)
//   start    the address to open after the folders are put in place (e.g. /choose-story?story=test/story)
//   store    'browser-test' (one private folder: scriptorium-test) or 'browser-test2' (two)
//   upload   the folders to copy into the browser's private storage (OPFS) first; after the run their contents are written to `out` as { dir: { path: base64 } }
// Prints what the Mac app prints in its test mode: NOTE lines (from note()), alert:/confirm: lines, each script's result, and TEST SCRIPT FAILED / TIMEOUT.
// Needs only Node 22 (its built-in WebSocket) and Google Chrome: nothing to install.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');

const job = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const wait = ms => new Promise(r => setTimeout(r, ms));
let chrome = null, profile = null, done = false;

function finish(code) {
  if (done) return; done = true;
  try { if (chrome) chrome.kill('SIGKILL'); } catch (e) {}
  setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {} process.exit(code); }, 300);
}
setTimeout(() => { console.log('TIMEOUT: the checks took longer than ' + job.timeout + ' s'); finish(4); }, (job.timeout || 120) * 1000);

// the browser: a fresh profile each time, so its private storage starts empty
async function launch() {
  profile = fs.mkdtempSync(path.join(os.tmpdir(), 'scriptorium-chrome-'));
  chrome = spawn(job.chrome, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--disable-sync', '--window-size=1300,800', '--disable-features=Translate', 'about:blank'], { stdio: 'ignore' });
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 200 && !fs.existsSync(portFile); i++) await wait(50);
  let port = '';
  for (let i = 0; i < 100 && !port; i++) { try { port = fs.readFileSync(portFile, 'utf8').split('\n')[0].trim(); } catch (e) {} if (!port) await wait(50); }   // (the file can be there before its line is)
  let pages = [];
  for (let i = 0; i < 100 && !pages.length; i++) {
    try { pages = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).filter(t => t.type === 'page'); } catch (e) {}
    if (!pages.length && i === 20) { try { await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }); } catch (e) {} }   // no page yet after 2 s: open one
    if (!pages.length) await wait(100);
  }
  if (!pages.length) throw new Error('Chrome started without a page to drive');
  return pages[0].webSocketDebuggerUrl;
}

// the DevTools connection: send(method, params) answers the result; on(event, f)
function connect(url) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(url), waiting = new Map(), handlers = {};
    let id = 0;
    ws.onopen = () => res({
      send: (method, params) => new Promise((ok, bad) => { const n = ++id; waiting.set(n, { ok, bad }); ws.send(JSON.stringify({ id: n, method, params: params || {} })); }),
      on: (ev, f) => { (handlers[ev] = handlers[ev] || []).push(f); }
    });
    ws.onerror = e => rej(e);
    ws.onmessage = m => {
      const msg = JSON.parse(m.data);
      if (msg.id && waiting.has(msg.id)) { const w = waiting.get(msg.id); waiting.delete(msg.id); msg.error ? w.bad(new Error(msg.error.message)) : w.ok(msg.result); }
      else if (msg.method) (handlers[msg.method] || []).forEach(f => f(msg.params));
    };
  });
}

function filesOf(dir) {   // { relative path: base64 } of a folder on disk, and its folders (so empty ones come along)
  const files = {}, dirs = [];
  (function walk(d, rel) {
    if (!fs.existsSync(d)) return;
    for (const n of fs.readdirSync(d)) {
      const full = path.join(d, n), r = rel ? rel + '/' + n : n, st = fs.lstatSync(full);
      if (st.isDirectory()) { dirs.push(r); walk(full, r); } else if (st.isFile()) files[r] = fs.readFileSync(full).toString('base64');
    }
  })(dir, '');
  return { files, dirs };
}

// runs in the page: put folders into the private storage, or read them back
const PUT = `async (load) => {
  const root = await navigator.storage.getDirectory();
  for (const [top, f] of Object.entries(load)) {
    const base = await root.getDirectoryHandle(top, { create: true });
    const dirOf = async rel => { let d = base; for (const p of rel.split('/').filter(Boolean)) d = await d.getDirectoryHandle(p, { create: true }); return d; };
    for (const d of f.dirs) await dirOf(d);
    for (const [rel, b64] of Object.entries(f.files)) {
      const i = rel.lastIndexOf('/'), d = await dirOf(i < 0 ? '' : rel.slice(0, i)), h = await d.getFileHandle(rel.slice(i + 1), { create: true }), w = await h.createWritable();
      await w.write(Uint8Array.from(atob(b64), c => c.charCodeAt(0))); await w.close();
    }
  }
  return true;
}`;
const GET = `async (tops) => {
  const root = await navigator.storage.getDirectory(), out = {};
  const b64 = buf => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
  for (const top of tops) {
    const files = {}, dirs = [];
    let base; try { base = await root.getDirectoryHandle(top); } catch (e) { out[top] = { files, dirs }; continue; }
    const walk = async (d, rel) => { for await (const [n, h] of d.entries()) { const r = rel ? rel + '/' + n : n; if (h.kind === 'directory') { dirs.push(r); await walk(h, r); } else files[r] = b64(await (await h.getFile()).arrayBuffer()); } };
    await walk(base, '');
    out[top] = { files, dirs };
  }
  return JSON.stringify(out);
}`;

(async () => {
  const cdp = await connect(await launch());
  let navigations = 0;
  await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
  cdp.on('Page.frameNavigated', p => { if (!p.frame.parentId) navigations++; });
  cdp.on('Runtime.consoleAPICalled', p => {
    const t = (p.args || []).map(a => a.value !== undefined ? String(a.value) : (a.description || '')).join(' ');
    if (t.startsWith('NOTE ')) console.log(t);
  });
  cdp.on('Runtime.exceptionThrown', p => { if (process.env.SCRIPTORIUM_TEST_DEBUG) console.log('page error: ' + JSON.stringify(p.exceptionDetails.exception && p.exceptionDetails.exception.description || p.exceptionDetails.text).slice(0, 400)); });
  cdp.on('Page.javascriptDialogOpening', p => {   // as the Mac app's test mode: alerts are printed, confirm says yes, prompt keeps its default (the writer's name is Tester)
    console.log(p.type + ': ' + p.message);
    cdp.send('Page.handleJavaScriptDialog', { accept: true, promptText: /^Your name/.test(p.message) ? 'Tester' : (p.defaultPrompt || '') }).catch(() => {});   // (the writer's name: 'Tester', as in the Mac app's test mode)
  });
  if (job.downloads) await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: job.downloads });   // exports download as files: kept, for the checks on disk
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1300, height: 800, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { sessionStorage.setItem('scriptorium:store', ${JSON.stringify(job.store)}); } catch (e) {} window.__TL_TEST = true;` });

  const evaluate = async (expr, args) => {
    const r = await cdp.send('Runtime.evaluate', { expression: args === undefined ? expr : `(${expr})(${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
    return r.result.value;
  };
  const go = async url => { await cdp.send('Page.navigate', { url }); for (let i = 0; i < 100; i++) { try { if (await evaluate('document.readyState') === 'complete') return; } catch (e) {} await wait(50); } };
  const ready = async () => {   // the story page or the stories screen is up (as the Mac app's "page finished loading")
    for (let i = 0; i < 600; i++) {
      try {
        const st = await evaluate(`(() => { if (document.readyState !== 'complete') return ''; if (window.__tlTest && document.getElementById('saveBtn')) return 'story'; if (window.__LIB && document.getElementById('backHome')) return 'home'; return ''; })()`);
        if (st) return st;
      } catch (e) {}
      await wait(100);
    }
    return '';
  };

  // 1. the folders, into the browser's private storage (on the same address, so the page finds them)
  await go(job.origin + '/404.html');
  const load = {};
  for (const [top, dir] of Object.entries(job.upload || {})) load[top] = filesOf(dir);
  await evaluate(PUT, load);
  // 2. the page, then each script in turn: the next one when the next page is ready (a story opened, or the stories screen shown)
  await go(job.origin + job.start);
  for (let i = 0; i < job.scripts.length; i++) {
    const before = navigations;
    if (!(await ready())) { console.log('TIMEOUT: the page did not open (' + (await evaluate('document.body ? document.body.innerText.slice(0, 300) : ""').catch(() => '')) + ')'); return finish(4); }
    await wait(400);
    const src = fs.readFileSync(job.scripts[i], 'utf8'), more = i < job.scripts.length - 1;
    let result, failed = null;
    try { result = await evaluate(`(async () => {\n${src}\n})()`); }
    catch (e) { failed = e; }
    const moved = navigations > before;
    if (failed && !moved && !/^(Execution context was destroyed|Inspected target navigated or closed|Cannot find context with specified id)/.test(failed.message)) { console.log('TEST SCRIPT FAILED: ' + failed.message.split('\n')[0]); return finish(1); }   // (review 2026-12-09 #12: only the browser's own words mean the page changed under the script; any other error is reported, whatever its words)
    if (result !== undefined) console.log('success(' + (typeof result === 'string' ? result : JSON.stringify(result)) + ')');   // (the scripts answer JSON text, printed as the Mac app prints it)
    if (more) { for (let k = 0; k < 300 && navigations === before; k++) await wait(100); await wait(300); }
  }
  await wait(300);
  // 3. the folders as the page left them
  const tops = Object.keys(job.upload || {});
  try { await go(job.origin + '/404.html'); fs.writeFileSync(job.out, await evaluate(GET, tops)); } catch (e) { console.log('TEST SCRIPT FAILED: the folders could not be read back (' + e.message + ')'); return finish(1); }
  finish(0);
})().catch(e => { console.log('FATAL: ' + (e && e.stack || e)); finish(3); });
