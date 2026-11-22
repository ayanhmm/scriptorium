const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const T = window.__tlTest;
const D = T.data();
ck('the restored version is open (7 characters, the old title) and the page saw no layout mark', D.meta.title === 'Old Version' && D.entities.length === 7 && !D.meta.layout);
ck('the page knows it is not in pieces yet (its next save writes them)', !T.dirty());
return JSON.stringify({ checks });
