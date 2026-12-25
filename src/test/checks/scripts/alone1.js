// Item 30: the scene board on its own (its start.sh: SCRIPTORIUM_TOOL=scene-board). It opens on the board; the left menu has only the board and Settings;
// another view's command stays here and says why; a change is undone and saved as in Scriptorium
const T = window.__tlTest;
// ==== on every page
await wait(400);
const places = qa('#railNav [data-place]').map(b => b.getAttribute('data-place'));
ck('it opens on its tool', /\/story\/story\/scenes/.test(location.pathname) && !!q('#boardView') && !q('#boardView').hidden);
ck('the left menu has only that tool (no Home, no other view)', places.join(',') === 'scenes');
ck('and Settings, with Site Settings in it', !!q('#settingsBtn') && !q('#settingsBtn').hidden);
q('#settingsBtn').click(); await wait(100);
ck('(Settings opens its menu)', qa('#railMenu .rm-item').some(b => /^Site Settings/.test(b.textContent)));
q('#settingsBtn').click(); await wait(100);
const here = location.href;
window.__tlMenu('chart'); await wait(1500);
ck('another view\'s command stays on the tool, and says why', location.href === here && /runs here/.test(document.body.textContent));
const was = T.data().meta.title;
T.data().meta.title = 'Changed alone'; T.edit(); T.flush();
window.__tlMenu('undo'); await wait(300);
ck('Undo works', T.data().meta.title === was);
T.data().meta.title = 'Saved alone'; T.edit(); T.flush(); T.save();
ck('Save works', await saved());
