// (after review_lib1.js: the stories screen is drawn again)
try {
await wait(600);
ck('the stories screen is back', qa('.card:not(.new)').length >= 3);
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
