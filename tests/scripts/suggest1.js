const wait = ms => new Promise(r => setTimeout(r, ms));
const q = s => document.querySelector(s), qa = s => Array.from(document.querySelectorAll(s));
const checks = {}, ck = (n, c) => { checks[n] = !!c; };
const note = () => window.webkit.messageHandlers.tl.postMessage({ type: "testNote", text: JSON.stringify(checks) });
const T = window.__tlTest;
const until = async (f, ms) => { for (let i = 0; i < (ms || 6000) / 100 && !f(); i++) await wait(100); return f(); };
const rowOf = re => qa('#dlgSugSet .sugrow').find(r => re.test(r.textContent));
const scene1 = () => { const e = T.data().details['episode:m1']; return e.scenes[Object.keys(e.scenes)[0]][0]; };
try {
await wait(400); await T.loadAll();
const before = scene1().text;
window.__tlMenu('suggestions'); await until(() => q('#dlgSug'));
const set = qa('#dlgSug .sugset')[0];
ck('File ▸ Import Agent Suggestions… lists the sets in agent-suggestions/, with what the agent says it did', !!set && /salt-plan/.test(set.textContent) && /Added Elda and her cellar/.test(set.textContent));
ck('only this story\'s own sets are listed (agent-suggestions/story/), never another story\'s or a loose one', qa('#dlgSug .sugset').length === 1 && !/Decoy|Loose set/.test(q('#dlgSug').textContent) && /agent-suggestions\/story\//.test(q('#dlgSug').textContent));
set.click(); await until(() => q('#dlgSugSet'), 8000);
const d = q('#dlgSugSet');
ck('every suggested change is listed, by area', !!d && /Characters and groups/.test(d.textContent) && /Locations/.test(d.textContent) && /Positions on the chart/.test(d.textContent) && /Callbacks and relationships/.test(d.textContent) && /Texts/.test(d.textContent));
const rElda = rowOf(/Add .*Elda \(the lighthouse keeper\)/), rCellar = rowOf(/The lighthouse cellar/), rKey = rowOf(/Elda at The lighthouse cellar, from chapter 1/), rRel = rowOf(/Mira → Tomas: sister of/), rPip = rowOf(/Remove .*Pip/), rText = qa('#dlgSugSet .sugrow.op-text').find(r => /AGENT REWROTE/.test(r.textContent)), rPrem = qa('#dlgSugSet .sugrow.op-text').find(r => /Keeps the light/.test(r.textContent));
const on = r => r && r.querySelector('input[type=checkbox]').checked;
ck('additions and changes are ticked: a new character, location, position, relationship and description', on(rElda) && on(rCellar) && on(rKey) && on(rRel) && on(rPrem));
ck('a removal is listed but not ticked', !!rPip && !on(rPip));
ck('a change to words already written is not ticked, and is flagged', !!rText && !on(rText) && /changed words you already wrote/.test(rText.textContent));
rRel.querySelector('input').click(); await wait(100);
q('#sugApply').click(); await wait(500);
const D = T.data(), names = D.entities.map(e => e.id);
ck('Apply keeps only what was ticked, as an unsaved change', !q('#dlgSugSet') && T.dirty() && names.indexOf('Elda') >= 0 && names.indexOf('Pip') >= 0 && D.places.some(p => p.name === 'The lighthouse cellar') && D.keys.some(k => k.e === 'Elda' && k.m === 'm1') && !(D.relations || []).some(r => r.id === 'r90') && (D.details['char:Elda'] || {}).text.premise === 'Keeps the light.');
ck('the story\'s words were not changed', scene1().text === before);
window.__tlMenu('undo'); await wait(200); if (T.data().entities.some(e => e.id === 'Elda')) { window.__tlMenu('undo'); await wait(200); }
ck('undo takes it all back', !T.data().entities.some(e => e.id === 'Elda'));
// texts line by line
window.__tlMenu('suggestions'); await until(() => q('#dlgSug')); qa('#dlgSug .sugset')[0].click(); await until(() => q('#dlgSugSet'), 8000);
q('#sugCancel') && qa('#dlgSugSet .btn').find(b => b.textContent === 'Keep none').click(); await wait(100);
const rT2 = qa('#dlgSugSet .sugrow.op-text').find(r => /AGENT REWROTE/.test(r.textContent));
Array.from(rT2.querySelectorAll('button')).find(b => /Choose lines/.test(b.textContent)).click(); await until(() => q('#dlgConflicts'));
const cr = Array.from(q('#dlgConflicts').querySelectorAll('.m3r.k-conflict')).find(r => /AGENT REWROTE/.test(r.textContent));
ck('Choose lines… opens the three-pane view for that text: your story | result | agent', !!cr && /Your story/.test(q('#dlgConflicts .m3h').textContent) && /Agent/.test(q('#dlgConflicts .m3h').textContent));
cr.querySelector('[data-c="both"]').click(); await wait(50); q('#confDone').click(); await wait(300);
const rT3 = qa('#dlgSugSet .sugrow.op-text').find(r => /AGENT REWROTE/.test(r.textContent));
ck('your choice of lines is kept for that text, and ticked', !!rT3 && on(rT3) && /Your choice of lines/.test(rT3.textContent));
q('#sugApply').click(); await wait(500);
const lines = scene1().text.split('\n'), orig0 = before.split('\n')[0];
ck('applying puts exactly the chosen lines in: yours, then the agent\'s, and nothing else changed', lines[0] === orig0 && lines[1] === 'AGENT REWROTE THIS LINE' && lines.slice(2).join('\n') === before.split('\n').slice(1).join('\n') && !T.data().entities.some(e => e.id === 'Elda'));
window.__tlMenu('undo'); await wait(200); if (scene1().text !== before) { window.__tlMenu('undo'); await wait(200); }
const h1 = await T.host({ op: 'suggestion', name: '../story' });
ck('a set name that leaves agent-suggestions/ is refused', h1.ok === false);
} catch (e) { ck('ERROR ' + e.message + ' | ' + (e.stack || '').split('\n')[1], false); }
note();
