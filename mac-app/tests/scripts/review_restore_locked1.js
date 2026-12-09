// Review 2026-12-09 mac/web #24 (Mac app): restoring a folder copy while one of the story's folders holds files that cannot be deleted
ck('(the story opened)', true);
note(); window.webkit.messageHandlers.tl.postMessage({ type: 'restoreTest', file: 'data-20260101-120000' }); await wait(3000);
return 'navigated';
