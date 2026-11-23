const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s);
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;
const until = async (f, ms) => { for (let i = 0; i < (ms || 8000) / 100 && !f(); i++) await wait(100); return f(); };

// the story folder holds a save that another save replaced (its version is kept, but no later save was built on it) and a syncing service's conflicted copy
ck('on opening, a lost save and a conflicted copy are found and merged back in, as an unsaved change', await until(() => T.dirty() && T.loaded('char:Mira'), 8000));
const m = T.data().details['char:Mira'];
ck('the lost save’s change is back', m.text.premise === 'A premise from a lost save');
ck('the conflicted copy’s change is back too', /From the copy/.test(m.text.backstory || ''));
ck('the page says what it found and who saved it', /Priya/.test((q('#toast') || {}).textContent || '') && /press Save/.test((q('#toast') || {}).textContent || ''));
T.save();
ck('it saves', await until(() => /^Saved /.test((q('#saveState') || {}).textContent || '') && !T.dirty(), 8000));
const r = await T.host({ op: 'checks' });
ck('after saving, nothing is lost any more and the copy is gone', r.ok && !(r.lost || []).length && !(r.copies || []).length);
note();
