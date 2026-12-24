const T = window.__tlTest;

await wait(300); await T.loadAll();   // this test edits texts directly: read them first, as the panel would
const D = T.data();
ck('a story kept in pieces opens whole: its chapters, its characters and every detail entry are there', D.moments.length === 8 && D.entities.length === 8 && !!D.details['char:Mira'] && !!D.details['episode:m1'] && !!D.details['episode:m3'] && !!D.details['weapon:Silver compass'] && !T.dirty());
ck('a scene written in a detail file is in the story the page got', JSON.stringify(D.details['episode:m1']).indexOf('lantern') >= 0 || Object.keys(D.details['episode:m1'].scenes || {}).length > 0);
const n0 = T.histN(); D.details['char:Mira'].text.premise = 'Step one'; T.edit(); T.flush(); await wait(200);
const df = T.histDiff();
ck('one change to one character adds one history step that differs from the one before in only that character\'s piece (so undo history costs what changed, not a copy of the story)', T.histN() === n0 + 1 && df && !df.index && df.files.length === 1 && df.files[0] === 'bodies/char--Mira.json');
D.details['char:Mira'].text.premise = 'Pieces premise';
D.details['char:Tomas'] = { text: { premise: 'A new entry' }, notes: [], images: [], scenes: {}, appears: [] };
delete D.details['episode:m3'];
D.meta.title = 'Pieces edited';
T.edit(); await wait(300);
const sent = [], F0 = window.fetch;   // (web-java: what the page asks of the Java server, at /api/call: review 2026-12-09 #28)
window.fetch = function (url, o) { if (/\/api\/call\//.test(String(url))) { try { sent.push(Object.assign({ type: 'call' }, JSON.parse((o && o.body) || '{}'))); } catch (e) {} } return F0.apply(this, arguments); };
q('#saveBtn').click(); await wait(1500);
window.fetch = F0;
const calls = sent.filter(m => m && m.type === 'call' && m.op !== 'presence' && m.op !== 'leave'), writes = calls.filter(m => m.op === 'write');
if (calls.length) ck('the save went file by file: one request to begin, one per changed or removed file (each carrying one file), one to end, and no request with the whole story', calls[0].op === 'begin' && calls[calls.length - 1].op === 'end' && writes.length >= 3 && writes.every(m => typeof m.text === 'string' && m.text.length < JSON.stringify(T.data()).length / 2) && calls.some(m => m.op === 'remove') && !sent.some(m => m && m.type === 'save') && writes[writes.length - 1].path === 'data.json');
ck('it saved', /^Saved \d\d:\d\d:\d\d/.test(q('#saveState').textContent) && !T.dirty());
note();
