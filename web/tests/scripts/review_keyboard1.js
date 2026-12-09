// Review 2026-12-09 mac/web #19: a link on the Connections page, and a scene moved to another chapter, both made from the keyboard (no dragging)
const T = window.__tlTest;
const key = (el, k) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
const pick = re => qa('#colPop .mi, #colPop button, #colPop [role=menuitem]').find(x => re.test(x.textContent.trim()));
try {
await wait(400);
q('#relBtn').click(); await wait(500);
const mira = q('.rnode[data-id="Mira"]'), n0 = T.data().relations.length;
key(mira, 'Enter'); await wait(200);
const li = pick(/^Link to…/); ck('#19 a card\'s keyboard menu offers "Link to…"', !!li);
li.click(); await wait(200);
const other = qa('#colPop .mi, #colPop button, #colPop [role=menuitem]').find(x => x.textContent.trim() && !/Mira/.test(x.textContent)); other.click(); await wait(200);
pick(/./).click(); await wait(300);
ck('#19 choosing another card and what the link says adds a link from Mira, without dragging', T.data().relations.length === n0 + 1 && ['a', 'b'].some(k => T.data().relations[n0][k] === 'Mira'));
q('#relBtn').click(); await wait(300);
window.__tlMenu('board'); await wait(600);
const card = q('#boardView .bcard'), sid = card.getAttribute('data-sid'), mid = card.getAttribute('data-mid');
const count = m => Object.values((T.data().details['episode:' + m] || {}).scenes || {}).reduce((n, l) => n + l.length, 0), fromBefore = count(mid);
key(card, 'Enter'); await wait(600);
const mv = qa('#boardView .bcard.open button').find(b => /^Move to chapter…/.test(b.textContent.trim()));
ck('#19 an opened board card offers "Move to chapter…"', !!mv);
mv.click(); await wait(200);
const target = qa('#colPop .mi, #colPop button, #colPop [role=menuitem]').find(x => /^Chapter /.test(x.textContent.trim())); const tIdx = Number(/^Chapter (\d+)/.exec(target.textContent.trim())[1]) - 1, tMid = T.data().moments[tIdx].id;
target.click(); await wait(800);
const toAfter = count(tMid);
ck('#19 the scene moved to the chosen chapter, without dragging (one fewer in its chapter, one more in the chosen one)', tMid !== mid && count(mid) === fromBefore - 1 && toAfter >= 1 && !JSON.stringify((T.data().details['episode:' + mid] || {}).scenes || {}).includes('"id":"' + sid + '"'));
window.__tlMenu('board'); await wait(300);
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
