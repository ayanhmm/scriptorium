// The writing desk on its own, with a story that has no scenes yet: it stays (it used to go to the chart, which led back here, without end), says so, and starts the first scene
const T = window.__tlTest;
// ==== on every page
await wait(1500);
ck('it stays on the desk and says there is no scene yet', /\/writing$/.test(location.pathname) && !!q('#aloneEmpty') && /Add a scene/.test(q('#aloneEmpty h2').textContent) && performance.now() > 1400);
q('#aloneEmpty button').click(); await wait(500);
ck('its button starts the first scene, on the desk', !q('#aloneEmpty') && document.body.classList.contains('writing') && /Scene 1/.test(q('#wrScene').textContent));
ck('as an edit not saved yet, in the address', T.dirty() && /scene=/.test(location.search));
note();
return JSON.stringify({ checks });
