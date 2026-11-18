const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s);
const T = window.__tlTest, out = [];
const snap = async n => { await wait(500); await T.snap(n); out.push(n); };
// a fresh story: everyone shown, nothing open
q('#zFit').click(); await wait(300); await snap('22-chart');
q('#splitChk').click(); await wait(500); const t = q('#toast'); if (t) t.hidden = true; q('#zFit').click(); await wait(500); await snap('23-split-scenes');
return JSON.stringify(out);
