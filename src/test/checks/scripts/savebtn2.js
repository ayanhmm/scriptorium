// What is saved is said by the Save button alone (2026-12-26): nothing in the top bar; the time under the picture; See changes opens the review
const T = window.__tlTest, b = () => q('#saveBtn'), r = () => q('#reviewBtn');
await wait(400);
T.data().meta.title = 'Kept once'; T.edit(); T.flush(); T.save(); await saved();   // (a story's very first save writes everything, so there is no list yet)
ck('the top bar says nothing about saving', !q('#bar #saveState') && !/Saved|Unsaved/.test(q('#bar').textContent));
ck('with everything saved the button says so on hover, and See changes is away', /Everything is saved/.test(b().title) && r().hidden);
T.data().meta.title = 'A new title'; T.edit(); T.flush(); await wait(100);
ck('an unsaved change: Save, what it does on hover, and See changes above it', q('.save-txt').textContent === 'Save' && /^Save your changes/.test(b().title) && !r().hidden && r().getBoundingClientRect().bottom <= b().getBoundingClientRect().top + 1);
r().click(); await wait(200); ck('See changes opens the review', q('#dlgReview').open && /A new title/.test(q('#dlgReview').textContent)); q('#dlgReview').close(); await wait(50);
const F0 = window.fetch; window.fetch = (u, o) => /\/save$/.test(String(u)) ? Promise.resolve(new Response(JSON.stringify({ ok: false, error: 'the disk is full' }))) : F0(u, o);
b().click(); await until(() => b().getAttribute('data-state') === 'failed'); window.fetch = F0;
ck('a save that fails: the button says why on hover, and can be pressed again', /NOT SAVED: the disk is full.*try again/.test(b().title) && !b().disabled);
b().click(); ck('while it saves the button says so', b().getAttribute('data-state') === 'busy' && q('.save-txt').textContent === 'Saving…' && b().disabled);
await saved(); await wait(50);
ck('then the time of the save is under its picture, and in full on hover', /^\d\d:\d\d$/.test(q('.save-at').textContent) && q('.save-at').offsetWidth > 0 && /^Saved \d\d:\d\d:\d\d\. Everything is saved/.test(b().title) && r().hidden);
note();
return JSON.stringify({ checks });
