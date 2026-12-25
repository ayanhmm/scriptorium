// Review 2026-12-09 mac/web #36 a long message stays long enough to read; #30 a selection too long to link is refused; #33 Esc in Search does not also leave the
// Writing Desk; #34 the Writing Desk closes when its chapter is removed
const T = window.__tlTest;
const openTool = async (label, id) => { q('#toolsBtn').click(); await wait(150); qa('#colPop .mi, #colPop button, #colPop [role=menuitem]').find(x => x.textContent.trim().indexOf(label) === 0).click(); await until(() => q(id) && q(id).open, 3000); };
// ==== on every page
await wait(400);
T.toast('A long message that explains why something was refused and what to do about it, in two or three full sentences of plain words. It takes a while to read, so it stays.'); await wait(3500);
ck('#36 a long message is still on screen after 3.5 seconds', !q('#toast').hidden);
await goMenu('writing');
// ==== next page
await until(() => q('#dBody .ncard'));
if (!q('#dBody .rte')) { const rc = q('#dBody .rich'); if (rc) rc.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); await wait(300); }
const ed = q('#dBody .rte');
ed.focus(); ed.dispatchEvent(new FocusEvent('focus'));   // (a headless browser without window focus fires no focus event of its own)
ed.textContent = 'word '.repeat(160); ed.dispatchEvent(new Event('input', { bubbles: true })); await wait(200);
const r = document.createRange(); r.selectNodeContents(ed); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); document.dispatchEvent(new Event('selectionchange')); await wait(150);
const lb = q('button[aria-label="Side note: link the selected words to a side note"]'); lb.click(); await wait(300);
ck('#30 linking 800 characters is refused with a message (no link menu opens)', !q('#colPop') && /select at most 500/.test(q('#toast').textContent));
if (q('#colPop')) document.body.click();
T.search(); for (let i = 0; i < 30 && q('#search').hidden; i++) await wait(100);
q('#searchIn').focus(); q('#searchIn').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await wait(300);
ck('#33 Esc in Search closes Search but not the Writing Desk', document.body.classList.contains('writing'));
const mid = T.detail().id, idx = T.data().moments.findIndex(m => m.id === mid);
await openTool('Chapters…', '#dlgMoments');
keep('mid', mid); await leave(() => qa('#dlgMoments tbody tr')[idx].querySelector('button.danger').click());
// ==== next page
const mid = kept('mid');
ck('#34 removing the chapter being written closes the Writing Desk', !T.data().moments.some(m => m.id === mid) && !document.body.classList.contains('writing'));
note();
return JSON.stringify({ checks });
