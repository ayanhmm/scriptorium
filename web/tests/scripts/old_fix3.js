// 16 (2026-12-01 review): a lost save that changed only a scene's title is brought back and counts as a change (Save is on, and leaving warns)
const T = window.__tlTest;
try {
await wait(800);
await until(() => T.data().details['episode:m1'] && T.data().details['episode:m1'].scenes.plot[0].title === 'A title from a lost save', 8000);
ck('the lost save’s scene title is brought back', T.data().details['episode:m1'].scenes.plot[0].title === 'A title from a lost save');
ck('and it counts as an unsaved change (so Save keeps it)', T.dirty());
} catch (e) { ck('ERROR ' + e.message, false); }
note();
