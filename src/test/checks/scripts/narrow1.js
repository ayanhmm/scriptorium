// A phone (375 wide; page_test.py's SIZE): the side panels lie over the view, nothing runs out of the window, the error box can be read whole, the writing desk has room
const T = window.__tlTest, box = s => q(s).getBoundingClientRect(), fits = () => innerWidth === 375 && document.documentElement.scrollWidth <= 375, on = s => !!q(s) && box(s).width > 0;
const here = v => location.pathname.replace(/\/[^/]*$/, '/' + v), who = () => 'char.' + T.data().entities[0].id;
// ==== on every page
await wait(600);
ck('Cast starts folded, so the chart has most of the width', q('#side').classList.contains('collapsed') && box('#chartArea').width > 220 && fits());
ck('the chart\'s buttons are all inside the window', qa('#chartTools > *').every(e => { const r = e.getBoundingClientRect(); return r.left >= 72 && r.right <= 375; }));
const w = box('#chartArea').width; q('#side .ph').click(); await wait(200);
ck('opened, Cast lies over the chart and stays in the window', !q('#side').classList.contains('collapsed') && box('#side').width >= 200 && box('#side').right <= 375 && box('#chartArea').width >= w && fits());
q('#side .ph').click(); await wait(100);
T.toast('A notice long enough to need more than one line on a phone, as many of them do.'); await wait(50);
ck('a passing notice has the width it needs', box('#toast').width > 250 && box('#toast').left >= 72 && box('#toast').right <= 375);
await leave(() => { location.href = here('chart') + '?open=' + encodeURIComponent(who()); });
// ==== next page
await until(() => on('#detail'));
ck('the details panel takes the whole width beside the left menu', box('#detail').left === 72 && box('#detail').right === 375 && fits());
T.errors.show('A long reason, long enough to need more than one line on a phone.'); await until(() => on('#errbox'));
ck('the error box is whole', box('#errbox').left >= 0 && box('#errbox').right <= 375 && fits());
await leave(() => { location.href = here('writing'); });
// ==== next page
await until(() => on('#dBody'));
ck('the writing desk has room for the text', box('#dBody').width > 220 && qa('#dBody .rte, #dBody .rich').some(e => e.getBoundingClientRect().width > 150) && fits());
ck('Done writing is in reach', box('#wrExit').left >= 72 && box('#wrExit').right <= 375);
q('#pScene .ph').click(); await wait(200);
ck('Scene settings lie over the page', box('#pScene').width >= 200 && box('#pScene').right <= 375 && box('#dBody').width > 220);
q('#pScene .ph').click(); q('#wrSide').hidden = false;
ck('the notes and links lie over the page, whole', box('#wrSide').left === 72 && box('#wrSide').right === 375 && fits());
await leave(() => { location.href = here('table'); });
// ==== next page
await until(() => on('table.view td'));
ck('the table slides sideways instead of breaking its words', box('table.view td:last-child').width >= 250 && q('#tableView').scrollWidth > q('#tableView').clientWidth && fits());
await leave(() => { location.href = here('map'); });
// ==== next page
await until(() => on('.mside'));
ck('the map\'s panel sits under the map, inside the window', box('.mside').top >= box('.mboard').bottom && box('.mside').left >= 72 && box('.mside').right <= 375 && fits());
note();
return JSON.stringify({ checks });
