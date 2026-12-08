// (after fix_leave1.js) the restored version is open: the first request (Restore) happened, not the second (Home)
const T = window.__tlTest;
ck('the first request (Restore) went ahead once the save ended, not the second (Home)', !!T && T.data().meta.title === 'Old Version');
return JSON.stringify({ checks });
