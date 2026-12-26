// Item 4: long lists show at most 10 rows with a thin scroll bar (the cast's groups, the filter lists, the custom filter's list, menus);
// the keyboard scrolls the focused row into view; dragging a cast row near the edge scrolls the list; cards, the chart, tables and the
// left menu are left alone; never a scroll inside a scroll. The story (setup_crowd) has 25 in the crew and 120 custom filters.
const T = window.__tlTest, D = T.data();
const inside = (row, box) => { const b = box.getBoundingClientRect(), r = row.getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1; };
const lines = els => new Set(els.filter(e => e.getBoundingClientRect().height).map(e => Math.round(e.getBoundingClientRect().top))).size;
const shownLines = box => lines(Array.from(box.children).filter(r => inside(r, box)));
await wait(400);
await openCast();   // Cast and its groups start folded: opened as a person would
const groups = qa('#cast .cgrows');
const crew = groups.find(g => g.getAttribute('data-key') === 'char:crew'), allies = groups.find(g => g.getAttribute('data-key') === 'char:allies');
ck('each cast group has its own list of rows', !!crew && !!allies && crew.querySelectorAll('.crow').length === 25);
ck('a group of 25 shows 10 rows and scrolls with a thin bar', crew.classList.contains('cap10') && crew.scrollHeight > crew.clientHeight + 20 && shownLines(crew) === 10 && getComputedStyle(crew).overflowY === 'auto' && getComputedStyle(crew).scrollbarWidth === 'thin');
ck('a group of 2 is not cut', !allies.classList.contains('cap10') && allies.scrollHeight <= allies.clientHeight + 1);
// the keyboard: focus on the 18th row scrolls it into view inside its list
crew.scrollTop = 0;
const r18 = crew.querySelectorAll('.crow')[17];
r18.querySelector('.nm').focus(); await wait(100);
ck('focus on a row past the 10th scrolls the list to show it', crew.scrollTop > 0 && inside(r18, crew));
crew.querySelectorAll('.crow')[0].querySelector('.nm').focus(); await wait(100);
ck('and back on the first row the list scrolls back', crew.scrollTop === 0);
// dragging near the bottom edge scrolls the list; a row can be dropped past the 10th
const rows = () => Array.from(crew.querySelectorAll('.crow'));
const first = rows()[0], firstId = first.getAttribute('data-id');
const dt = new DataTransfer();
first.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
const b = crew.getBoundingClientRect();
for (let i = 0; i < 40; i++) {
  const at = document.elementFromPoint(b.left + 30, b.bottom - 4);
  (at || crew).dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, clientX: b.left + 30, clientY: b.bottom - 4, dataTransfer: dt }));
  await wait(10);
}
ck('dragging near the bottom edge scrolls the list down', crew.scrollTop > 100);
const r22 = rows()[21], r22id = r22.getAttribute('data-id'), rc = r22.getBoundingClientRect();
ck('the 22nd row is in view while dragging', inside(r22, crew));
r22.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, clientX: rc.left + 20, clientY: rc.bottom - 2, dataTransfer: dt }));
r22.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, clientX: rc.left + 20, clientY: rc.bottom - 2, dataTransfer: dt }));
first.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }));
await wait(400);
const crewIds = D.entities.filter(e => e.group === 'crew').map(e => e.id);
ck('a row dropped past the 10th lands there', crewIds.indexOf(firstId) === crewIds.indexOf(r22id) + 1 && crewIds.indexOf(firstId) > 10);
const crewAfter = q('#cast .cgrows[data-key="char:crew"]');
ck('the list keeps its place when the cast is drawn again', !!crewAfter && crewAfter.scrollTop > 0);
// the filter lists: Custom filters (120) shows 10 lines; Show or hide (a few) is not cut; the filters panel itself doesn't scroll
q('#pFilters .ph').click(); await wait(150);
const heads = qa('#filters .fhead'), cust = heads.find(x => /Custom/.test(x.textContent));
cust.click(); await wait(400);
const fr = q('#filters .fbody.open .frows');
ck('the custom filter list shows 10 lines and scrolls', !!fr && fr.classList.contains('cap10') && fr.scrollHeight > fr.clientHeight + 20 && shownLines(fr) === 10);
ck('the filters panel has no scroll of its own around it (never a scroll inside a scroll)', !/(auto|scroll)/.test(getComputedStyle(q('#filters')).overflowY));
const frs = fr.querySelectorAll('.frow'), last = frs[frs.length - 1];
last.focus(); await wait(100);
ck('focus on the last filter scrolls it into view', fr.scrollTop > 0 && inside(last, fr));
heads[0].click(); await wait(400);
const fr0 = q('#filters .fbody.open .frows');
ck('a short filter list is not cut', !!fr0 && !fr0.classList.contains('cap10'));
// the custom filter's own list (in its dialog)
cust.click(); await wait(300);
q('#filters .fbody.open .frows .pen').click(); await wait(500);
const fl = q('#dlgFilter .flist');
ck('the custom filter dialog lists 10 rows at a time', !!fl && fl.classList.contains('cap10') && shownLines(fl) === 10);
q('#dlgFilter').close(); await wait(100);
// lists found on the page: a menu of 15 lines is cut; text, an already-scrolling box and a list inside a capped list are not
const mk = (html) => { const d = document.createElement('div'); d.innerHTML = html; document.body.appendChild(d.firstElementChild); return document.body.lastElementChild; };
const btns = n => Array.from({ length: n }, (_, i) => `<button type="button" class="mi">Line ${i + 1}</button>`).join('');
const menu = mk(`<div id="tMenu" role="menu" style="position:fixed;left:10px;top:10px;width:200px;z-index:99;display:flex;flex-direction:column">${btns(15)}</div>`);
const prose = mk(`<div id="tProse" style="position:fixed;left:220px;top:10px;width:200px">${Array.from({ length: 15 }, (_, i) => `<p>Line ${i}</p>`).join('')}</div>`);
const own = mk(`<div id="tOwn" style="position:fixed;left:430px;top:10px;width:200px;max-height:120px;overflow:auto;display:flex;flex-direction:column">${btns(15)}</div>`);
const nest = mk(`<div id="tNest" class="cap-list" style="position:fixed;left:640px;top:10px;width:200px">${Array.from({ length: 12 }, (_, i) => `<div><button type="button">Outer ${i}</button>${i === 0 ? `<div class="inner" style="display:flex;flex-direction:column">${btns(14)}</div>` : ''}</div>`).join('')}</div>`);
const short = mk(`<div id="tShort" style="position:fixed;left:850px;top:10px;width:200px;display:flex;flex-direction:column">${btns(10)}</div>`);
await wait(500);
ck('a menu of 15 lines shows 10 and scrolls', menu.classList.contains('cap10') && shownLines(menu) === 10);
ck('a menu of exactly 10 lines is not cut', !short.classList.contains('cap10'));
ck('text (not rows you act on) is not cut', !prose.classList.contains('cap10'));
ck('a box that already scrolls is left as it is', !own.classList.contains('cap10') && own.style.maxHeight === '120px');
ck('a list inside a capped list is not capped (never a scroll inside a scroll)', nest.classList.contains('cap10') && !nest.querySelector('.inner').classList.contains('cap10'));
menu.lastElementChild.remove(); menu.lastElementChild.remove(); menu.lastElementChild.remove(); menu.lastElementChild.remove(); menu.lastElementChild.remove(); await wait(400);
ck('a list that shrinks to 10 is no longer cut', !menu.classList.contains('cap10') && menu.style.maxHeight === '');
[menu, prose, own, nest, short].forEach(x => x.remove());
// what is never cut: the left menu, the chart, tables, cards
ck('the left menu, the chart and tables are never cut', !qa('#rail .cap10, #rail.cap10, #plot .cap10, table .cap10, svg .cap10').length);
ck('nowhere a capped list inside a capped list', !qa('.cap10 .cap10').length);
return JSON.stringify({ checks });
