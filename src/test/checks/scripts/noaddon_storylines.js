// The storylines add-on taken out (user-additional-features/storylines/ missing): its places say to contact the app administrator, and the rest works.
const T = window.__tlTest;
const addonsLine = (Array.from(document.scripts).map(s => s.textContent).join('\n').match(/var ADDONS = (\{[^;]*\});/) || [])[1] || '';
ck('the page is told storylines are not installed (and the others are)', addonsLine !== '' && !/"storylines"/.test(addonsLine) && /"timeline-chart"/.test(addonsLine));
const msgOK = () => /Storylines cannot connect\. Contact the app administrator to get it\./.test((q('#toast') || {}).textContent || '');
ck('the story still has its storylines (nothing is taken out of it)', (T.data().plotlines || []).length > 0);
q('#toolsBtn').click(); await wait(200);
const item = qa('.pop button, [role=menuitem]').find(b => /^Storylines…/.test(b.textContent.trim()));
ck('Elements still offers Storylines…', !!item);
if (item) item.click(); await wait(300);
ck('Elements ▸ Storylines… says storylines cannot connect, and to contact the app administrator', msgOK() && !(q('#dlgPlotlines') || {}).open);
ck('Filters has no storyline section', !qa('#filters *').some(e => /Storylines: show only/.test(e.getAttribute('title') || '')));
ck('none of the storylines add-on\'s code is in the page', !Array.from(document.scripts).some(s => /function openPlotPicker\(|function fillPlotlines\(/.test(s.textContent)));
T.data().meta.title = 'Saved without the storylines add-on'; T.edit(); T.save(); await saved();
ck('saving works as before, and keeps the storylines', /^Saved /.test(T.status()) && !T.dirty() && (T.data().plotlines || []).length > 0);
return JSON.stringify({ checks });
