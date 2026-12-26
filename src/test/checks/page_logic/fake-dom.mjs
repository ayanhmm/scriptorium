// A small stand-in for a browser page, enough for the shell's scripts to run under plain Node: elements with children, attributes,
// listeners and text; a document with getElementById and a few selectors; timers that a check moves on by hand. No library.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

// (fileURLToPath, not the URL's pathname: a folder with a space, or a Windows drive letter, stays a real path)
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

class El {
  constructor(tag, doc) { this.tagName = String(tag).toUpperCase(); this.doc = doc; this.children = []; this.attrs = {}; this.on = {}; this.style = {}; this._text = ''; this.parentNode = null; this.hidden = false; this.className = ''; this.dataset = {}; }
  get classList() { const el = this, list = () => el.className.split(' ').filter(Boolean); return { contains: (c) => list().includes(c), add: (c) => { if (!list().includes(c)) el.className = list().concat(c).join(' '); }, remove: (c) => { el.className = list().filter((x) => x !== c).join(' '); } }; }
  get id() { return this.attrs.id || ''; } set id(v) { this.attrs.id = v; }
  get firstChild() { return this.children[0] || null; } get lastChild() { return this.children[this.children.length - 1] || null; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); } set textContent(v) { this._text = String(v); this.children = []; }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; } hasAttribute(k) { return k in this.attrs; } removeAttribute(k) { delete this.attrs[k]; }
  appendChild(c) { if (c.parentNode) c.remove(); c.parentNode = this; this.children.push(c); return c; }
  append(...cs) { cs.forEach((c) => this.appendChild(c)); }
  replaceChildren(...cs) { this.children.forEach((c) => { c.parentNode = null; }); this.children = []; cs.forEach((c) => this.appendChild(c)); }
  remove() { if (this.parentNode) { this.parentNode.children = this.parentNode.children.filter((c) => c !== this); this.parentNode = null; } }
  addEventListener(t, f) { (this.on[t] = this.on[t] || []).push(f); } removeEventListener(t, f) { this.on[t] = (this.on[t] || []).filter((x) => x !== f); }
  fire(t, ev) { ev = Object.assign({ type: t, target: this, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, stopImmediatePropagation() { this.stopped = true; } }, ev || {}); (this.on[t] || []).slice().forEach((f) => f.call(this, ev)); return ev; }
  click() { return this.fire('click'); }
  contains(x) { for (; x; x = x.parentNode) if (x === this) return true; return false; }
  matches() { return false; } focus() { this.doc.activeElement = this; } select() {}
  closest(sel) { for (let x = this; x; x = x.parentNode) if (x.is && x.is(sel)) return x; return null; }
  is(sel) { return sel.split(',').some((s) => { s = s.trim(); return s[0] === '#' ? this.id === s.slice(1) : s[0] === '.' ? this.className.split(' ').includes(s.slice(1)) : this.tagName === s.toUpperCase(); }); }
  all() { return this.children.flatMap((c) => [c, ...c.all()]); }
  querySelectorAll(sel) { return this.all().filter((e) => e.is(sel)); } querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  getBoundingClientRect() { return { top: 0, bottom: 52, left: 0, right: 800, width: 800, height: 52 }; }
}

export function page(files, extra = {}) {
  const doc = { activeElement: null };
  const body = new El('body', doc), html = new El('html', doc);
  Object.assign(doc, { body, documentElement: html, createElement: (t) => new El(t, doc), getElementById: (id) => body.all().find((e) => e.id === id) || null,
    querySelector: (s) => body.querySelector(s), getElementsByTagName: (t) => body.all().filter((e) => e.tagName === t.toUpperCase()), querySelectorAll: (s) => body.querySelectorAll(s), execCommand: () => false, on: {},
    addEventListener(t, f, c) { (this.on[t] = this.on[t] || []).push(f); }, removeEventListener(t, f) { this.on[t] = (this.on[t] || []).filter((x) => x !== f); } });
  doc.activeElement = body;
  let now = 1_700_000_000_000, seq = 0; const timers = new Map();
  const clock = { tick(ms) {   // moves the time on, running every timer that falls due on the way, in order
    const end = now + ms;
    for (;;) {
      const due = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      const [id, t] = due; now = Math.max(now, t.at);
      if (t.every) t.at += t.every; else timers.delete(id);
      t.f();
    }
    now = end;
  } };
  const win = { on: {}, addEventListener(t, f) { (this.on[t] = this.on[t] || []).push(f); }, removeEventListener(t, f) { this.on[t] = (this.on[t] || []).filter((x) => x !== f); } };
  const ctx = Object.assign({
    document: doc, window: win, location: { pathname: '/story/tale/chart', search: '?k=SECRET-TOKEN', href: 'http://localhost/story/tale/chart?k=SECRET-TOKEN' },
    navigator: { platform: 'Linux', clipboard: { writeText: (t) => { ctx.copied = t; return Promise.resolve(); } } },
    localStorage: { m: {}, getItem(k) { return k in this.m ? this.m[k] : null; }, setItem(k, v) { this.m[k] = String(v); } },
    setTimeout: (f, ms) => { timers.set(++seq, { f, at: now + (ms || 0) }); return seq; }, clearTimeout: (id) => timers.delete(id),
    setInterval: (f, ms) => { timers.set(++seq, { f, at: now + ms, every: ms }); return seq; }, clearInterval: (id) => timers.delete(id),
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } },
    console, JSON, Math, Promise, String, Number, Array, Object, Error, RegExp, URLSearchParams, innerWidth: 390, innerHeight: 800,
  }, extra);
  ctx.globalThis = ctx; win.document = doc;
  vm.createContext(ctx);
  const src = files.map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  vm.runInContext(src + '\n;globalThis.__get = function (n) { return eval(n); };', ctx);
  return { ctx, doc, clock, timers, get: (n) => ctx.__get(n), El };
}

export function report(checks) {   // one line of JSON for the runner (page_logic_checks.py); exits 1 if any check failed
  console.log(JSON.stringify(checks));
  process.exit(Object.values(checks).every(Boolean) ? 0 : 1);
}
