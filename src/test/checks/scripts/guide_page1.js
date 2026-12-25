// Item 9: the user's guide, /guide: from a story's Settings menu, its parts, search and links, Back keeps unsaved edits, and the "?" leads there. Runs once per page.
const V = Number(sessionStorage.getItem('gp') || 0), say = n => 'step ' + (V + 1) + ': ' + n;
const step = () => sessionStorage.setItem('gp', String(V + 1));
await wait(600);
if (V === 0) {   // a story, with an edit not saved yet
  const T = window.__tlTest;
  T.data().moments[0].title = 'Renamed before the guide'; T.edit(); T.flush();
  ck(say('the story has an unsaved edit'), T.dirty());
  q('#settingsBtn').click(); await wait(120);
  const g = qa('#railMenu .rm-item').find(b => b.textContent === 'Guide');
  ck(say("the left menu's Settings has the guide"), !!g);
  step(); await leave(() => g.click());
} else if (V === 1) {   // the guide, opened from the chart
  ck(say('the guide opens on the part about the view it came from, and knows where it came from'), location.pathname === '/guide/02-the-chart' && new URLSearchParams(location.search).get('back') === '/story/story/chart');
  ck(say('the part is shown with its title, and the tab says it'), q('#guidePart h2').textContent === 'The chart: placing people' && /^The chart: placing people · Guide · /.test(document.title));
  ck(say('every part is listed, the one shown marked'), qa('#guideParts a').length >= 10 && q('#guideParts a.on').getAttribute('data-part') === '02-the-chart' && q('#guideParts a.on').getAttribute('aria-current') === 'page');
  ck(say("the part's picture is the guide's own"), qa('#guidePart img').some(i => i.getAttribute('src') === '/guide/pictures/chart.webp'));
  ck(say('the skip link comes first and goes to the guide'), document.body.firstElementChild.className === 'skip-link');
  q('.skip-link').click(); ck(say('and puts the focus there'), document.activeElement === q('#guide'));
  const f = q('#guideFind'); f.value = 'autosave'; f.dispatchEvent(new Event('input')); await wait(50);
  ck(say('the search lists only the parts that have the words, each with the line that has them'), qa('#guideParts a').length >= 1 && qa('#guideParts a').length < 10 && qa('.gd-found').every(s => /autosave/i.test(s.textContent)));
  f.value = ''; f.dispatchEvent(new Event('input')); await wait(50);
  const before = location.href, link = qa('#guidePart a[data-part]')[0] || qa('#guideParts a')[0];
  const to = link.getAttribute('data-part'); link.click(); await wait(100);
  ck(say('a link to another part shows it in place, and the address follows (Back still leaves the guide)'), q('#guideParts a.on').getAttribute('data-part') === to && location.pathname === '/guide/' + to && location.href !== before && new URLSearchParams(location.search).get('back') === '/story/story/chart');
  ck(say('the back link goes to the story'), q('#backLink').getAttribute('href') === '/story/story/chart' && /story/.test(q('#backLink').textContent));
  step(); await leave(() => q('#backLink').click());
} else if (V === 2) {   // the story again: the edit is still there
  const T = window.__tlTest; await until(() => T && T.data().moments.length);
  ck(say('Back from the guide keeps the unsaved edit, still unsaved'), T.data().moments[0].title === 'Renamed before the guide' && T.dirty());
  q('#capBtn').click(); await wait(150);
  const g = q('#helpPop .help-guide');
  ck(say('a "?" leads on to the guide'), !!g && /guide/i.test(g.textContent));
  step(); await leave(() => g.click());
} else {
  ck(say('from the "?", the guide opens on that view\'s part'), location.pathname === '/guide/02-the-chart' && !q('#helpPop'));
  const hb = q('#guide .help-i'); hb.click(); await wait(150);
  ck(say('on the guide itself a "?" has no link to the guide'), !!q('#helpPop') && !q('#helpPop .help-guide'));
  note();
}
