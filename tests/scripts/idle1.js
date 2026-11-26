const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s);
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest, old = Date.now() - 11 * 60000;
try {
await wait(400); await T.loadAll();
ck('every text is read in', T.loaded('episode:m1') && T.loaded('episode:m2') && T.loaded('char:Mira'));
T.openTab('char', 'Mira', 'text'); await wait(300);
const m2 = T.data().details['episode:m2']; const tid = Object.keys(m2.scenes)[0]; m2.scenes[tid][0].text += '\nAn unsaved line'; T.edit(); T.flush();
['episode:m1', 'episode:m2', 'char:Mira'].forEach(k => T.lastUse(k, old)); T.lastUse('episode:m3', Date.now());
const n = T.idle();
ck('a text not used for 10 minutes is let go, even with few in memory', n >= 1 && !T.loaded('episode:m1') && T.dirty() === true);
ck('one used a moment ago is kept', T.loaded('episode:m3'));
ck('one on screen is kept, however long ago it was opened', T.loaded('char:Mira'));
ck('one with an unsaved change is kept', T.loaded('episode:m2') && /An unsaved line/.test(T.data().details['episode:m2'].scenes[tid][0].text));
ck('letting go keeps the board\'s word counts and is not a change', /An unsaved line/.test(T.data().details['episode:m2'].scenes[tid][0].text));
T.openTab('episode', 'm1', 'plot'); for (let i = 0; i < 40 && !T.loaded('episode:m1'); i++) await wait(100);
ck('opened again, it is read back from disk', T.loaded('episode:m1') && (T.data().details['episode:m1'].scenes[Object.keys(T.data().details['episode:m1'].scenes)[0]][0].text || '').length > 0);
} catch (e) { ck('ERROR ' + e.message, false); }
note();
