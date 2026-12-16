// Review 2026-12-09 mac/web #26, #41 (Mac app): renaming a story in one file with 60 whole backups keeps 60; copying a story that holds a shortcut says why
await wait(600);
ck('(the stories screen is up)', qa('.card:not(.new)').length >= 2);
note();
window.webkit.messageHandlers.tl.postMessage({ type: 'rename', folder: 'old', title: 'Old renamed' });
window.webkit.messageHandlers.tl.postMessage({ type: 'duplicate', folder: 'linked' });
await wait(3000);
return 'navigated';
