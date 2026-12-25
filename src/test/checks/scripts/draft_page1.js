// Unsaved edits and Undo go along from page to page, kept by the server (saving/draft.js): run once for each page opened, each run ends by opening the next
const T = window.__tlTest, V = Number(sessionStorage.getItem('v') || 0), D = () => T.data(), scene = () => D().details['episode:m1'].scenes.plot[0], KEY = 'scriptorium:draft:story';
const api = async (path, body) => (await fetch('/api/stories/story' + path, body === undefined ? {} : { method: 'POST', headers: { 'X-TL': '1' }, body: JSON.stringify(body) })).json();
const undo = async () => { const n = T.histN(); for (let i = 0; i < 3 && T.histN() === n; i++) { window.__tlMenu('undo'); await wait(150); } };   // (twice when what it changes is not on screen)
const next = async () => { sessionStorage.setItem('v', String(V + 1)); note(); T.goPage(location.pathname + '?view=table&n=' + V); await wait(4000); return 'navigated'; };
const say = n => 'page ' + (V + 1) + ': ' + n;
await until(() => T && D().moments.length, 4000); await wait(300);
try {
  if (V === 0) {
    ck(say('a story only opened makes no draft'), !sessionStorage.getItem(KEY) && (await api('/drafts')).drafts.length === 0);
    D().moments[0].title = 'Renamed once'; T.edit(); T.flush();
    await T.load(['episode:m1']); scene().text = 'Written on page one'; T.edit(); T.flush();
    await T.draftKept();
    const d = (await api('/drafts')).drafts;
    ck(say('each edit is with the server a moment later'), d.length === 1 && d[0].id === sessionStorage.getItem(KEY) && d[0].files === 2);
    ck(say('and the story itself is as it was'), (await api('/chapters')).chapters[0].title === 'The harbour at dusk');
    D().moments[1].title = 'Typed just before leaving'; T.edit();   // (not yet an undo step: leaving makes it one)
    return await next();
  }
  if (V === 1) {
    ck(say('the edits are here'), D().moments[0].title === 'Renamed once' && D().moments[1].title === 'Typed just before leaving' && scene().text === 'Written on page one');
    ck(say('unsaved, with Save ready'), T.dirty() && T.status() === 'Unsaved changes' && !q('#saveBtn').disabled);
    ck(say('with every Undo step'), T.histN() === 4);
    await undo(); ck(say('Undo takes back the last one'), T.histN() === 3 && D().moments[1].title !== 'Typed just before leaving');
    await undo(); ck(say('and the one before it, a text'), T.histN() === 2 && scene().text !== 'Written on page one' && scene().text.length > 0);
    return await next();
  }
  if (V === 2) {
    ck(say('what was undone stays undone, and can be redone'), T.histN() === 2 && T.history().future === 2 && D().moments[0].title === 'Renamed once');
    window.__tlMenu('redo'); await wait(200); if (T.histN() === 2) { window.__tlMenu('redo'); await wait(200); }
    ck(say('Redo brings the text back'), T.histN() === 3 && scene().text === 'Written on page one');
    T.save(); await saved();
    const c = await api('/scenes/m1/' + scene().id);
    ck(say('Save writes them'), c.text === 'Written on page one' && (await api('/chapters')).chapters[0].title === 'Renamed once');
    await T.draftKept(); ck(say('then nothing is unsaved'), (await api('/drafts')).drafts.length === 0);
    return await next();
  }
  if (V === 3) {
    ck(say('after a save the next page has nothing unsaved'), !T.dirty() && q('#saveBtn').disabled);
    ck(say('but Undo still goes back past the save'), T.histN() === 3);
    await undo(); ck(say('to the text there was'), scene().text !== 'Written on page one' && T.dirty());
    window.__tlMenu('redo'); await wait(200); if (T.histN() === 2) { window.__tlMenu('redo'); await wait(200); }
    scene().text = 'Mine: Written on page one'; T.edit(); T.flush();
    D().moments[2].title = 'Mine too'; T.edit(); T.flush(); await T.draftKept();
    // meanwhile someone else saves the same scene and another chapter
    const o = await api('/drafts', { by: 'Ann' }), put = (p, b) => fetch('/api/stories/story/drafts/' + o.id + '/' + p, { method: 'PUT', headers: { 'X-TL': '1' }, body: JSON.stringify(b) });
    await put('scenes/m1/' + scene().id, { text: 'Written on page one\nA line by Ann' }); await put('chapters/m4', { title: 'By Ann' });
    ck(say('(someone else saved meanwhile)'), (await api('/drafts/' + o.id + '/save', { by: 'Ann' })).ok);
    return await next();
  }
  if (V === 4) {
    ck(say('the edits are here, and what others saved in other places'), scene().text === 'Mine: Written on page one' && D().moments[2].title === 'Mine too');
    T.save(); await until(() => !T.dirty() || q('dialog[open]'), 8000); await wait(300);
    const c = await api('/scenes/m1/' + scene().id), ch = (await api('/chapters')).chapters;
    ck(say('the save merges both writers'), c.text === 'Mine: Written on page one\nA line by Ann' && ch[2].title === 'Mine too' && ch[3].title === 'By Ann');
    return await next();
  }
  if (V === 5) {
    const n = T.histN(); await undo(); await undo();
    ck(say('Undo after the merge takes back only this writer’s own'), n >= 3 && scene().text === 'Written on page one\nA line by Ann' && D().moments[3].title === 'By Ann');
    D().moments.pop(); T.edit(); T.flush(); await T.draftKept();
    // (a copied tab, with the same sessionStorage, finds it held and begins its own)
    const id = sessionStorage.getItem(KEY);
    ck(say('the draft is held by this page alone'), (await navigator.locks.query()).held.some(l => l.name === 'draft:' + id));
    return await next();
  }
  q('#homeBtn').click(); await wait(300);
  ck(say('leaving the story with unsaved changes still asks'), !!q('#dlgLeave'));
  const id = sessionStorage.getItem(KEY); ck(say('(there was a draft)'), !!id && !!(await api('/drafts/' + id)).ok);
  q('#leaveCancel').click(); await T.dropDraft();
  ck(say('Don’t Save throws the draft away'), !sessionStorage.getItem(KEY) && !!(await api('/drafts/' + id)).error);
} catch (e) { ck('ERROR ' + e.message, false); }
return JSON.stringify({ checks });
