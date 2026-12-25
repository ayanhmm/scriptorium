// The AI agents add-on taken out (user-additional-features/ai-agents/ missing): its places say to contact the app administrator, and the rest works.
const T = window.__tlTest;
const addonsLine = (Array.from(document.scripts).map(s => s.textContent).join('\n').match(/var ADDONS = (\{[^;]*\});/) || [])[1] || '';
ck('the page is told AI agents are not installed (and the others are)', addonsLine !== '' && !/"ai-agents"/.test(addonsLine) && /"timeline-chart"/.test(addonsLine));
const msgOK = () => /AI agents cannot connect\. Contact the app administrator to get it\./.test((q('#toast') || {}).textContent || '');
window.__tlMenu('suggestions'); await wait(300);
ck('File ▸ Import ▸ Import Agent Suggestions… says AI agents cannot connect, and to contact the app administrator', msgOK() && !q('dialog[open]'));
q('#capBtn').click(); await wait(200);
const aiTab = qa('#dlgHelp .helptabs button').find(b => /For AI agents/.test(b.textContent));
if (aiTab) aiTab.click(); await wait(200);
ck('Legend and help ▸ For AI agents says so too, with no guide to copy', /AI agents cannot connect\. Contact the app administrator to get it\./.test(q('#dlgHelp').textContent) && !q('#aiCopy'));
q('#dlgHelp').close();
const r = await fetch('/api/call/story', { method: 'POST', headers: { 'X-TL': '1' }, body: JSON.stringify({ op: 'suggestions' }) }).then(x => x.json()).catch(() => ({}));
ck('the server answers no suggestion request without it', r.ok === false && r.error === 'Unknown request.');
ck('none of the AI agents add-on\'s code is in the page', !Array.from(document.scripts).some(s => /function openSuggestionSet\(|function sugUnits\(/.test(s.textContent)));
T.data().meta.title = 'Saved without the AI agents add-on'; T.edit(); T.save(); await saved();
ck('saving works as before', /^Saved /.test(T.status()) && !T.dirty());
return JSON.stringify({ checks });
