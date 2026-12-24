// Review 2026-12-24, seen by hand: the map fits its window with its side panel, its styles stay its own, the chart's Editing strip stays with the chart
const T = window.__tlTest;
const pop = t => qa('#colPop .mi').find(x => x.textContent.indexOf(t) >= 0);
const view = async t => { q('#viewBtn').click(); await wait(150); pop(t).click(); await wait(300); };
try {
await wait(500);
q('#viewBtn').click(); await wait(150);
const line = q('#colPop .msep').getBoundingClientRect(); ck('the line between menu entries is a line across the menu', line.width > 100 && line.height <= 2);
q('#viewBtn').click(); await wait(100); if (q('#colPop .mi')) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(100); }
window.__tlMenu('edit'); await wait(200); ck('(Edit is on, and its strip shows on the chart)', !q('#pEdit').hidden);
for (const v of ['Scene Board', 'Connections', 'Table View', 'Map']) { await view(v); ck('the chart\'s Editing strip does not show on: ' + v, q('#pEdit').hidden); }
window.prompt = () => 'Realm'; const pk = q('#mapView .mpick'); pk.value = '__new'; pk.dispatchEvent(new Event('change')); await until(() => q('#mapView .msvg'), 3000);
const side = q('#mapView .mside').getBoundingClientRect(); ck('a new map shows whole, with its side panel in the window', side.right <= innerWidth && q('#mapView .msvg').getBoundingClientRect().right <= side.left);
T.data().maps[0].shapes.push({ id: 's1', l: 'land', k: 'path', p: [[100, 100], [400, 300], [100, 600]], fill: '#a8c98a', stroke: '#3f7fbf', sw: 4, st: 'river' }); T.edit(); T.flush(); await wait(200);
const names = Array.from(qa('#mapView .mshape[data-id="s1"] path')).map(p => p.getAttribute('class')).filter(Boolean);
const hover = Array.from(document.styleSheets).flatMap(s => Array.from(s.cssRules)).filter(r => r.selectorText && /:hover/.test(r.selectorText) && r.style.fill).map(r => r.selectorText).join(' ');
ck('pointing at a river does not fill it (its style name is the map\'s own)', names.length === 1 && hover.indexOf('.' + names[0]) < 0);
await view('Timeline Chart'); ck('back on the chart, the Editing strip shows again', !q('#pEdit').hidden);
const bar = q('#bar'); bar.style.width = '700px'; await wait(100);
ck('in a narrow window every button of the top bar can be reached', qa('#bar button').filter(b => b.offsetWidth).every(b => b.getBoundingClientRect().right <= bar.getBoundingClientRect().right + 1));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
