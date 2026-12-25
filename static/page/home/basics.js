/* ---------- what Home and Site Settings (static/home.html, static/settings.html) both need: the two helpers the shell's scripts ask for, light or dark, the threads, the Settings menu ---------- */
function $(s) { return document.querySelector(s); }
function h(tag, attrs, kids) {
  var n = document.createElement(tag);
  for (var k in (attrs || {})) {
    if (k === 'text') n.textContent = attrs[k];
    else n.setAttribute(k, attrs[k]);
  } (kids || []).forEach(function (c) { n.appendChild(c); });
  return n;
}
function keepMode(mode) { siteChoice('theme', mode); if (/^(light|dark)$/.test(mode)) document.documentElement.setAttribute('data-theme', mode); else document.documentElement.removeAttribute('data-theme'); }
function showThreads() { document.documentElement.setAttribute('data-threads', siteChoice('threads')); }
function settingsMenu() { return [['settings', 'Site Settings…', openSettings], ['search', 'Go to anything…', openQuick], ['keyboard', 'Shortcuts…', function () { openSettings('shortcuts'); }], ['help', 'Guide', function () { openGuide(); }], null, ['tour', 'Take the tour', '/homepage']]; }
if (/^(light|dark)$/.test(siteChoice('theme'))) document.documentElement.setAttribute('data-theme', siteChoice('theme'));
showThreads();
setTimeout(function () {   // the threads end drawn even where the browser held the drawing back (a window out of sight)
  Array.prototype.forEach.call(document.querySelectorAll('.bgthreads path'), function (p) { p.style.animation = 'none'; p.style.strokeDashoffset = '0'; });
}, 4400);
