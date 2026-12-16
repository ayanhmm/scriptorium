// 17 (2026-12-01 review): a whole copy (exports, Compile, search) is never made with a text that could not be read: it says so, and nothing is made
const T = window.__tlTest;
try {
await wait(500);
let failed = null; await T.whole().then(() => { failed = false; }, e => { failed = e && e.message; });
ck('making a whole copy with a damaged text refuses, naming it (nothing is exported with it missing)', typeof failed === 'string' && /chapter 3/i.test(failed));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
