// (after review_trim1.js)
await wait(600);
ck('the stories screen is back', qa('.card:not(.new)').length >= 2);
note();
return JSON.stringify({ checks });
