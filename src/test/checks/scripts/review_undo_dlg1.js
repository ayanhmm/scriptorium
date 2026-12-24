// Review 2026-12-09 mac/web #7: ⌘Z with Elements ▸ Chapters… open does not leave the window editing a copy that is no longer the story
const T = window.__tlTest;
try {
await wait(400);
q('#toolsBtn').click(); await wait(150);
qa('#colPop .mi, #colPop button, #colPop [role=menuitem]').find(x => /^Chapters…/.test(x.textContent.trim())).click();
await until(() => q('#dlgMoments') && q('#dlgMoments').open, 3000);
const up = qa('#dlgMoments tbody tr')[2].querySelector('button[aria-label="Move up"]'); up.focus(); up.click(); await wait(300);
document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true, bubbles: true })); await wait(300);
const inp = qa('#dlgMoments tbody tr')[0].querySelector('input');
inp.value = 'Named after the undo'; inp.dispatchEvent(new Event('input', { bubbles: true })); await wait(200);
ck('#7 a name typed in the Chapters window after ⌘Z reaches the story', T.data().moments.some(m => m.title === 'Named after the undo'));
q('#dlgMoments').close();
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
