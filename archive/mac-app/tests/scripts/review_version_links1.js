// Review 2026-12-09 mac/web #23 (Mac app): a kept version that is a shortcut, and a suggestions folder that is a shortcut, are never read
const T = window.__tlTest;
try {
await wait(500);
const list = await new Promise(res => { window.__tlVersions = (t, l) => res(l); window.webkit.messageHandlers.tl.postMessage({ type: 'versions', token: 'rv', paths: ['data.json'] }); setTimeout(() => res(null), 3000); });
ck('#23 History lists nothing read through a shortcut in versions/', Array.isArray(list) && !JSON.stringify(list).includes('OUTSIDE SECRET'));
const one = await new Promise(res => { window.__tlVersion = (t, v) => res(v); window.webkit.messageHandlers.tl.postMessage({ type: 'version', token: 'rv1', path: 'data.json', name: '20991231-000000-0123456789abcdef-0.json' }); setTimeout(() => res('timeout'), 3000); });
ck('#23 a kept version that is a shortcut is not read', one === null);
const s = await T.host({ op: 'suggestions' });
ck('#23 suggestions in a folder that is a shortcut are not listed', s.ok && !JSON.stringify(s).includes('OUTSIDE SET'));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
