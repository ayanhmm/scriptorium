// The error box on a story's page (item 6, 2026-12-25): a failure shows a red box under the top bar, the same one twice is counted, Copy full error
// holds no secret and no story text, × closes it, it waits while hovered, and "Scriptorium isn't answering" stays until the server answers again.
// ==== on every page
await until(() => window.__tlTest && q('#bar'));
const E = window.__tlTest.errors, box = () => q('#errbox'), items = () => qa('#errbox .eb-item:not(.eb-down)');
E.box().seconds = 2; E.box().after = 1;   // (shorter, so the check is quick)
E.show('The story could not be saved: the disk is full.', { method: 'POST', path: '/api/stories/story/save?k=SECRET', status: 500, answer: JSON.stringify({ error: 'the disk is full', text: 'Words of the story' }) });
await wait(50);
ck('a failure shows the red box under the top bar, for screen readers', box() && !box().hidden && box().getAttribute('role') === 'alert' && box().getBoundingClientRect().top >= q('#bar').getBoundingClientRect().bottom);
ck('it is red', /rgb\((1[5-9]\d|2\d\d), /.test(getComputedStyle(box()).borderTopColor));
E.show('The story could not be saved: the disk is full.', {}); await wait(50);
ck('the same error again is shown once, with a count', items().length === 1 && /×2/.test(box().textContent));
let copied = ''; navigator.clipboard.writeText = t => { copied = t; return Promise.resolve(); };
q('#errbox .eb-copy').click(); await wait(50);
ck('Copy full error copies the request, the status, the answer, the time and the page', /Request: POST \/api\/stories\/story\/save/.test(copied) && /Status: 500/.test(copied) && /Answer: the disk is full/.test(copied) && /Time: /.test(copied) && /Page: \/story\//.test(copied));
ck('but never the secret or the story text', copied.indexOf('SECRET') < 0 && copied.indexOf('Words of the story') < 0 && copied.indexOf(document.cookie || 'no cookie') < 0);
ck('it is the width of a phone at most', box().getBoundingClientRect().width <= innerWidth - 16);
box().dispatchEvent(new MouseEvent('mouseenter')); await wait(2600);
ck('it waits while the pointer is on it', !box().hidden);
box().dispatchEvent(new MouseEvent('mouseleave')); await wait(1300);
ck('and goes after the pointer leaves', box().hidden);
E.show('Another failure.'); await wait(50); q('#errbox .eb-x').click(); await wait(50);
ck('× closes it', box().hidden);
E.show('Goes by itself.'); await wait(2400); ck('it goes by itself', box().hidden);
document.documentElement.setAttribute('data-theme', 'dark'); E.show('In the dark.'); await wait(50);
const darkBg = getComputedStyle(box()).backgroundColor; document.documentElement.setAttribute('data-theme', 'light'); await wait(30);
ck('light and dark each have their own', darkBg !== getComputedStyle(box()).backgroundColor);
q('#errbox .eb-x').click();
// not answering: every request fails until the server is back
const realFetch = window.fetch; window.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
const ans = await E.ask('/files/index/story.json');
ck('a request that cannot reach the server is still answered', ans && ans.ok === false);
await wait(50);
ck('"Scriptorium isn’t answering" shows', !box().hidden && /isn’t answering/.test(q('#errbox .eb-down').textContent));
await wait(3000); ck('and stays', !box().hidden && !!q('#errbox .eb-down'));
window.fetch = realFetch; await until(() => box().hidden, 9000);
ck('it goes once the server answers again', box().hidden);
note();
return JSON.stringify({ checks });
