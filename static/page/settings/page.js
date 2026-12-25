/* ---------- the page /settings: ?part=saving (the category that is open), ?back=/story/… (where it was opened from) ---------- */
var SERVER = true, LIB = window.__LIB, asked = new URLSearchParams(location.search);
var back = /^\/story\/[^\\]*$/.test(asked.get('back') || '') ? asked.get('back') : '/';   // only ever a page of a story here, or Home
SITE = { server: true, root: LIB.root, writer: LIB.writer, threads: showThreads, setTheme: keepMode,
  here: function () { return location.pathname + location.search; }, leave: function (to) { SITE.going = true; location.href = to; },
  autosave: function () { return Number(siteChoice('autosave')) || 0; }, setAutosave: function (n) { siteChoice('autosave', String(n)); },
  part: function (group) {
    var u = new URL(location.href); u.searchParams.set('part', group);
    if (u.href !== location.href) history.replaceState(history.state, '', u.pathname + u.search);
  } };
$('#backLink').href = back;
if (back !== '/') $('#backLink span').textContent = 'Back to your story';
document.title = 'Site Settings · ' + LIB.name;
settingsParts(h('h1', { text: 'Site Settings' })).forEach(function (e) { $('#siteSettings').appendChild(e); });
buildSideMenu([[{ key: 'home', name: 'Home', title: 'Home: all your stories', img: '/icon-192.png', href: '/' }]]);
$('#settingsBtn').addEventListener('click', function () { openRailMenu(this, 'Settings', settingsMenu()); });
wireShortcuts('settings', function (cmd) { if (cmd === 'helpbuttons') showHelpButtons(siteChoice('help') === 'off'); else if (cmd === 'hovernames') showHoverNames(siteChoice('hover') === 'off'); else return false; drawSettings(); });
openSettings(asked.get('part'));
/* The story it was opened from may have edits not saved yet. They wait for its page in this tab, so closing the tab asks first; going back to the story does not. */
(function () {
  var wait = false, going = false; try { wait = back !== '/' && sessionStorage.getItem('scriptorium:unsaved') === '1'; } catch (e) {}
  if (!wait) return;
  $('#backLink').addEventListener('click', function (ev) { going = plainClick(ev); });
  window.addEventListener('beforeunload', function (ev) { if (!going && !SITE.going) { ev.preventDefault(); ev.returnValue = ''; } });
  if (!history.state) history.pushState({ settings: true }, '');   // the browser's own Back comes here first, so that it need not ask either
  window.addEventListener('popstate', function () { going = true; location.replace(back); });
})();
