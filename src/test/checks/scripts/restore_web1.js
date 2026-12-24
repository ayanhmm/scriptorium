// File ▸ Restore a Previous Version… in a browser: the list, Cancel, the keyboard, a restore refused while someone saves, a failed "Save and go back"
const T = window.__tlTest;
const state = () => (q('#restoreState') || {}).textContent || '';
const openIt = async () => {
  T.fileMenu(); await wait(300);
  const b = qa('#colPop button.mi').find(x => /Restore a Previous Version/.test(x.textContent));
  if (b) b.click();
  await until(() => q('#dlgRestore') && (q('#restoreList input') || /no earlier|couldn/.test(state())), 6000);
  return !!b;
};
const count = (t, word) => { const m = t.replace(/,(?=\d{3})/g, '').match(new RegExp('(\\d+) ' + word)); return m ? +m[1] : -1; };
window.__restoreStay = true;   // gone if the page reloads
try {
  ck('the File menu has Restore a Previous Version…', await openIt());
  const radios = qa('#restoreList input[name=restorePick]'), rows = qa('#restoreList label').map(l => l.textContent);
  ck('the window lists both backups, newest first: the folder copy, then the whole-story file', radios.length === 2 && radios[0].dataset.name === 'data-20260102-090000' && radios[1].dataset.name === 'data-20260101-120000.json');
  ck('each line gives the date (from the backup\'s name), the chapters, the characters and the words', rows.length === 2 && rows.every(t => /2026/.test(t) && count(t, 'chapter') > 0 && count(t, 'character') > 0 && count(t, 'word') > 0));
  ck('the whole-story backup counts one character fewer than the folder copy', rows.length === 2 && count(rows[1], 'character') === count(rows[0], 'character') - 1);
  ck('the newest is picked and the button says Restore…', radios[0] && radios[0].checked && q('#restoreGo').textContent === 'Restore…' && !q('#restoreGo').disabled);
  radios[0].focus(); radios[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(200);
  ck('Enter on a version asks before restoring: the current version is kept, pictures don\'t change, who else has it open', !!q('#restoreAsk') && /kept in the backups first/.test(q('#dlgRestore').textContent) && /Pictures don’t change/.test(q('#dlgRestore').textContent) && !!q('#restoreOthers') && q('#restoreCancel').textContent === 'Back');
  q('#restoreCancel').click(); await wait(200);
  ck('Back goes back to the list', !q('#restoreAsk') && qa('#restoreList input').length === 2);
  q('#restoreCancel').click(); await wait(200);
  ck('Cancel closes the window', !q('#dlgRestore'));

  const held = await T.host({ op: 'begin', paths: [], bases: {}, fresh: false, backup: false, writer: 'Priya', restored: '' });   // someone else takes the save turn
  ck('(the check holds the story\'s save turn as Priya)', held && held.ok && !!held.lock);
  await openIt(); q('#restoreGo').click(); await wait(200); q('#restoreGo').click();
  await until(() => /Priya/.test(state()), 6000);
  ck('a restore while Priya saves is refused: the window says who is saving, and the page stays', /Priya is saving this story right now, so nothing was restored/.test(state()) && !!q('#dlgRestore') && window.__restoreStay === true && !q('#restoreGo').disabled);
  if (held && held.lock) await T.host({ op: 'unlock', lock: held.lock });
  q('#restoreCancel').click(); await wait(200);   // Back, to the list
  ck('after the refusal, Back goes to the list with nothing said to be wrong any more', !q('#restoreAsk') && qa('#restoreList input').length === 2 && !/Priya/.test(state()));
  q('#restoreCancel').click(); await wait(200);   // Cancel
  ck('and Cancel closes the window', !q('#dlgRestore'));

  T.data().meta.title = 'Edited In Window'; T.edit(); await wait(200);
  await openIt();
  ck('with unsaved changes the button says Save and go back', q('#restoreGo').textContent === 'Save and go back');
  const other = await T.host({ op: 'restore', name: 'data-20260102-090000', writer: 'Other Window' });   // meanwhile another window restores the folder copy
  ck('(another window restored the folder copy)', other && other.ok);
  q('#restoreGo').click(); await wait(200); q('#restoreGo').click();
  await until(() => /couldn’t be saved/.test(state()), 8000);
  ck('the save before the restore is refused, since the story was restored since this page opened it: nothing is restored and the page stays, with the reason', /Your changes couldn’t be saved, so nothing was restored/.test(state()) && /restored to an earlier version after you opened it/.test(state()) && !!q('#dlgRestore') && window.__restoreStay === true);
  ck('the unsaved change is still in the page', T.dirty() && T.data().meta.title === 'Edited In Window');
  q('#restoreCancel').click(); await wait(200);
} catch (e) { ck('ERROR ' + e.message, false); }
note();
