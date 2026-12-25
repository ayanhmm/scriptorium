// The error box (static/page/js/shell/error-box.js) run under plain Node: counts, Copy full error, the timer and its pause,
// "Scriptorium isn't answering" until the server answers, and nothing secret or from the story in what is copied.
import { page, report } from './fake-dom.mjs';

const ck = {};
let fetchOk = false, fetched = 0;
const p = page(['static/page/js/shell/error-box.js'], { fetch: () => { fetched++; return fetchOk ? Promise.resolve({ ok: true }) : Promise.reject(new Error('down')); } });
const g = p.get, box = () => p.doc.getElementById('errbox'), items = () => box().querySelectorAll('.eb-item');
const flush = () => new Promise((r) => setImmediate(r));

g('showError')('The story could not be saved: the disk is full.', { method: 'POST', path: '/api/stories/tale/save?k=SECRET-TOKEN', status: 500, answer: JSON.stringify({ error: 'the disk is full', text: 'Once upon a time the owner wrote this.' }) });
ck['a failure shows the red box, for screen readers too'] = !!box() && !box().hidden && box().getAttribute('role') === 'alert' && box().getAttribute('aria-live') === 'assertive';
ck['it sits under the top bar'] = (() => { const bar = p.doc.createElement('header'); bar.id = 'bar'; p.doc.body.appendChild(bar); g('showError')('Another failure.'); return box().style.top === '60px'; })();
g('showError')('The story could not be saved: the disk is full.', {});
ck['the same error again is shown once, with a count'] = items().filter((i) => i.getAttribute('data-err').indexOf('disk is full') >= 0).length === 1 && /×2/.test(box().textContent);
ck['the newest is on top'] = items()[0].getAttribute('data-err').indexOf('disk is full') >= 0;
const full = g('errorText')({ msg: 'Not saved', n: 1, at: Date.UTC(2026, 11, 25, 8, 0), detail: { method: 'POST', path: '/api/stories/tale/save?k=SECRET-TOKEN#x', status: 500, answer: JSON.stringify({ error: 'the disk is full', text: 'Once upon a time the owner wrote this.' }) } });
ck['Copy full error has what failed, the request, the status, the answer, the time and the page'] = ['Scriptorium error: Not saved', 'Request: POST /api/stories/tale/save', 'Status: 500', 'Answer: the disk is full', 'Time: 2026-12-25T08:00:00.000Z', 'Page: /story/tale/chart'].every((l) => full.indexOf(l) >= 0);
ck['never the secret in an address'] = full.indexOf('SECRET') < 0 && full.indexOf('?') < 0;
ck['never the story text in an answer'] = full.indexOf('Once upon a time') < 0;
ck['an answer that is a page is not copied'] = g('errorAnswer')('<html><body>Once upon a time</body></html>').indexOf('Once') < 0;
const copy = items()[0].querySelector('.eb-copy'); copy.click(); await flush();
ck['the Copy full error button copies it and says so'] = /Scriptorium error: The story could not be saved/.test(p.ctx.copied) && /×2|2 times/.test(p.ctx.copied) && copy.textContent === 'Copied' && copy.title.length > 0;
ck['each error has × to close it, with a name'] = items().every((i) => { const x = i.querySelector('.eb-x'); return x && x.getAttribute('aria-label') === 'Close' && x.title === 'Close'; });
items()[1].querySelector('.eb-x').click();
ck['× closes that one'] = items().length === 1;
p.clock.tick(7900); ck['it stays about 8 seconds'] = !box().hidden;
p.clock.tick(200); ck['then goes by itself'] = box().hidden;
g('showError')('One more.'); box().fire('mouseenter'); p.clock.tick(20000);
ck['it waits while the pointer is on it'] = !box().hidden;
box().fire('mouseleave'); p.clock.tick(3100); ck['and goes a moment after the pointer leaves'] = box().hidden;
g('showError')('Keyboard.'); box().fire('focusin'); p.clock.tick(20000); ck['it waits while the keyboard is in it'] = !box().hidden;
box().fire('focusout', { relatedTarget: null }); p.clock.tick(3100); ck['and goes after the keyboard leaves'] = box().hidden;
for (let i = 0; i < 5; i++) g('showError')('Failure ' + i);
ck['at most three are shown at once'] = items().length === 3;
ck['the last ten are kept for Copy page state'] = g('ERRBOX').seen.length >= 5 && g('ERRBOX').seen[0].msg === 'Failure 4';
p.clock.tick(9000);
// not answering
p.ctx.dirty = false;
g('serverAnswered')(false);
const down = () => box().querySelector('.eb-down');
ck['"Scriptorium isn’t answering" shows'] = !box().hidden && !!down() && /isn’t answering/.test(down().textContent);
ck['without unsaved edits it says nothing about them'] = !/edits are still/.test(down().textContent);
ck['it has no × and does not go by itself'] = !down().querySelector('.eb-x') && (p.clock.tick(60000), !box().hidden);
await flush();
ck['meanwhile it asks the server again'] = fetched > 5;
fetched = 0; g('showError')('Another failure meanwhile.'); p.clock.tick(9000); await flush();
ck['other errors come and go beside it'] = !box().hidden && items().length === 1 && !!down();
fetchOk = true; p.clock.tick(4100); await flush(); await flush();
ck['once the server answers, it goes'] = box().hidden && !g('ERRBOX').down;
p.clock.tick(20000); const n = fetched; p.clock.tick(20000);
ck['and it stops asking'] = fetched === n;
// with unsaved edits (the story page's own "dirty")
const q = page(['static/page/js/shell/error-box.js'], { dirty: true, fetch: () => Promise.reject(new Error('down')) });
q.get('serverAnswered')(false);
ck['with unsaved edits it says they are still on the page'] = /Your edits are still on this page/.test(q.doc.getElementById('errbox').textContent);
// a read-only copy: no server, no fetch at all
const r = page(['static/page/js/shell/error-box.js'], {});
let threw = false; try { r.get('showError')('Something in a copy.'); r.get('serverAnswered')(false); r.clock.tick(30000); } catch (e) { threw = e; }
ck['in a copy with no server nothing breaks and nothing is asked'] = !threw && r.doc.getElementById('errbox') && !r.doc.getElementById('errbox').hidden;
report(ck);
