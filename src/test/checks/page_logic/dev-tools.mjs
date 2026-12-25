// Developer tools (static/page/js/shell/dev-tools.js) run under plain Node: offered only where the built-in flag allows it, every switch off at first,
// a tool that is off adds no listener, Copy page state keeps no secret and no request body, and Show errors on screen uses the error box.
import { page, report } from './fake-dom.mjs';

const ck = {};
const FILES = ['static/page/js/shell/error-box.js', 'static/page/js/shell/dev-tools.js'];
const shell = (builtin, choices = {}) => {
  const store = Object.assign({}, choices), calls = [];
  const p = page(FILES, {
    ON_MAC: false, SERVER: builtin === null ? null : { story: 'tale', builtin },
    siteChoice: (k, v) => { if (v === undefined) return store[k] || ''; store[k] = v; return v; },
    SETTINGS_GROUPS: [['appearance', 'a', 'Appearance'], ['shortcuts', 'k', 'Shortcuts'], ['flags', 'f', 'Feature flags']], SITE_SETTINGS: [],
    URLSearchParams, CSS: { escape: (s) => s },
    fetch: (url, opts) => { calls.push([url, opts]); return Promise.resolve({ status: 200, ok: true }); },
  });
  p.ctx.window.fetch = p.ctx.fetch; p.store = store; p.calls = calls;
  return p;
};
const listening = (p) => Object.entries(p.ctx.window.on).filter(([, l]) => l.length).map(([t]) => t).sort();
const set = (p, id, v) => p.get('SITE_SETTINGS').find((s) => s.id === id).set(v);

// not allowed: nothing, whatever was chosen before
const no = shell([], { 'dev-naming': 'on', 'dev-pagestate': 'on', 'dev-errors': 'on' });
ck['where the flag does not allow it, the category is not offered'] = no.get('SITE_SETTINGS').filter((s) => s.group === 'devtools').every((s) => !s.when());
ck['and no tool listens, even one chosen before'] = listening(no).length === 0 && no.ctx.window.fetch === no.ctx.fetch;
const copy = shell(null, { 'dev-naming': 'on' });
ck['a read-only copy (no server) has no developer tools'] = !copy.get('devAllowed')() && listening(copy).length === 0;
// allowed
const p = shell(['developer-tools']);
const rows = p.get('SITE_SETTINGS').filter((s) => s.group === 'devtools');
ck['Site Settings has a Developer tools category, before Feature flags'] = p.get('SETTINGS_GROUPS').map((g) => g[0]).join() === 'appearance,shortcuts,devtools,flags';
ck['three switches: names, page state, errors on screen'] = ['dev-naming', 'dev-pagestate', 'dev-errors'].every((id) => rows.some((s) => s.id === id && s.when() && s.options.length === 2 && s.tip));
ck['the first says Alt+Shift+click away from a Mac'] = /Alt\+Shift\+click/.test(rows[0].title);
ck['each is off at first'] = rows.filter((s) => s.options).every((s) => s.get() === '');
ck['while all are off, no listener and no watched request'] = listening(p).length === 0 && p.ctx.window.fetch === p.ctx.fetch && p.get('devMenuItems')().length === 0;
// naming
set(p, 'dev-naming', 'on');
ck['names on: Alt+Shift+click is taken first, in the capture phase'] = ['auxclick', 'click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup'].every((t) => (p.ctx.window.on[t] || []).length === 1);
const f = p.get('devShiftClick'); const ev = (o) => Object.assign({ button: 0, type: 'mousedown', target: p.doc.body, preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; } }, o);
const plainShift = ev({ shiftKey: true }), plainAlt = ev({ altKey: true }), both = ev({ shiftKey: true, altKey: true }), withCmd = ev({ shiftKey: true, altKey: true, metaKey: true });
[plainShift, plainAlt, both, withCmd].forEach(f);
ck['a plain Shift-click or Alt-click (the chart’s) is left alone'] = !plainShift.stopped && !plainAlt.stopped && !withCmd.stopped;
ck['Alt+Shift+click is stopped before the page sees it'] = both.stopped && both.prevented;
set(p, 'dev-naming', '');
ck['names off: the listeners are gone'] = listening(p).length === 0;
// page state
set(p, 'dev-pagestate', 'on');
ck['page state on: Copy page state is in the Settings menu'] = p.get('devMenuItems')().some((i) => i && i[1] === 'Copy page state');
await p.ctx.window.fetch('/api/stories/tale/save?t=SECRET-TOKEN', { method: 'POST', body: 'Words of the story' });
await p.ctx.window.fetch('/api/stories/tale/files/a.json');
p.ctx.location.search = '?view=scenes&t=SECRET-TOKEN&popup=search';
p.get('showError')('The story could not be saved.', { method: 'POST', path: '/api/stories/tale/save?t=SECRET-TOKEN', status: 500 });
const state = p.get('devPageStateText')();
ck['the page state has the address, the requests and the last errors'] = /Address: \/story\/tale\/chart \(view=scenes, popup=search\)/.test(state) && /POST \/api\/stories\/tale\/save  200/.test(state) && /GET \/api\/stories\/tale\/files\/a.json  200/.test(state) && /The story could not be saved\..*POST \/api\/stories\/tale\/save 500/.test(state);
ck['but never the secret or a request body'] = state.indexOf('SECRET') < 0 && state.indexOf('Words of the story') < 0;
for (let i = 0; i < 12; i++) await p.ctx.window.fetch('/api/x' + i);
ck['only the last 10 requests are kept'] = (p.get('devPageStateText')().match(/\/api\/x/g) || []).length === 10;
set(p, 'dev-pagestate', '');
ck['page state off: requests are no longer watched and nothing is kept'] = p.ctx.window.fetch === p.ctx.fetch && p.get('DEVT').calls.length === 0 && p.get('devMenuItems')().length === 0;
// errors on screen
set(p, 'dev-errors', 'on');
ck['errors on: page errors and failed promises are listened to'] = listening(p).join() === 'error,unhandledrejection';
p.ctx.window.on.error[0]({ message: 'x is not defined', error: { stack: 'ReferenceError: x is not defined\n at http://scriptorium.localhost/story/tale?t=SECRET:1:2' } });
const box = p.doc.getElementById('errbox');
ck['a page error shows in the error box'] = box && !box.hidden && /Page error: x is not defined/.test(box.textContent);
ck['its Copy full error says where, without the secret'] = /Where: ReferenceError/.test(p.get('errorText')(p.get('ERRBOX').list[0])) && p.get('errorText')(p.get('ERRBOX').list[0]).indexOf('SECRET') < 0;
p.ctx.window.on.unhandledrejection[0]({ reason: new Error('nobody caught this') });
ck['a failed promise too'] = /A promise failed: nobody caught this/.test(box.textContent);
set(p, 'dev-errors', '');
ck['errors off: nothing listened to'] = listening(p).length === 0;
report(ck);
