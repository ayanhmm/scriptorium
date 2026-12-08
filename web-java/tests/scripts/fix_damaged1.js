// Tests for fixes of the fourth review with a damaged text file (chapter 3's is cut short; 2026-12-08): 2 no endless retries, 15 the refusal says what and why,
// 22 a premise not read yet is not "not written"
const T = window.__tlTest, sent = [];
const F = window.fetch; window.fetch = function (url, o) { if (/\/api\/call\//.test(String(url))) { let op = ''; try { op = JSON.parse((o && o.body) || '{}').op; } catch (e) {} sent.push(op === 'read' ? 'read' : 'other'); } return F.apply(this, arguments); };   // every request to the Java server's /api/call (the page's host here)
try {
await wait(500);
await T.host({ op: 'read', path: 'data.json' });
ck('(the page’s reads can be counted)', sent.filter(o => o === 'read').length === 1);
// 22. chapter 1 has a premise on disk that has not been read yet
ck('a premise not read yet says so, never "No premise written yet"', T.unread('episode:m1') && /not read yet/.test(T.entityCard('episode', 'm1')) && !/No premise written yet/.test(T.entityCard('episode', 'm1')));
// 2. the writing desk with the entire script, with chapter 3's text damaged: it reads, fails once, says so and stops (never a loop of reads)
const box = q('#wrAll'); if (box) { box.checked = true; box.dispatchEvent(new Event('change')); }
const n0 = sent.length;
window.__tlMenu('writing'); await wait(4000);
const reads = sent.slice(n0).filter(op => op === 'read').length;
ck('the entire script with one damaged text: a handful of reads, then it stops (no endless retrying)', reads > 0 && reads < 30 && T.unread('episode:m3'));
await wait(2000);
ck('and it is not still reading two seconds later', sent.slice(n0).filter(op => op === 'read').length === reads);
// 15. the refusal names what could not be read, and why
ck('what could not be read is said, with why (damaged)', /chapter 3/i.test(T.unreadWhy()) && /damaged/.test(T.unreadWhy()));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
