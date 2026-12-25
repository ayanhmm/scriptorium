// The timeline chart add-on taken out (user-additional-features/timeline-chart/ missing): its place says to contact the app administrator, and the rest works.
const T = window.__tlTest;
// ==== on every page
const addonsLine = (Array.from(document.scripts).map(s => s.textContent).join('\n').match(/var ADDONS = (\{[^;]*\});/) || [])[1] || '';
ck('the page is told the timeline chart is not installed (and the others are)', addonsLine !== '' && !/"timeline-chart"/.test(addonsLine) && /"storylines"/.test(addonsLine));
ck('the page opened (nothing in it needs the chart to load)', !!T && !!q('#saveBtn'));
ck('the chart\'s place says the timeline chart cannot connect, and to contact the app administrator', !q('#empty').hidden && /The timeline chart cannot connect/.test(q('#empty').textContent) && /Contact the app administrator to get it\./.test(q('#empty').textContent));
ck('nothing is drawn on the chart', !q('#chart [data-ent]'));
ck('none of the chart\'s drawing code is in the page', !Array.from(document.scripts).some(s => /function renderChart\(|function showChapterTip\(/.test(s.textContent)));
await goMenu('table');
// ==== next page
ck('the Table view still shows who is where in each chapter', document.body.classList.contains('table') || !q('#tableView').hidden);
ck('the Table view lists the story\'s people', /Mira/.test((q('#tableView') || document.body).textContent));
await goMenu('table');
// ==== next page
T.openTab('char', 'Mira', 'premise'); await wait(300);
ck('the details panel still opens with its text', !q('#detail').hidden && /niece/.test(q('#dBody').textContent));
T.data().meta.title = 'Saved without the timeline chart'; T.edit(); T.save(); await saved();
ck('saving works as before', /^Saved /.test(T.status()) && !T.dirty());
return JSON.stringify({ checks });
