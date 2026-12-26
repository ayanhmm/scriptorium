// after the restore: the story opened again as the backup, and the version before it is in the list
const T = window.__tlTest;
try {
  ck('the story opened again as the restored whole-story backup', T.data().meta.title === 'Old Version' && !T.dirty());
  const b = await setMenu('Restore a previous version');
  await until(() => qa('#restoreList input').length >= 3, 6000);
  const first = qa('#restoreList input')[0], line = first ? first.closest('label').textContent : '';
  ck('the version from before the restore is first in the list, marked as kept before a restore', first && /-before-restore/.test(first.dataset.name) && /kept before a restore/.test(line));
  q('#restoreCancel').click(); await wait(200);
} catch (e) { ck('ERROR ' + e.message, false); }
note();
