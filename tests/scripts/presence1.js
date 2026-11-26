const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;
const until = async (f, ms) => { for (let i = 0; i < (ms || 6000) / 100 && !f(); i++) await wait(100); return f(); };

// Priya has the story open (changing chapter 1, saved two minutes ago); a window closed ten minutes ago left its file behind
ck('the top bar shows who else has the story open, as a face with their initials', await until(() => q('#presence') && !q('#presence').hidden, 6000) && q('#presence').textContent === 'PN' && qa('#presence .pface').length === 1);
const tt = q('#presence').title;
ck('hovering says who, when they last saved, and what they are changing', /Priya Nair has this story open, last saved 2 minutes ago; changing Chapter 1/.test(tt));
ck('a window that stopped saying it is there (closed long ago) is not shown', !/Old Window/.test(tt));
ck('on opening, a note says who else has it open', /Priya Nair has this story open/.test((q('#toast') || {}).textContent || ''));
ck('the chart marks the chapter someone else is changing', !!q('circle.presdot[data-m="m1"]') && /Priya Nair is changing this chapter/.test(q('circle.presdot[data-m="m1"] title').textContent));
q('#presence').click(); await wait(200);
ck('clicking the faces lists everyone, in words', !!q('#colPop') && /Who else has this story open/.test(q('#colPop').textContent) && /Priya Nair has this story open/.test(q('#colPop').textContent));
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(100);
T.openTab('episode', 'm1', 'plot'); await wait(300);
ck('the details panel of that chapter warns that someone else is changing it too', /Priya Nair is changing this too \(not saved yet\)/.test((q('#dWho .wp') || {}).textContent || ''));
T.openTab('char', 'Mira', 'text'); await wait(300);
ck('another entry has no such warning', !q('#dWho .wp'));
// this window says what it changes
await T.loadAll(); T.data().details['episode:m1'].text.premise = 'Changed here too'; T.edit(); T.flush();
await T.presence();
const r = await T.host({ op: 'presence' });
const me = (r.people || []).find(p => p.id === T.presId());
ck('this window writes its own file: its name, what it has open and what it has changed and not saved', r.ok && !!me && me.editing.indexOf('episode:m1') >= 0 && me.open === 'char:Mira' && typeof me.t === 'number');
await T.presence(true);
const r2 = await T.host({ op: 'presence' });
ck('leaving takes this window\'s file away; the others stay', r2.ok && !(r2.people || []).some(p => p.id === T.presId()) && (r2.people || []).some(p => p.name === 'Priya Nair'));
note();
