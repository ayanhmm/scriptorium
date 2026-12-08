// (after old_fix_lib1.js) a copy of the story kept in pieces, from the stories screen (checked on disk)
await wait(500);
window.webkit.messageHandlers.tl.postMessage({ type: 'duplicate', folder: 'split' }); await wait(3000);
return 'navigated';
