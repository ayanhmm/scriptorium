// File ▸ Restore a Previous Version… in a browser: with an unsaved change, "Save and go back" saves it first, then restores the whole-story backup and opens the story again
const T = window.__tlTest;
const state = () => (q('#restoreState') || {}).textContent || '';
try {
  T.data().meta.title = 'Edited Before Restore'; T.edit(); await wait(200);
  T.fileMenu(); await wait(300);
  const b = qa('#colPop button.mi').find(x => /Restore a Previous Version/.test(x.textContent));
  if (b) b.click();
  await until(() => qa('#restoreList input').length === 2, 6000);
  const whole = qa('#restoreList input').find(r => r.dataset.name === 'data-20260101-120000.json');
  ck('the whole-story backup is in the list', !!whole);
  whole.click(); await wait(100);
  ck('with unsaved changes the button says Save and go back', q('#restoreGo').textContent === 'Save and go back');
  q('#restoreGo').click(); await wait(200);
  ck('the question says the unsaved changes are saved first, and that nothing is restored if that save fails', /saved first/.test(q('#dlgRestore').textContent) && /nothing is restored/.test(q('#dlgRestore').textContent));
  note();
  q('#restoreGo').click();
  await until(() => /Saving your changes first|Restoring/.test(state()), 3000);
  ck('the window says what it is doing', /Saving your changes first|Restoring|Opening/.test(state()));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
await wait(15000);
return 'navigated';
