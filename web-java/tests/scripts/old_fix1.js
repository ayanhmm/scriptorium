// Tests for the 2026-12-01 review's findings 10–37 (fixed 2026-12-08), in the Mac app: 10 a text with <!--<script> opens, 15 the other writer's order kept,
// 18 a long name in another script saves, 21 menus from the keyboard, 22 the board, table and cast reachable by keyboard
const T = window.__tlTest, CH = 'index/chapters.json';
const theirs = async (path, change) => { const r = await T.host({ op: 'read', path }); const o = JSON.parse(r.text); change(o); o._by = 'Priya'; o._parent = r.fp; return T.host({ op: 'write', path, text: JSON.stringify(o, null, 1) }); };
try {
await wait(500);
// 10. this story has "<!--<script>" in a scene: it opened (this check runs at all), with the words intact
await T.load(['episode:m1']);
ck('a story with <!--<script> in a scene opens, the words intact', /<!--<script>/.test(T.data().details['episode:m1'].scenes.plot[0].text));
// 18. a character renamed to a long name in Devanagari: the save goes through (its file is named by a short fingerprint)
const long = 'गंगापुत्र भीष्म पितामह जी';
const rl = await T.rename('char', 'Mira', long); T.flush(); T.save(); await saved();   // (Mira has files of her own)
ck('a long name in another script: the save goes through' + (rl === true && !T.dirty() && /^Saved /.test(T.status()) ? '' : ' [' + rl + ' / ' + T.status() + ']'), rl === true && !T.dirty() && /^Saved /.test(T.status()));
// 15. Priya moved chapter 8 to the front; I renamed chapter 2 (I did not reorder): my save keeps her order
await theirs(CH, o => { const m8 = o.moments.pop(); o.moments.unshift(m8); });
T.data().moments.find(m => m.id === 'm2').title = 'My renamed two'; T.edit(); T.flush(); T.save();
await until(() => q('#dlgConflicts') || (/^Saved /.test(T.status()) && !T.dirty()), 10000); if (q('#confDone')) q('#confDone').click(); await saved();
const ch = JSON.parse((await T.host({ op: 'read', path: CH })).text).moments.map(m => m.id);
ck('the other writer’s new order of the chapters is kept when I did not reorder them', ch[0] === 'm8' && JSON.parse((await T.host({ op: 'read', path: CH })).text).moments.find(m => m.id === 'm2').title === 'My renamed two');
// 21. a menu from the keyboard: focus goes into it, the arrows move, Escape brings focus back to the button
const fb = q('#viewBtn');   // (the page's View menu)
fb.focus(); fb.click(); await wait(300);
const pop = q('#colPop'), first = document.activeElement;
ck('opening a menu puts the keyboard in it, and the button says it is open', !!pop && pop.contains(first) && fb.getAttribute('aria-expanded') === 'true');
document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await wait(100);
ck('the arrow keys move through the menu', pop.contains(document.activeElement) && document.activeElement !== first);
document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(200);
ck('Escape closes it and puts focus back on its button', !q('#colPop') && document.activeElement === fb && fb.getAttribute('aria-expanded') === 'false');
// 22. the scene board's cards answer Enter; a table row and a cast swatch are in the Tab order
window.__tlMenu('board'); await wait(600);
const card = q('#boardView .bcard');
ck('a board card is in the Tab order, said to be a button', !!card && card.tabIndex === 0 && card.getAttribute('role') === 'button');
const wasOpen = card.classList.contains('open'); card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(400);
const card2 = q('#boardView .bcard[data-sid="' + card.getAttribute('data-sid') + '"]');
ck('Enter on a board card opens it, as a click does', !!card2 && card2.classList.contains('open') !== wasOpen);
window.__tlMenu('board'); await wait(300);
const sw = q('.sw');
ck('a cast colour swatch is in the Tab order', !!sw && sw.tabIndex === 0 && sw.getAttribute('role') === 'button');
} catch (e) { ck('ERROR ' + e.message, false); }
note();
