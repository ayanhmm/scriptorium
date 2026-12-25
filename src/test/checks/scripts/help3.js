// The "?" button, the text boxes, the keys and the cards' covers on the stories screen, 2026-12-25
const at = n => new URLSearchParams(location.search).get(n), pop = () => q('#helpPop');
try {
await until(() => qa('.card').length > 1);
const hb = q('#topbar .help-i'); hb.click(); await wait(50); ck('Home has a ? that says what it is for', pop() && /Your stories/.test(pop().textContent) && /Take the tour/.test(pop().textContent)); hb.click();
ck('every story has a cover with its letter', qa('.card:not(.new)').every(c => c.querySelector('.cover .ini').textContent === c.querySelector('h2').textContent.trim()[0].toUpperCase()));
const press = o => document.body.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ bubbles: true, cancelable: true }, o)));
press({ code: 'KeyN', key: 'n', metaKey: /Mac/.test(navigator.platform), ctrlKey: !/Mac/.test(navigator.platform) }); await wait(150); ck('its key starts a new story', q('#dlg').open && at('popup') === 'new_story');
const eh = q('#demoRow .help-i'); eh.click(); await wait(50); ck('the ? in a window does not tick the box beside it', !!pop() && q('#dlgDemo').checked === false); q('#dlg').close(); await wait(100);
ck('it closes with its window', !pop() || !pop().offsetWidth);
await openSite('appearance'); siteButton('boxes', 'Side bar').click(); await wait(30); ck('the text boxes are chosen here too', document.documentElement.getAttribute('data-boxes') === 'bar'); siteButton('boxes', 'Quiet mix').click();
q('#dlgSettings [data-group="flags"]').click(); await until(() => q('[data-flag]')); ck('and the feature flags', qa('[data-flag]').length === 8); q('#dlgSettings').close();
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
