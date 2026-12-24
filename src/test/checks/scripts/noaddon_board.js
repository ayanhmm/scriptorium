// The scene board add-on taken out (user-additional-features/scene-board/ missing): its places say to contact the app administrator, and the rest works.
const T = window.__tlTest;
const addonsLine = (Array.from(document.scripts).map(s => s.textContent).join('\n').match(/var ADDONS = (\{[^;]*\});/) || [])[1] || '';
ck('the page is told the scene board is not installed (and the others are)', addonsLine !== '' && !/"scene-board"/.test(addonsLine));
const msgOK = () => /The scene board cannot connect\. Contact the app administrator to get it\./.test((q('#toast') || {}).textContent || '');
window.__tlMenu('board'); await wait(300);
ck('View ▸ Scene Board says the scene board cannot connect, and to contact the app administrator', msgOK());
ck('the chart stays (no empty board, no switch)', !document.body.classList.contains('board') && q('#boardView').hidden && !q('#chartArea').hidden);
q('#toast') && (q('#toast').textContent = '');
document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ', key: 'j', altKey: true, bubbles: true })); await wait(300);
ck('⌥J says so too', msgOK() && !document.body.classList.contains('board'));
ck('none of the board\'s code is in the page', typeof window.buildBoard === 'undefined' && !Array.from(document.scripts).some(s => /function buildBoard\(/.test(s.textContent)));
T.data().meta.title = 'Saved without the scene board'; T.edit(); T.save(); await saved();
ck('saving works as before', /^Saved /.test(T.status()) && !T.dirty());
return JSON.stringify({ checks });
