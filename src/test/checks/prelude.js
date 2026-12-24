// Put in front of every script in src/test/checks/scripts/ by page_test.py (each script then runs inside its own block, so one can still define its own variant of any of these).
const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };   // a check: its sentence and whether it held
const note = () => console.log("NOTE " + JSON.stringify(checks));   // hands what was found so far to the runner (before the page is replaced): browser-run.js reads the console
const saved = ms => until(() => !window.__tlTest.dirty() && /^Saved /.test(window.__tlTest.status()), ms || 10000);   // waits until the last save went through (10 s at most)
const until = async (f, ms) => { for (let i = 0; i < (ms || 6000) / 100 && !f(); i++) await wait(100); return f(); };   // waits until f() holds (6 s at most) and answers it
const goTo = async key => { q('#rail [data-view="' + key + '"]').click(); await wait(300); };   // another view, from the left menu (chart, scenes, connections, table, writing, map)
const openSite = async group => { q('#settingsBtn').click(); await wait(100); qa('#railMenu .rm-item').find(b => /^Site Settings/.test(b.textContent)).click(); await wait(150); if (group) { q('#dlgSettings [data-group="' + group + '"]').click(); await wait(80); } };   // Site Settings, at one of its categories
const siteButton = (id, words) => qa('#dlgSettings [data-setting="' + id + '"] .seg button').find(b => b.textContent.indexOf(words) >= 0);
