// Review 2026-12-09 mac/web #38 (Mac app): a new story titled "Agent suggestions"
await wait(500);
ck('(the stories screen is up)', qa('.card:not(.new)').length >= 1);
note();
window.webkit.messageHandlers.tl.postMessage({ type: 'new', title: 'Agent suggestions' });
await wait(3000);
return 'navigated';
