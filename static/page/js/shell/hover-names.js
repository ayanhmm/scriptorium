/* ---------- names on hover, on every page: what is pointed at says its name, and what it does, in a small label after a moment (as in Pixel Studios).
   The words are the element's own title (or an SVG shape's <title>); a button that is only a symbol and has none says its aria-label, and a name cut short with … is written out.
   While the pointer is there the title is taken off, so the browser's own slower label never comes as well; it is put back when the pointer leaves.
   Hidden in Site Settings, or with the hovernames shortcut (js/core/shortcuts.js). The chart's own card about a character, a line or a cell (#tip) is not one of these. ---------- */
var HOVERTIP = { el: null, on: null, timer: 0, off: [] };   // on: what the label is about; off: the titles taken off meanwhile
function hoverTitle(el) {   // its title, or an SVG shape's; null when it has none
  if (el.hasAttribute('title')) return el.getAttribute('title');
  if (el.ownerSVGElement) for (var c = el.firstElementChild; c; c = c.nextElementSibling) if (c.localName === 'title') return c.textContent;
  return null;
}
function hoverWords(target) {   // the nearest thing with something to say: { el, words }
  for (var el = target; el && el.nodeType === 1; el = el.parentElement) {
    if (el.classList.contains('help-i')) return null;   // (it opens its own words)
    var t = hoverTitle(el);
    if (t !== null) return t.trim() ? { el: el, words: t.trim() } : null;
    if (/^(BUTTON|A)$/.test(el.tagName) && el.getAttribute('aria-label') && !/[\p{L}\p{N}]{2}/u.test(el.textContent)) return { el: el, words: el.getAttribute('aria-label') };
    if (el === target && !el.ownerSVGElement && el.scrollWidth > el.clientWidth + 1 && el.textContent.trim() && getComputedStyle(el).textOverflow === 'ellipsis' && !el.querySelector('input,select,button')) return { el: el, words: el.textContent.trim() };
  }
  return null;
}
function takeTitles(target) {   // off for now: this one's and those around it (the browser would show the next one out)
  for (var el = target; el && el.nodeType === 1; el = el.parentElement) {
    if (el.getAttribute('title')) { HOVERTIP.off.push([el, el.getAttribute('title')]); el.removeAttribute('title'); }
    if (el.ownerSVGElement) for (var c = el.firstElementChild; c; c = c.nextElementSibling) if (c.localName === 'title' && c.textContent) { HOVERTIP.off.push([c, c.textContent]); c.textContent = ''; }
  }
}
function putTitlesBack() {
  HOVERTIP.off.forEach(function (x) {   // (one written anew meanwhile stays as it is)
    if (x[0].localName === 'title') { if (!x[0].textContent) x[0].textContent = x[1]; } else if (!x[0].hasAttribute('title')) x[0].setAttribute('title', x[1]);
  });
  HOVERTIP.off = [];
}
function hideHoverTip() { clearTimeout(HOVERTIP.timer); if (HOVERTIP.el) HOVERTIP.el.remove(); HOVERTIP.el = null; }
function showHoverTip(el, words, x, y) {   // "Name: what it does" is written as a name with its explanation under it
  hideHoverTip(); if (!el.isConnected) return;
  var m = /^([^:.!?“]{2,32}): (.+)$/s.exec(words), tip = HOVERTIP.el = h('div', { id: 'hoverTip', role: 'tooltip' }, m ? [h('b', { text: m[1] }), h('span', { text: m[2].charAt(0).toUpperCase() + m[2].slice(1) })] : [h('span', { text: words })]);
  (el.closest('dialog') || document.body).appendChild(tip);
  var r = el.getBoundingClientRect(), w = tip.offsetWidth, tall = tip.offsetHeight, tallOne = r.height > 120 && r.width < 120, beside = tallOne || el.closest('#rail'), mid = r.width > 360 ? x : r.left + r.width / 2;   // (something wide or tall: where the pointer is)
  var left = beside ? r.right + 8 : mid - w / 2, top = beside ? (tallOne ? y : r.top + r.height / 2) - tall / 2 : r.bottom + 8 + tall < innerHeight ? r.bottom + 8 : r.top - tall - 8;
  tip.style.left = Math.round(Math.max(6, Math.min(innerWidth - w - 6, left))) + 'px'; tip.style.top = Math.round(Math.max(6, Math.min(innerHeight - tall - 6, top))) + 'px';
}
document.addEventListener('pointerover', function (ev) {
  if (ev.pointerType === 'touch' || !ev.target.closest) return;
  putTitlesBack();
  var x = hoverWords(ev.target), el = x && x.el; takeTitles(ev.target);
  if (el === HOVERTIP.on) return;
  hideHoverTip(); HOVERTIP.on = el;
  if (el && !ev.buttons && siteChoice('hover') !== 'off') HOVERTIP.timer = setTimeout(function () { showHoverTip(el, x.words, ev.clientX, ev.clientY); }, 280);
});
document.addEventListener('pointerout', function (ev) { if (!ev.relatedTarget) { putTitlesBack(); hideHoverTip(); HOVERTIP.on = null; } });   // (out of the window)
document.addEventListener('pointerdown', hideHoverTip, true);
document.addEventListener('keydown', hideHoverTip, true);
document.addEventListener('scroll', hideHoverTip, true);
function showHoverNames(on) { siteChoice('hover', on ? '' : 'off'); hideHoverTip(); }
