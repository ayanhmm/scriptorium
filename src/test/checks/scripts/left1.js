// Edits a closed window left are offered back when the story opens again (saving/left-behind.js): run once for each page opened. Taking the draft's id out of sessionStorage is what closing the tab does
const T = window.__tlTest, V = Number(sessionStorage.getItem('v') || 0), KEY = 'scriptorium:draft:story', title = () => T.data().moments[0].title, bar = () => q('#leftEdits');
const drafts = async () => (await (await fetch('/api/stories/story/drafts')).json()).drafts, press = re => qa('#leftEdits button').find(b => re.test(b.textContent)).click();
const reopen = async close => { sessionStorage.setItem('v', String(V + 1)); if (close) { sessionStorage.removeItem(KEY); sessionStorage.removeItem('scriptorium:leftlater:story'); } note(); await leave(() => { T.goPage('/story/story/chart?n=' + V); if (close) setTimeout(() => sessionStorage.removeItem(KEY), 0); }); return 'navigated'; };
await until(() => T && T.data().moments.length, 4000);
const offered = () => until(() => !!bar(), 4000);
if (V === 0) {
  await wait(1500); ck('nothing is offered in a story with nothing left', !bar());
  T.data().moments[0].title = 'Left behind'; T.edit(); T.flush(); await T.draftKept();
  sessionStorage.setItem('old', sessionStorage.getItem(KEY)); return await reopen(true);
}
if (V === 1) {
  await offered(); ck('opened again, the edits are offered, and the story is as it was saved', !!bar() && /Unsaved edits from just now/.test(bar().textContent) && title() === 'The harbour at dusk' && !T.dirty());
  press(/Not now/); await wait(50); ck('Not now puts it away and keeps them', !bar() && (await drafts()).length === 1); return await reopen(false);
}
if (V === 2) { await wait(1800); ck('and it is not asked again in this window', !bar()); return await reopen(true); }
if (V === 3) { await offered(); sessionStorage.setItem('v', '4'); note(); await leave(() => press(/Bring them back/)); return 'navigated'; }
if (V === 4) {
  const now = await drafts();
  ck('brought back: the edit is here, unsaved, and Undo takes it back', title() === 'Left behind' && T.dirty() && T.histN() === 2);
  ck('under a new id, the old one gone', now.length === 1 && now[0].id !== sessionStorage.getItem('old') && now[0].id === sessionStorage.getItem(KEY));
  await wait(1500); ck('what this window holds is not offered', !bar()); return await reopen(true);
}
await offered(); T.data().moments[1].title = 'Typed here'; T.edit(); T.flush(); press(/Bring them back/); await wait(200);
ck('with edits made here, they are not swept aside', !!bar() && T.data().moments[1].title === 'Typed here' && /first/.test(q('#toast').textContent));
await T.draftKept(); const n = (await drafts()).length; press(/Throw away/); await until(() => !bar(), 3000);
ck('Throw away deletes them, after asking', !bar() && n === 2 && (await drafts()).length === 1);
return JSON.stringify({ checks });
