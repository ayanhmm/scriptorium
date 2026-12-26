// A headless Chrome with a mouse one can see: opens pages, clicks, types, takes pictures (WebP) and records clips (MP4). Used by shots.js and clips.js.
// Needs Node 22, Google Chrome, cwebp and ffmpeg.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { spawn, execFileSync } = require('child_process');
const wait = ms => new Promise(r => setTimeout(r, ms));

async function camera(job, size) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'scriptorium-camera-'));
  const chrome = spawn(job.chrome, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  const file = path.join(profile, 'DevToolsActivePort');
  let port = ''; for (let i = 0; i < 200 && !port; i++) { try { port = fs.readFileSync(file, 'utf8').split('\n')[0].trim(); } catch (e) {} if (!port) await wait(50); }
  let page = null; for (let i = 0; i < 100 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'); } catch (e) {} if (!page) await wait(100); }
  const ws = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map(), on = {}; let id = 0;
  await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
  ws.onmessage = m => { const x = JSON.parse(m.data); if (x.id) { const w = waiting.get(x.id); waiting.delete(x.id); x.error ? w[1](new Error(x.error.message)) : w[0](x.result); } else if (on[x.method]) on[x.method](x.params); };
  const send = (method, params) => new Promise((ok, bad) => { const n = ++id; waiting.set(n, [ok, bad]); ws.send(JSON.stringify({ id: n, method, params: params || {} })); });
  await send('Page.enable'); await send('Runtime.enable');
  on['Page.javascriptDialogOpening'] = p => { send('Page.handleJavaScriptDialog', { accept: true, promptText: C.answer || p.defaultPrompt || '' }).catch(() => {}); };
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__TL_TEST = true;' });
  const C = { answer: '', x: 550, y: 400 };
  C.look = mode => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: mode }] });
  C.frame = (w, h, scale) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false });
  C.run = async src => {   // in the page; q, qa, wait, T and the like are there
    const r = await send('Runtime.evaluate', { expression: `(async () => { const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s)), wait = ms => new Promise(r => setTimeout(r, ms)), T = window.__tlTest, btn = (root, t) => Array.from(root.querySelectorAll('button')).find(b => b.textContent.trim() === t || (b.title || '').indexOf(t) === 0);\n${src}\n})()`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text).split('\n')[0] + '   in: ' + src.slice(0, 160));
    return r.result.value;
  };
  C.until = async (src, ms) => { for (let i = 0; i < (ms || 8000) / 100; i++) { try { if (await C.run('return !!(' + src + ')')) return; } catch (e) {} await wait(100); } throw new Error('never came: ' + src); };
  C.open = async (at, ready) => { await send('Page.navigate', { url: job.origin + '/privacy' }); await wait(250); await C.run('localStorage.clear(); sessionStorage.clear();');   // each page as at the first visit
    await send('Page.navigate', { url: job.origin + at }); await wait(300); await C.until('document.readyState === "complete" && (' + (ready || 'window.__tlTest') + ')', 15000); await wait(700); };
  // the mouse, drawn on the page (a popover, so that it stands over windows too)
  C.pointer = () => C.run(`let p = q('#camPointer'); if (!p) { p = document.createElement('div'); p.id = 'camPointer'; p.setAttribute('popover', 'manual'); p.style.cssText = 'position:fixed;inset:auto;margin:0;padding:0;border:0;background:none;overflow:visible;width:26px;height:26px;pointer-events:none;color:inherit';
    p.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" style="filter:drop-shadow(0 1px 3px rgba(0,0,0,.55))"><path d="M4 2l15 11-6.6 1.1L9 20.5z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg><i style="position:absolute;left:-13px;top:-13px;width:34px;height:34px;border-radius:50%;background:#6ea0ff;opacity:0;transition:opacity .18s"></i>'; document.documentElement.appendChild(p); }
    if (p.matches(':popover-open')) p.hidePopover(); p.showPopover(); p.style.left = '${C.x}px'; p.style.top = '${C.y}px';`);
  const show = (x, y) => send('Runtime.evaluate', { expression: `(() => { const p = document.querySelector('#camPointer'); if (p) { p.style.left = '${x}px'; p.style.top = '${y}px'; } })()` });
  const mouse = (type, more) => send('Input.dispatchMouseEvent', Object.assign({ type, x: C.x, y: C.y, button: 'none' }, more));
  C.where = async (target, dx, dy) => {   // a selector, or a line of page code that answers an element
    const r = await C.run(`const e = ${/^[.#\[]/.test(target) ? 'q(' + JSON.stringify(target) + ')' : '(' + target + ')'}; if (!e) return null; e.scrollIntoView && e.closest('dialog, #colPop, #dBody') && e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2];`);
    if (!r) throw new Error('not on the page: ' + target); return [r[0] + (dx || 0), r[1] + (dy || 0)];
  };
  C.move = async (to, ms, held) => {
    const [x, y] = Array.isArray(to) ? to : await C.where(to), x0 = C.x, y0 = C.y, t0 = Date.now(), T = ms === undefined ? 550 : ms;
    for (;;) { const k = Math.min(1, (Date.now() - t0) / Math.max(T, 1)), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; C.x = x0 + (x - x0) * e; C.y = y0 + (y - y0) * e; await Promise.all([show(C.x, C.y), mouse('mouseMoved', held ? { button: 'left', buttons: 1 } : {})]); if (k >= 1) break; await wait(16); }
  };
  const press = on => send('Runtime.evaluate', { expression: `(() => { const i = document.querySelector('#camPointer i'); if (i) i.style.opacity = '${on ? .55 : 0}'; })()` });
  C.click = async (to, ms) => { if (to) await C.move(to, ms); await wait(90); press(true); await mouse('mousePressed', { button: 'left', buttons: 1, clickCount: 1 }); await wait(70); await mouse('mouseReleased', { button: 'left', clickCount: 1 }); await wait(90); press(false); await C.pointer().catch(() => {}); };
  C.drag = async (from, to, ms) => { await C.move(from); await wait(150); press(true); await mouse('mousePressed', { button: 'left', buttons: 1, clickCount: 1 }); await wait(150); await C.move(to, ms || 900, true); await wait(200); await mouse('mouseReleased', { button: 'left', clickCount: 1 }); press(false); await wait(150); };
  C.type = async (text, each) => { for (const ch of text) { await send('Input.insertText', { text: ch }); await wait(each || 75); } };
  C.key = async (key, code, modifiers) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key, code: code || key, modifiers: modifiers || 0, windowsVirtualKeyCode: { Enter: 13, Escape: 27, ArrowDown: 40, k: 75 }[key] || 0 }); };
  C.wait = wait;
  C.shot = async (file, quality) => {
    const r = await send('Page.captureScreenshot', { format: 'png' }), png = path.join(profile, 'shot.png');
    fs.writeFileSync(png, Buffer.from(r.data, 'base64')); execFileSync('cwebp', ['-quiet', '-q', String(quality || 84), '-m', '6', '-sharp_yuv', png, '-o', file]);
    console.log('picture', path.basename(file), Math.round(fs.statSync(file).size / 1024) + ' KB');
  };
  C.film = async (dir, name, act) => {   // records what act() does: name.mp4 and name-poster.webp
    const frames = [], tmp = fs.mkdtempSync(path.join(profile, 'film-'));
    on['Page.screencastFrame'] = p => { const f = path.join(tmp, frames.length + '.jpg'); fs.writeFileSync(f, Buffer.from(p.data, 'base64')); frames.push([f, p.metadata.timestamp]); send('Page.screencastFrameAck', { sessionId: p.sessionId }).catch(() => {}); };
    await C.pointer(); await send('Page.startScreencast', { format: 'jpeg', quality: 95, maxWidth: 2200, maxHeight: 1380, everyNthFrame: 1 });
    await wait(500); const end = await act() || 1200; await wait(end); const stop = Date.now() / 1000; await send('Page.stopScreencast'); await wait(200);
    const list = frames.map((f, i) => `file '${f[0]}'\nduration ${Math.max(.001, (i + 1 < frames.length ? frames[i + 1][1] : Math.max(stop, f[1] + .05)) - f[1]).toFixed(4)}`).join('\n') + `\nfile '${frames[frames.length - 1][0]}'\n`;
    fs.writeFileSync(path.join(tmp, 'list.txt'), list); const out = path.join(dir, name + '.mp4');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), '-vf', 'fps=30,scale=1650:1034:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryslow', '-tune', 'animation', '-crf', '28', '-movflags', '+faststart', '-an', out]);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-sseof', '-0.2', '-i', out, '-frames:v', '1', path.join(tmp, 'p.png')]);
    execFileSync('cwebp', ['-quiet', '-q', '80', '-m', '6', path.join(tmp, 'p.png'), '-o', path.join(dir, name + '-poster.webp')]);
    console.log('clip', name, frames.length + ' frames', Math.round(fs.statSync(out).size / 1024) + ' KB');
  };
  C.close = async () => { chrome.kill('SIGKILL'); await wait(300); fs.rmSync(profile, { recursive: true, force: true }); };
  await C.frame(size[0], size[1], size[2]); await C.look('dark');
  await send('Page.navigate', { url: job.origin + '/?t=' + job.token }); await wait(1200);
  return C;
}
// The map's landmarks come from the symbol pack, so they are put on as a person does, once: Shape, the landmark, a click on the map.
async function landmarks(C) {
  const spots = [['Mountains', 1000, 230], ['Mountain', 1090, 170], ['Mountains', 1290, 260], ['Forest', 380, 330], ['Forest', 500, 300], ['Forest', 330, 660], ['Forest', 700, 760], ['Town', 230, 455], ['Temple', 760, 215],
    ['Castle', 1335, 355], ['Bridge', 905, 470], ['Lighthouse', 1425, 620], ['Ship', 90, 760], ['Compass', 130, 130]];
  if (await C.run(`return T.data().maps[0].shapes.some(s => s.k === 'sym')`)) return;
  for (const [name, x, y] of spots) {
    await C.run(`q('#mapView [data-set="Shape"]').click(); for (let i = 0; i < 50 && !q('#colPop .msym'); i++) await wait(50); const b = q('#colPop .msym[aria-label="Stamp ${name}"]'); if (!b) throw new Error('no symbol ${name}'); b.click(); await wait(60);
      const v = q('#mapView .msvg'), p = v.createSVGPoint(); p.x = ${x}; p.y = ${y}; const c = p.matrixTransform(v.getScreenCTM()), o = { bubbles: true, cancelable: true, button: 0, pointerId: 1, isPrimary: true, clientX: c.x, clientY: c.y }; v.dispatchEvent(new PointerEvent('pointerdown', o)); v.dispatchEvent(new PointerEvent('pointerup', o)); await wait(60);`);
  }
  await C.run(`q('#mapView [data-tool="select"]').click(); T.flush(); T.save(); await wait(2500);`);
}
module.exports = { camera, landmarks, wait };
