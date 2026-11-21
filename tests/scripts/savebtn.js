const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s);
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;
const shown = el => !!(el && el.offsetParent !== null);

await wait(300);
ck('there is a Save button on screen, and with nothing to save it is greyed out', shown(q('#saveBtn')) && q('#saveBtn').disabled && !q('#saveBtn').classList.contains('dirty') && !T.dirty());
T.data().meta.title = 'First change'; T.edit(); await wait(2500);
ck('a change is not saved on its own: after waiting it is still marked unsaved', T.dirty() && /^Unsaved changes/.test(q('#saveState').textContent) && !q('#saveBtn').disabled && q('#saveBtn').classList.contains('dirty'));
q('#saveBtn').click(); await wait(1200);
ck('pressing Save saves it: the time is shown and the button is greyed out again', /^Saved \d\d:\d\d:\d\d/.test(q('#saveState').textContent) && !T.dirty() && q('#saveBtn').disabled);
T.data().meta.title = 'Second change, never saved'; T.edit(); await wait(2500);
ck('a second change waits again, however long', T.dirty() && /^Unsaved changes/.test(q('#saveState').textContent));
ck('⌘S and File ▸ Save are the same as the button (the command exists)', typeof window.__tlMenu === 'function');
note();
