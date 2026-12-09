// The connections page add-on taken out (user-additional-features/connections/ missing): its places say to contact the app administrator, and the rest works.
const T = window.__tlTest;
const addonsLine = (Array.from(document.scripts).map(s => s.textContent).join('\n').match(/var ADDONS = (\{[^;]*\});/) || [])[1] || '';
ck('the page is told the connections page is not installed (and the others are)', addonsLine !== '' && !/"connections"/.test(addonsLine));
const msgOK = () => /The connections page cannot connect\. Contact the app administrator to get it\./.test((q('#toast') || {}).textContent || '');
q('#relBtn').hidden = false; q('#relBtn').click(); await wait(300);
ck('The Relationships button says the connections page cannot connect, and to contact the app administrator', msgOK());
ck('the chart stays (no empty board, no switch)', !document.body.classList.contains('rel') && q('#relView').hidden && !q('#chartArea').hidden);
q('#toast') && (q('#toast').textContent = '');
q('#viewBtn').click(); await wait(200);
const item = qa('[role=menuitem], .pop button, .menu button').find(b => /^Connections/.test(b.textContent.trim()));
ck('the View menu still offers Connections', !!item);
if (item) item.click(); await wait(300);
ck('the View menu says so too', msgOK() && !document.body.classList.contains('rel'));
ck('none of the connections page\'s code is in the page', !Array.from(document.scripts).some(s => /function buildRel\(/.test(s.textContent)));
T.data().meta.title = 'Saved without the connections page'; T.edit(); T.save(); await saved();
ck('saving works as before', /^Saved /.test(T.status()) && !T.dirty());
return JSON.stringify({ checks });
