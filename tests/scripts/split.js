const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const T = window.__tlTest;
const vis = el => !!(el && el.offsetParent !== null && el.getBoundingClientRect().height > 0);
const cols = () => qa('#chart rect.mhit').map(r => r.getAttribute('data-m') + (r.getAttribute('data-s') ? ':' + r.getAttribute('data-s') : ''));

ck('the checkbox is on the chart toolbar, unticked', vis(q('#chartTools #splitChk')) && !q('#splitChk').checked && /Split scene wise/.test(q('#splitLbl').textContent));
ck('reading order has a column per chapter', cols().join() === 'm1,m2,m3,m4,m5,m6,m7,m8');
q('#splitChk').click(); await wait(300);
ck('ticking it gives a column per scene', cols().length === 6);
ck('a chapter\'s scenes stay together, in reading order (even when one happens much later)', cols().join() === 'm1:s1,m1:s2,m2:s3,m3:s4,m4:s5,m5:s6');
ck('the story is still in reading order', q('#storyBtn').textContent === 'Reading order');
q('#storyBtn').click(); await wait(300);
ck('chronological order interleaves them by time', cols().join() === 'm1:s1,m2:s3,m3:s4,m4:s5,m5:s6,m1:s2');
ck('the checkbox is not offered there', !vis(q('#splitLbl')));
q('#storyBtn').click(); await wait(300);
ck('back in reading order the split is still on', cols().length === 6 && q('#splitChk').checked && vis(q('#splitLbl')));
// drag the first scene of chapter 1 to between chapters 3 and 4: the whole chapter must go
const hit = qa('#chart rect.mhit')[0], svg = q('#chart'), r0 = hit.getBoundingClientRect(), target = qa('#chart rect.mhit')[3].getBoundingClientRect();
const ev = (t, x, y) => svg.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: x, clientY: y, button: 0, pointerId: 1 }));
hit.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r0.left + 5, clientY: r0.top + 5, button: 0, pointerId: 1 }));
ev('pointermove', r0.left + 30, r0.top + 5); ev('pointermove', target.right + 2, r0.top + 5); await wait(80);
ev('pointerup', target.right + 2, r0.top + 5); await wait(500);
ck('dragging one scene moves the whole chapter', T.data().moments.map(m => m.id).join() === 'm2,m3,m1,m4,m5,m6,m7,m8');
ck('and its scenes are still side by side', cols().join() === 'm2:s3,m3:s4,m1:s1,m1:s2,m4:s5,m5:s6');
q('#splitChk').click(); await wait(300);
ck('unticking goes back to a column per chapter', cols().join() === 'm2,m3,m1,m4,m5,m6,m7,m8');
return JSON.stringify({ checks });
