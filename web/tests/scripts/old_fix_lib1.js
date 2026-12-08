// Tests for the 2026-12-01 review on the stories screen (Mac app): 13 one rule for folder names, 23 the card's title is its button, 28 a copy keeps its chapters, 12 renaming
const titles = () => qa('.card:not(.new) h2').map(e => e.textContent);
try {
await wait(600);
ck('a folder named in Devanagari with an apostrophe and brackets is a story; one starting with a dot is not', titles().includes('Rāmāyaṇa notes') && !titles().includes('Hidden one'));
const card = qa('.card:not(.new)').find(c => /Split Story/.test(c.textContent));
ck('a story card is not one big button: its title is the button, its actions are buttons beside it', !!card && card.getAttribute('role') === null && !!card.querySelector('h2 button.open') && card.querySelectorAll('.acts button').length === 3);
} catch (e) { ck('ERROR ' + e.message, false); }
note();
window.webkit.messageHandlers.tl.postMessage({ type: 'rename', folder: 'split', title: 'Split Story renamed' }); await wait(3000);   // (the screen is drawn again: old_fix_lib2.js goes on)
return 'navigated';
