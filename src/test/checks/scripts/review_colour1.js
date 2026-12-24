// Review 2026-12-09 mac/web #10: a story that opens unvalidated (it fails a check) still never puts an unchecked arc or mini-icon colour into a style
try {
await wait(800);
const bad = qa('[style]').filter(el => /url\(/.test(el.getAttribute('style')));
ck('(the story opened, with its arcs drawn)', qa('svg').length > 0);
ck('#10 no element carries the story\'s cursor:url(…) colour in its style', bad.length === 0);
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
