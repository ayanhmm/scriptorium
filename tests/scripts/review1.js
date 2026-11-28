const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;
try {
await wait(400);
// 1. a text file that cannot be read is never taken for an empty one
T.openTab('char', 'Mira', 'text'); await wait(900);
T.openTab('episode', 'm1', 'plot'); for (let i = 0; i < 30 && !T.loaded('episode:m1'); i++) await wait(100);
const m1 = T.data().details['episode:m1'];   // (taken after its text is read: reading it in replaces the entry)
m1.scenes[Object.keys(m1.scenes)[0]][0].text = 'Line one, a <whisper> here, and **stars**.'; T.edit(); T.flush();
T.save(); for (let i = 0; i < 60 && T.dirty(); i++) await wait(100);
ck('saving something else leaves the unreadable file alone, and the save works', !T.dirty() && /^Saved /.test(q('#saveState').textContent));
// 2. a writer's own angle brackets stay in the Markdown manuscript (checked on disk: the test app writes it into the story folder)
window.__tlMenu('compile:read'); await wait(800);
// 3. ⌘J from the writing desk leaves the desk first
window.__tlMenu('writing'); await wait(500);
const wasWriting = document.body.classList.contains('writing');
window.__tlMenu('board'); await wait(400);
ck('Scene Board (⌘J) from the writing desk leaves the desk and shows the board', wasWriting && !document.body.classList.contains('writing') && !q('#boardView').hidden);
window.__tlMenu('board'); await wait(200);
} catch (e) { ck('ERROR ' + e.message, false); }
note();
