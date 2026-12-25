// Tests for fixes of the fourth review with a damaged text file (chapter 3's is cut short; 2026-12-08): 2 no endless retries, 15 the refusal says what and why,
// 22 a premise not read yet is not "not written"
const T = window.__tlTest, sent = [];
const F = window.fetch; window.fetch = function (url, o) { if (/\/api\/call\//.test(String(url))) { let op = ''; try { op = JSON.parse((o && o.body) || '{}').op; } catch (e) {} sent.push(op === 'read' ? 'read' : 'other'); } return F.apply(this, arguments); };   // every request to the Java server's /api/call (the page's host here)
// ==== on every page
await wait(500);
await T.host({ op: 'read', path: 'data.json' });
ck('(the page’s reads can be counted)', sent.filter(o => o === 'read').length === 1);
await leave(() => { location.href = '/story/story/writing?open=episode.m2'; });
// ==== next page
await until(() => q('#dBody .ncard'));
// 22. chapter 1 has a premise on disk that has not been read yet
ck('a premise not read yet says so, never "No premise written yet"', T.unread('episode:m1') && /not read yet/.test(T.entityCard('episode', 'm1')) && !/No premise written yet/.test(T.entityCard('episode', 'm1')));
// 2. the entire script, with chapter 3's text damaged: it reads, fails once, says so and stops (never a loop of reads)
const n0 = sent.length, reads = () => sent.slice(n0).filter(op => op === 'read').length, box = q('#wrAll'); box.checked = true; box.dispatchEvent(new Event('change')); await wait(4000);
const n1 = reads();
ck('the entire script with one damaged text: a handful of reads, then it stops (no endless retrying)', n1 > 0 && n1 < 30 && T.unread('episode:m3'));
await wait(2000);
ck('and it is not still reading two seconds later', reads() === n1);
// 15. the refusal names what could not be read, and why
ck('what could not be read is said, with why (damaged)', /chapter 3/i.test(T.unreadWhy()) && /damaged/.test(T.unreadWhy()));
await leave(() => location.reload());
// ==== next page
await until(() => q('#dBody .ncard'));
ck('opened again with the entire script asked for, the desk shows the scene on its own, and says why', !!q('#dBody .ncard') && /could not be read/.test(q('#toast').textContent));
note();
