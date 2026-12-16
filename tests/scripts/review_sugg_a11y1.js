// Review 2026-12-09 mac/web #21: in the agent suggestions list, each checkbox is named by its own change, and ticking one keeps the keyboard on it
try {
await wait(400);
window.__tlMenu('suggestions'); await until(() => q('#dlgSug'));
qa('#dlgSug .sugset')[0].click(); await until(() => q('#dlgSugSet'), 8000);
await wait(500);
const boxes = qa('#dlgSugSet .sugrow input[type=checkbox]');
ck('#21 no checkbox in the list is just "Keep this change": each is named by its row', boxes.length > 1 && boxes.every(b => !b.getAttribute('aria-label') && b.closest('label') && b.closest('label').textContent.trim().length > 3));
const third = boxes[2] || boxes[1], n = third.getAttribute('data-u'); third.focus(); third.click(); await wait(200);
ck('#21 after ticking one, the keyboard is still on that row\'s checkbox', document.activeElement && document.activeElement.getAttribute('data-u') === n);
q('#sugCancel').click();
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
