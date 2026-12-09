// (after review_reserved1.js: the new story opened)
await wait(500);
ck('the new story opened', !!window.__tlTest);
note();
return JSON.stringify({ checks });
