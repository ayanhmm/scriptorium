// Runs page checks in Scriptorium in Java, in a headless Chrome, as the Mac app's test mode runs them in its window.
// Used by src/test/checks/page_test.py:  node src/test/checks/browser-run.js <job.json>
// The job: { chrome, origin, token, start, scripts: [path, ...], downloads, platform, size, timeout }
//   origin, token  the Java server (started by page_test.py on a scratch stories folder) and the secret from its link
//   start          the address to open once the browser holds the secret (/story/<folder>, or / for the stories screen)
//   size           the window's [width, height]; [1300, 800] when it is left out
//   platform       the kind of computer the page takes this one for (MacIntel, Win32); this computer's own when it is left out
//   downloads      where what the page downloads (exports, copies) is kept, for the checks on disk
// The stories are real folders behind the server, so the checks read them on disk afterwards; nothing is read back from the browser.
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
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });   // the page has the keyboard, as on screen (a Chrome out of sight on a Mac says it has not, and then :focus never shows)
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: (job.size || [])[0] || 1300, height: (job.size || [])[1] || 800, deviceScaleFactor: 1, mobile: false });
  if (job.platform) await cdp.send('Emulation.setUserAgentOverride', { userAgent: (await cdp.send('Browser.getVersion')).userAgent, platform: job.platform });   // the kind of computer the page takes this one for
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__TL_TEST = true;' });
  const covered = new Map();   // job.trace (make_map.py): where a function ran, in each page script, kept before a page goes
  const take = async () => {
    if (!job.trace) return;
    const r = await cdp.send('Profiler.takePreciseCoverage').catch(() => null);
    for (const s of (r && r.result) || []) {
      const starts = s.functions.filter(f => f.ranges[0].count > 0 && !(f.functionName === '' && f.ranges[0].startOffset === 0)).map(f => f.ranges[0].startOffset);
      if (!starts.length) continue;
      if (!covered.has(s.scriptId)) {
        const src = await cdp.send('Debugger.getScriptSource', { scriptId: s.scriptId }).catch(() => null);
        if (!src) continue;
        covered.set(s.scriptId, { url: s.url, source: src.scriptSource, starts: new Set() });
      }
      for (const n of starts) covered.get(s.scriptId).starts.add(n);
    }
  };
  if (job.trace) {
    await cdp.send('Debugger.enable'); await cdp.send('Debugger.setSkipAllPauses', { skip: true }); await cdp.send('Profiler.enable');
    await cdp.send('Profiler.startPreciseCoverage', { callCount: false, detailed: false });
    setInterval(() => take().catch(() => {}), 300);   // (a page that goes on to another takes its scripts with it)
  }
  const saveTrace = async () => {
    if (!job.trace) return;
    await take();
    fs.writeFileSync(job.trace, JSON.stringify({ scripts: job.trace_scripts || [], covered: [...covered.values()].map(c => ({ url: c.url, source: c.source, starts: [...c.starts] })) }));
  };   // (the page's test hooks exist only then)

  const evaluate = async (expr, args) => {
    const r = await cdp.send('Runtime.evaluate', { expression: args === undefined ? expr : `(${expr})(${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
    return r.result.value;
  };
  const go = async url => { await cdp.send('Page.navigate', { url }); for (let i = 0; i < 100; i++) { try { if (await evaluate('document.readyState') === 'complete') return; } catch (e) {} await wait(50); } };
  const ready = async () => {   // the story page or the stories screen is up (as the Mac app's "page finished loading")
    for (let i = 0; i < 600; i++) {
      try {
        const st = await evaluate(`(() => { if (document.readyState !== 'complete') return ''; if (window.__tlTest && document.getElementById('saveBtn')) return 'story'; if (window.__LIB && document.getElementById('grid')) return 'home'; if (window.__LIB && document.querySelector('main#siteSettings .ss-cat')) return 'settings'; if (window.__LIB && document.querySelector('#guideParts a')) return 'guide'; return ''; })()`);
        if (st) return st;
      } catch (e) {}
      await wait(100);
    }
    return '';
  };

  // 1. the secret: the link the server printed (it sets the cookie)
  await go(job.origin + '/?t=' + job.token);
  // 2. the page, then each script in turn: the next one when the next page is ready (a story opened, or the stories screen shown)
  await go(job.origin + job.start);
  for (let i = 0; i < job.scripts.length; i++) {
    let before = navigations;
    let settled = -1;   // (a page that goes straight on to another one is not the page to check)
    while (settled !== navigations) { settled = navigations; if (!(await ready())) break; await wait(400); }
    if (!(await ready())) { console.log('TIMEOUT: the page did not open (' + (await evaluate('document.body ? document.body.innerText.slice(0, 300) : ""').catch(() => '')) + ')'); return finish(4); }
    before = navigations;
    const src = fs.readFileSync(job.scripts[i], 'utf8'), more = i < job.scripts.length - 1;
    let result, failed = null;
    try { result = await evaluate(`(async () => {\n${src}\n;if (typeof note === 'function') note();   // (a script that ends without handing over its checks: they count all the same)\n})()`); }
    catch (e) { failed = e; }
    const moved = navigations > before;
    if (failed && !/^(Execution context was destroyed|Inspected target navigated or closed|Cannot find context with specified id)/.test(failed.message)) { console.log('TEST SCRIPT FAILED: ' + failed.message.split('\n')[0]); return finish(1); }   // (review 2026-12-09 #12: only the browser's own words for "the page changed under the script"; any other error is a failure)
    if (result !== undefined) console.log('success(' + (typeof result === 'string' ? result : JSON.stringify(result)) + ')');   // (the scripts answer JSON text, printed as the Mac app prints it)
    if (more) { for (let k = 0; k < 300 && navigations === before; k++) await wait(100); await wait(300); }
  }
  await wait(300);
  await saveTrace();
  finish(0);
})().catch(e => { console.log('FATAL: ' + (e && e.stack || e)); finish(3); });
