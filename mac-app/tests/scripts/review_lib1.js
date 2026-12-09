// Review 2026-12-09 #5, #4, #21 on the stories screen (Mac app): rename, copy and delete wait for a save in progress; rename writes nothing through a shortcut;
// a story folder that is a shortcut is not a story
const titles = () => qa('.card:not(.new) h2').map(e => e.textContent);
try {
await wait(600);
ck('#21 a story folder that is a shortcut is not listed (the story it points at is listed once)', titles().filter(t => t === 'Fine').length === 1);
} catch (e) { ck('ERROR ' + e.message, false); }
note();
const post = m => window.webkit.messageHandlers.tl.postMessage(m);
post({ type: 'rename', folder: 'busy', title: 'Busy renamed' });
post({ type: 'duplicate', folder: 'busy' });
post({ type: 'delete', folder: 'busy' });
post({ type: 'rename', folder: 'linked-versions', title: 'Linked renamed' });
post({ type: 'rename', folder: 'plain', title: 'Plain renamed' });   // (a control: nobody is saving it)
await wait(3000);
return 'navigated';
