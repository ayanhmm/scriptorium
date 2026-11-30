// Put in front of every script in tests/scripts/ by run-tests.py (each script then runs inside its own block, so one can still define its own variant of any of these).
const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };   // a check: its sentence and whether it held
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });   // hands what was found so far to the runner (before the page is replaced)
const until = async (f, ms) => { for (let i = 0; i < (ms || 6000) / 100 && !f(); i++) await wait(100); return f(); };   // waits until f() holds (6 s at most) and answers it
