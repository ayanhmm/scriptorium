// Review 2026-12-09 mac/web #22: a page that opened a one-file story starts its first ("fresh") save after another window split it, while data.json is gone for a moment: refused, nothing cleared
const T = window.__tlTest;
let split = false;
for (let i = 0; i < 200 && !split; i++) { await wait(100); const st = (await T.host({ op: 'stamps', paths: ['data.json', 'index/cast.json'] })).stamps; split = !st['data.json'] && !!st['index/cast.json']; }
ck('(the other window split the story, and data.json is gone for the moment)', split);
const b = await T.host({ op: 'begin', paths: [], bases: {}, fresh: true, writer: 'Late' });
if (b.lock) await T.host({ op: 'end', lock: b.lock });
ck('#22 the fresh save is refused, with every file to merge', b.ok === false && !!b.conflicts && 'index/cast.json' in b.conflicts);
note();
return JSON.stringify({ checks });
