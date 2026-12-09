// Review 2026-12-09 #21 and #4 (Mac app): shortcuts (symbolic links) in a story's folder are never read through, and nothing is written through one
const T = window.__tlTest;
try {
await wait(300);
const r = await T.host({ op: 'read', path: 'bodies/char--Mira.json' });
ck('#21 a story\'s text file that is a shortcut is not read through (nothing from outside the story reaches the page)', !JSON.stringify(r).includes('OUTSIDE SECRET'));
const s = await T.host({ op: 'suggestions' });
ck('#21 a set of suggestions that is a shortcut is not listed', s.ok && !JSON.stringify(s).includes('OUTSIDE SET'));
const loaded = await new Promise(res => { const i = new Image(); i.onload = () => res(true); i.onerror = () => res(false); i.src = 'tlimg://x/pic.png'; setTimeout(() => res(false), 3000); });
ck('#21 a picture is not served through a shortcut in place of images/', !loaded);
const d = await T.host({ op: 'dropCopy', copy: 'bodies/char--Mira 2.json' });
ck('#4 dropping a conflicted copy is refused while the folder holds a shortcut, saying so', d.ok === false && /shortcut/.test(d.error || ''));
const img = await new Promise(res => { window.__tlImage = (tok, ok, v) => res({ ok, v }); window.webkit.messageHandlers.tl.postMessage({ type: 'image', token: 'review-img', ext: 'png', data: 'iVBORw0KGgo=' }); setTimeout(() => res({ ok: null }), 3000); });
ck('#4 adding a picture is refused while the folder holds a shortcut, saying so', img.ok === false && /shortcut/.test(img.v || ''));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
