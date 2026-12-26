// The intro page's clips (static/video/): what a person does, with the mouse to be seen. One act each.
'use strict';
const { camera, landmarks } = require('./camera.js'), fs = require('fs'), job = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), only = job.only;
(async () => {
  const C = await camera(job, [1100, 690, 1.5]); let bad = 0;
  const clip = async (name, before, act) => { if (only && !only.includes(name)) return; try { await before(); C.x = 1070; C.y = 672; await C.film(job.video, name, act); } catch (e) { bad++; console.log('FAILED', name + ': ' + e.message); } };
  const cast = `if (q('#side').classList.contains('collapsed')) q('#side .ph').click(); await wait(200); if (q('#castFoldAll').textContent === 'Open all') q('#castFoldAll').click(); await wait(200);`;
  const cell = (t, place) => C.run(`const c = T.cell(${t}, ${place}); return [c.x, c.y];`), person = n => `qa('#cast .crow').find(r => r.querySelector('.nm').textContent === '${n}').querySelector('.nm')`;

  // picked in the Cast list, then the chart is clicked chapter by chapter: a line appears
  await clip('place', async () => { await C.open('/story/place/chart'); await C.run(cast + `if (!T.state().edit) q('#editBtn2').click(); T.flush(); q('#zFit').click(); await wait(500);`); }, async () => {
    for (const [who, row] of [['Mira', [0, 0, 1, 2, 3, 4, 5, 0]], ['Captain Hale', [4, 4, 3, 3, 1, 1, 4, 4]]]) {
      await C.click(person(who), 600); await C.wait(350); await C.click('#dHead button[aria-label="Close details"]', 350); await C.wait(350);
      for (let t = 0; t < row.length; t++) { await C.click(await cell(t, row[t]), 330); await C.wait(90); }
      await C.wait(500);
    }
    return 1600;
  });
  await clip('split', async () => { await C.open('/story/split/chart'); await C.run(`q('#zFit').click(); await wait(500);`); }, async () => { await C.wait(500); await C.click('#splitChk', 800); await C.wait(1100); await C.click('#zFit', 600); await C.wait(900); await C.move(await C.run(`const c = T.cell(9, 4); return [c.x, c.y];`), 900); return 1500; });
  await clip('board', async () => { await C.open('/story/board/scenes'); await C.wait(300); }, async () => {
    const card = n => `qa('#boardView .bcard')[${n}]`;
    await C.click(card(0), 700); await C.wait(1100);
    const from = await C.where(card(1)), to = await C.where(card(2)); await C.drag(from, [to[0], to[1] + 26], 1300); await C.wait(200); await C.move([700, 560], 700);
    return 1500;
  });
  await clip('writing', async () => { await C.open('/story/writing/writing'); await C.run(`await wait(600); if (q('#wrAll').checked) q('#wrAll').click(); await wait(500);`); }, async () => {
    await C.click(`q('#dBody .rte')`, 700); await C.run(`const e = q('#dBody .rte'); e.focus(); getSelection().selectAllChildren(e); getSelection().collapseToEnd();`);
    await C.key('Enter'); await C.key('Enter'); await C.type('Behind her, someone was already asking whose light it was.', 45); return 1500;
  });
  // a landmark from the Shape list, then the journeys play
  await clip('map', async () => { await C.open('/story/map/map'); await C.wait(500); await landmarks(C); await C.open('/story/map/map'); await C.wait(600); }, async () => {
    const spot = (x, y) => C.run(`const v = q('#mapView .msvg'), p = v.createSVGPoint(); p.x = ${x}; p.y = ${y}; const c = p.matrixTransform(v.getScreenCTM()); return [c.x, c.y];`);
    await C.click(`q('#mapView [data-set="Shape"]')`, 700); await C.wait(900); await C.click(`q('#colPop .msym[aria-label="Stamp Volcano"]')`, 700); await C.wait(300); await C.click(await spot(830, 330), 800); await C.wait(500);
    await C.click(`q('#mapView [data-tool="select"]')`, 500); await C.run(`const t = qa('#mapView .mside [role=tab]').find(b => /Journeys/.test(b.textContent)); if (t) t.click(); await wait(200);`);
    await C.click(`q('#mapView .mplay')`, 700); await C.move([900, 640], 700); await C.wait(8200); return 900;
  });
  await clip('search', async () => { await C.open('/story/search/chart'); }, async () => { await C.click(`qa('header button, .tb button, button').find(b => /^Search/.test(b.title || b.getAttribute('aria-label') || '') && b.getBoundingClientRect().width)`, 800); await C.wait(400); await C.type('lantern', 130); await C.wait(1300); await C.key('ArrowDown'); await C.wait(350); await C.key('ArrowDown'); await C.wait(500); await C.key('Enter'); return 1700; });
  await clip('go', async () => { await C.open('/story/go/chart'); }, async () => {
    const box = async () => { await C.key('k', 'KeyK', process.platform === 'darwin' ? 4 : 2); await C.until(`document.querySelector('#quickOpen').open`); await C.wait(400); };
    await C.wait(300); await box(); await C.type('corv', 150); await C.wait(900); await C.key('Enter'); await C.wait(1500); await box(); await C.type('light', 130); await C.wait(1000); return 900;
  });
  await clip('save', async () => { await C.open('/story/save/chart'); await C.run(`T.save(); await wait(2500); T.openTab('episode', 'm2', 'plot'); await wait(400); T.data().details['episode:m2'].scenes.plot[0].text = 'Tomas drags a stowaway out by the collar, and the stowaway drags a small silver compass out of his pocket. It points straight at Mira, and will not look away.'; T.data().moments[4].title = 'The ferryman’s toll'; T.edit(); T.flush(); await wait(400);`); },
    async () => { await C.wait(300); await C.click('#reviewBtn', 900); await C.wait(2600); await C.click(`btn(q('#dlgReview'), 'Save')`, 800); return 2200; });
  await C.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FATAL', e.stack); process.exit(3); });
