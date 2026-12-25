const T = window.__tlTest;
const shown = () => { const b = q('#capBtn'); return !!(b && b.offsetParent !== null && b.getBoundingClientRect().height > 0); };

// ==== on every page
await wait(300);
ck('Legend and help shows on the timeline chart', shown());
ck('the chart is /chart', T.viewKey() === 'chart' && /\/chart$/.test(T.viewHref('chart')));
await goMenu('board');
// ==== next page
ck('it is hidden on the scenes board', !shown());
ck('the scenes board is /scenes', T.viewKey() === 'scenes' && /\/scenes$/.test(T.viewHref('scenes')));
await goMenu('board');
// ==== next page
ck('it comes back on the chart', shown());
await goMenu('table');
// ==== next page
ck('it is hidden in the table view', !shown());
ck('the table is /table', T.viewKey() === 'table');
await goMenu('table');
// ==== next page
ck('it comes back on the chart after the table', shown());
await goTo('connections');
// ==== next page
ck('it is hidden on the connections view', !shown());
ck('connections is /connections', T.viewKey() === 'connections');
await goTo('chart');
// ==== next page
ck('it comes back after connections', shown());
await goMenu('writing');
// ==== next page
ck('it is hidden on the writing desk', !shown());
ck('the writing desk is /writing', T.viewKey() === 'writing');
await goMenu('writing');
// ==== next page
ck('it comes back after the writing desk', shown());
note();
