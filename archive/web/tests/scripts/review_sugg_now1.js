// Review 2026-12-09 mac/web #5: the story changes while the suggestions window is open (as when a save merges a co-writer's change): Apply refuses, never putting back the old story
const T = window.__tlTest;
try {
await wait(400);
window.__tlMenu('suggestions'); await until(() => q('#dlgSug'));
qa('#dlgSug .sugset')[0].click(); await until(() => q('#dlgSugSet'), 8000);
await wait(500);
T.data().meta.title = 'Changed by a merge meanwhile'; T.edit(); await wait(100);
q('#sugApply').click(); await wait(500);
ck('#5 the change made while the window was open is still there after Apply', T.data().meta.title === 'Changed by a merge meanwhile');
ck('#5 and the window says so and stays open (nothing applied)', !!q('#dlgSugSet') && /changed while this window was open/.test((q('#toast') || document.body).textContent));
if (q('#sugCancel')) q('#sugCancel').click();
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
