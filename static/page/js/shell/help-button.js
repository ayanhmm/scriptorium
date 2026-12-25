/* ---------- the "?" button: the ONE source of every "?" on the site, as in Pixel Studios. Instructions are never written out on a page: they go behind one of these.
     helpButton('words')                       a button beside a heading or a box
     helpButton('words', { inside: true })     where a button can't go: inside a label, a summary or another button
     { label: what a screen reader says, id, links: function () { return [[words, what it does], …]; } }   links go under the words
   words may be a function, asked each time it opens. Pointing at a "?" shows its words; a click keeps them open until you click elsewhere or press Esc. ---------- */
var HELPPOP = null, helpTimer = 0;   // HELPPOP: { el, btn, kept } while one is open
function helpButton(words, o) {
  o = o || {};
  var b = h(o.inside ? 'span' : 'button', { 'class': 'help-i', 'aria-label': o.label || 'How this works', 'aria-expanded': 'false', text: '?' });
  if (o.inside) { b.setAttribute('role', 'button'); b.setAttribute('tabindex', '0'); } else b.setAttribute('type', 'button');
  if (o.id) b.id = o.id;
  var press = function (ev) {
    ev.preventDefault(); ev.stopPropagation(); clearTimeout(helpTimer);
    if (HELPPOP && HELPPOP.btn === b && HELPPOP.kept) closeHelpPop(); else openHelpPop(b, words, o.links, true);
  };
  b.addEventListener('click', press);
  b.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });   // (a "?" on something that can be dragged is not a drag)
  if (o.inside) b.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') press(ev); });
  b.addEventListener('mouseenter', function () {
    clearTimeout(helpTimer);
    if (HELPPOP && (HELPPOP.kept || HELPPOP.btn === b)) return;   // another one was clicked open: leave it
    helpTimer = setTimeout(function () { if (b.isConnected && b.matches(':hover')) openHelpPop(b, words, o.links, false); }, 200);
  });
  b.addEventListener('mouseleave', helpLeft);
  return b;
}
function helpLeft() {   // the pointer left the "?" or its words: a moment to move from one to the other
  clearTimeout(helpTimer);
  helpTimer = setTimeout(function () { if (HELPPOP && !HELPPOP.kept && !HELPPOP.el.matches(':hover') && !HELPPOP.btn.matches(':hover')) closeHelpPop(); }, 220);
}
function closeHelpPop() {
  if (!HELPPOP) return;
  var p = HELPPOP; HELPPOP = null;
  p.el.remove(); p.btn.setAttribute('aria-expanded', 'false'); p.btn.removeAttribute('aria-describedby');
}
function openHelpPop(b, words, links, keep) {
  closeHelpPop();
  var el = h('div', { id: 'helpPop', role: 'tooltip' }), more = links ? links() : [];
  el.appendChild(h('div', { 'class': 'help-words', text: typeof words === 'function' ? words() : words }));
  more.forEach(function (l) {
    var a = h('button', { type: 'button', 'class': 'help-go', text: l[0] });
    a.addEventListener('click', function () { closeHelpPop(); l[1](); });
    el.appendChild(a);
  });
  if (typeof SITE !== 'undefined' && SITE && SITE.server && !SITE.guide) {   // every "?" leads on to the guide (not on the guide's own page)
    var g = h('button', { type: 'button', 'class': 'help-go help-guide', text: 'Open the guide →' });
    g.addEventListener('click', function () { closeHelpPop(); openGuide(SITE.guidePart ? SITE.guidePart() : ''); });
    el.appendChild(g);
  }
  el.addEventListener('mouseleave', helpLeft);
  (b.closest('dialog') || document.body).appendChild(el);   // (behind an open window nothing can be pointed at, so it goes inside)
  var r = b.getBoundingClientRect(), w = el.offsetWidth, tall = el.offsetHeight, below = r.bottom + 8 + tall < innerHeight - 8;
  el.style.left = Math.round(Math.max(10, Math.min(innerWidth - w - 10, r.left + r.width / 2 - w / 2))) + 'px';
  el.style.top = Math.round(below ? r.bottom + 8 : Math.max(8, r.top - tall - 8)) + 'px';
  b.setAttribute('aria-expanded', 'true'); b.setAttribute('aria-describedby', 'helpPop');
  HELPPOP = { el: el, btn: b, kept: keep };
}
document.addEventListener('mousedown', function (ev) { if (HELPPOP && !HELPPOP.el.contains(ev.target) && !HELPPOP.btn.contains(ev.target)) closeHelpPop(); }, true);
document.addEventListener('keydown', function (ev) { if (HELPPOP && ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeHelpPop(); } }, true);
document.addEventListener('scroll', function (ev) { if (HELPPOP && !HELPPOP.el.contains(ev.target)) closeHelpPop(); }, true);
new MutationObserver(function () { if (HELPPOP && !HELPPOP.btn.isConnected) closeHelpPop(); }).observe(document.documentElement, { childList: true, subtree: true });   // (its page was drawn again)
function withHelp(el, words, o) {   // a line of its own: what it says, then its "?"
  return h('div', { 'class': 'help-line' }, [el, helpButton(words, o)]);
}
function showHelpButtons(on) { siteChoice('help', on ? '' : 'off'); document.documentElement.classList.toggle('hide-help', !on); closeHelpPop(); }
