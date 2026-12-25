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
const sent = [], F0 = window.fetch;
window.fetch = function (url, o) { const m = /\/drafts(\/.*)?$/.exec(String(url)); if (m) sent.push({ what: String(url).split('/').pop(), size: ((o && o.body) || '').length }); return F0.apply(this, arguments); };
q('#saveBtn').click(); await saved();
window.fetch = F0;
const saves = sent.filter(m => m.what === 'save');
ck('the save is one small request: the server has the edits already', saves.length === 1 && saves[0].size < 400);
ck('it saved', /^Saved \d\d:\d\d:\d\d/.test(q('#saveState').textContent) && !T.dirty());
note();
