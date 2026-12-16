// Maps add-on, step 5 (2026-12-09): Journeys: a chapter slider; every character the chart shows is a dot at their location's pin in that chapter; stepping
// on, they travel along a road drawn from one pin to the other (or straight); who is shown follows the chart (hiding someone in Cast takes their dot away)
const T = window.__tlTest;
const dots = () => qa('#mapView .mjourney .mdot');
const dot = id => q('#mapView .mjourney .mdot[data-ent="' + id + '"]');
try {
await wait(400);
q('#viewBtn').click(); await wait(150);
qa('#colPop .mi, #colPop button, #colPop [role=menuitem]').find(x => /Map/.test(x.textContent) && !/Timeline/.test(x.textContent)).click(); await wait(300);
q('#mapView .mtab[data-tab="journeys"]').click(); await wait(150);
const sl = q('#mapView .mslider');
ck('Journeys shows a chapter slider under the map', !!sl && Number(sl.max) === 7);
sl.value = '1'; sl.dispatchEvent(new Event('input')); await wait(100);
ck('the slider names the chapter, and how many are on this map', /^2\. /.test(q('#mapView .mchap').textContent) && /on this map/.test(q('#mapView .mchap').textContent));
const m0 = dot('Mira');
const r = Number(T.data().maps[0].w) / 160 * 2.2 + 1;   // (several at one place are spread round its pin)
ck('in chapter 2 Mira is a dot at the harbour\'s pin', !!m0 && Math.hypot(Number(m0.getAttribute('cx')) - 160, Number(m0.getAttribute('cy')) - 500) <= r);
ck('each dot is a character, named on hover', dots().length > 0 && dots().every(d => !!d.getAttribute('data-ent') && /·/.test(d.querySelector('title').textContent)));
// ▶▏: chapter 3, Mira goes to the salt road, along the road drawn between the two pins (it bends far north of the straight way)
q('#mapView .mjour button[aria-label="The chapter after"]').click();
await wait(450);
const mid = dot('Mira'), my = Number(mid.getAttribute('cy'));
ck('on the way she follows the road between the two pins, not a straight line', my < 380);
await wait(900);
const end = dot('Mira');
ck('and arrives at the salt road\'s pin', Math.hypot(Number(end.getAttribute('cx')) - 1440, Number(end.getAttribute('cy')) - 500) <= r);
// who is shown follows the chart: hide Mira in Cast (shown -> blacked out -> hidden)
const vb = q('#side .crow button.vis[aria-label^="Mira:"]'); vb.click(); await wait(150); q('#side .crow button.vis[aria-label^="Mira:"]').click(); await wait(250);
ck('hiding Mira in Cast takes her dot off the map', !dot('Mira') && dots().length > 0);
// play runs through the chapters
q('#mapView .mjour button[aria-label="Play the chapters"]').click(); await wait(1700);
ck('▶ plays on through the chapters', Number(q('#mapView .mslider').value) >= 3);
q('#mapView .mjour .mplay').click(); await wait(100);
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
