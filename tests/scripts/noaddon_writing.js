// The writing desk add-on taken out (user-additional-features/writing-desk/ missing): its places say to contact the app administrator, and the rest works.
const T = window.__tlTest;
const addonsLine = (Array.from(document.scripts).map(s => s.textContent).join('\n').match(/var ADDONS = (\{[^;]*\});/) || [])[1] || '';
ck('the page is told the writing desk is not installed (and the others are)', addonsLine !== '' && !/"writing-desk"/.test(addonsLine));
const msgOK = () => /The writing desk cannot connect\. Contact the app administrator to get it\./.test((q('#toast') || {}).textContent || '');
window.__tlMenu('writing'); await wait(300);
ck('View ▸ Writing Desk says the writing desk cannot connect, and to contact the app administrator', msgOK());
ck('the chart stays (no writing desk opens)', !document.body.classList.contains('writing') && !q('#writeBar').offsetParent && !q('#chartArea').hidden);
q('#toast') && (q('#toast').textContent = '');
document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', altKey: true, bubbles: true })); await wait(300);
ck('⌥W says so too', msgOK() && !document.body.classList.contains('writing'));
ck('none of the writing desk\'s code is in the page', !Array.from(document.scripts).some(s => /function enterWriting\(/.test(s.textContent)));
q('#toast') && (q('#toast').textContent = '');
history.replaceState(null, '', location.pathname + '?view=writing'); window.dispatchEvent(new PopStateEvent('popstate')); await wait(300);
ck('the ?view=writing address says so too, and the chart stays', msgOK() && !document.body.classList.contains('writing'));
T.data().meta.title = 'Saved without the writing desk'; T.edit(); T.save(); await saved();
ck('saving works as before', /^Saved /.test(T.status()) && !T.dirty());
return JSON.stringify({ checks });
