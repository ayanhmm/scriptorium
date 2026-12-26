// Settings ▸ Import and export: the story itself as one Markdown file, scenes in the order chosen (no scene titles, a scene break between scenes)
function compileManuscript(order) {
  if (anyUnloaded()) {
    var a_ = arguments;
    withWhole(function () { compileManuscript.apply(null, a_); });
    return;
  }
  if (!APP) return; var pt = planTab(); if (!pt || !NCH) { toast('There are no scenes to compile yet.'); return; }
  var chrono = order === 'chrono', B = [{ t: 'h1', x: chrono ? 'Manuscript (in the order things happen)' : 'Manuscript' }], flat = flatScenes(), n = 0, lastC = -1, first = true;
  if (chrono) flat.sort(byTime);
  var heading = function (ci) { B.push({ t: 'h2', x: chapTitle(ci, CH[ci]) }); };
  if (!chrono) {
    CH.forEach(function (m, ci) {
      var fs = flat.filter(function (f) { return f.ci === ci && String(f.sc.text || '').trim(); }); if (!fs.length) return; heading(ci);
      fs.forEach(function (f, i) { if (i) B.push({ t: 'p', x: '* * *' }); textBlocks(f.sc.text, [], 'md').forEach(function (b) { B.push(b); }); n++; });
    });
  } else {
    flat.forEach(function (f) {
      if (!String(f.sc.text || '').trim()) return; if (f.ci !== lastC) { heading(f.ci); lastC = f.ci; } else B.push({ t: 'p', x: '* * *' });
      textBlocks(f.sc.text, [], 'md').forEach(function (b) { B.push(b); }); n++;
    });
  }
  if (!n) { toast('The scenes have no text yet.'); return; }
  saveText(fileBase() + '-manuscript-' + (chrono ? 'chronological' : 'reading') + '-' + stampName() + '.md', 'md', renderBible(B, 'md', false));
}
function renderBible(B, fmt, script) {
  var html = fmt === 'html', out = [], plain = function (x) { return html ? x : x.replace(/<\/?b>/g, '**').replace(/<\/?i>/g, '*').replace(/<arc>/g, '').replace(/<\/?(?:u|s|em|strong|small|br|sup|span)\b[^>]*>/g, ''); };   // only the page's own tags go: a writer's own <words> stay
  B.forEach(function (b) {
    var x = (b.x || '').replace('<arc>', '');
    if (html) {
      if (b.t === 'h1') out.push('<h1>' + b.x + '</h1>');
      else if (b.t === 'h2') out.push('<h2>' + b.x + '</h2>');
      else if (b.t === 'h3') out.push('<h3>' + b.x + '</h3>');
      else if (b.t === 'meta') out.push('<p class="meta">' + b.x + '</p>'); else if (b.t === 'p') out.push('<p>' + b.x + '</p>');
      else if (b.t === 'li') out.push('<p class="li d' + (b.d || 0) + '">• ' + x + '</p>');
      else if (b.t === 'dlg') out.push('<div class="dlg ' + (script ? 'scr' : '') + '"><span class="who">' + (script ? b.name.toUpperCase() : b.name + ':') + '</span> <span class="say">“' + b.say + '”</span></div>');
    } else {
      if (b.t === 'h1') out.push('# ' + b.x + '\n');
      else if (b.t === 'h2') out.push('\n## ' + b.x + '\n');
      else if (b.t === 'h3') out.push('\n### ' + b.x + '\n');
      else if (b.t === 'meta') out.push('*' + plain(b.x) + '*\n'); else if (b.t === 'p') out.push(plain(b.x) + '\n');
      else if (b.t === 'li') out.push('  '.repeat(b.d || 0) + '- ' + plain(x));
      else if (b.t === 'dlg') out.push(script ? '**' + b.name.toUpperCase() + '**  \n> “' + b.say + '”\n' : '**' + b.name + ':** “' + b.say + '”\n');
    }
  });
  if (!html) return out.join('\n');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>' + (projectTitle() || 'Story').replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</title><style>body{font:16px/1.6 -apple-system,Helvetica,Arial,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;color:#1b1b1b}h1{font-size:30px}h2{margin-top:2.2em;border-bottom:1px solid #ccc;padding-bottom:4px}h3{margin-top:1.6em}.meta{color:#666;font-size:14px}.li{margin:2px 0}.li.d1{margin-left:24px}.dlg{margin:6px 0 6px 0;padding-left:150px;text-indent:-150px}.dlg .who{display:inline-block;width:140px;text-indent:0;font-weight:700}.dlg.scr{padding-left:70px;text-indent:0;margin:14px 0}.dlg.scr .who{display:block;width:auto;margin-left:100px;letter-spacing:.06em}.dlg.scr .say{display:block;margin-left:60px;margin-right:60px}.nref{color:#2a78d6}@media print{body{margin:0}h2{break-after:avoid}}</style></head><body>' + out.join('\n') + '</body></html>';
}
function fillBible() {
  var dlg = $('#dlgBible'), sh = dlgShell(dlg, 'Export the story', 'Makes one file on your computer: nothing is sent anywhere. Open the .html file in a browser and print it to make a PDF.'), body = sh.body;
  var radio = function (name, val, label, cur, on) {
    var r = h('input', { type: 'radio', name: name, value: val });
    r.checked = cur === val;
    r.addEventListener('change', function () {
      on(val);
      fillBible();
    });
    return h('label', { style: 'display:block;margin:4px 0' }, [r, ' ' + label]);
  };
  body.appendChild(h('h4', { text: 'What' }));
  body.appendChild(radio('bmode', 'bible', 'Story bible: chapters, plot, who appears, side notes and the character, belonging and location pages', BIBLE.mode, function (v) { BIBLE.mode = v; }));
  body.appendChild(radio('bmode', 'script', 'Script only: just the scenes, with the dialogue set out as a script', BIBLE.mode, function (v) { BIBLE.mode = v; }));
  if (BIBLE.mode === 'bible') {
    body.appendChild(h('h4', { text: 'Include' }));
    [['outline', 'Arcs and sub-arcs outline'], ['premise', 'Chapter premises'], ['scenes', 'Plot scenes (with dialogue)'], ['appears', 'Who appears in each chapter'], ['links', 'Callbacks: setups and payoffs'], ['notes', 'Side notes and their comments'], ['chars', 'Characters'], ['weapons', 'Belongings'], ['relations', 'Relationships (who is linked to whom, and who has which belonging)'], ['places', 'Locations']].forEach(function (p) {
      var cb = h('input', { type: 'checkbox' });
      cb.checked = !!BIBLE.parts[p[0]];
      cb.addEventListener('change', function () { BIBLE.parts[p[0]] = cb.checked; });
      body.appendChild(h('label', { style: 'display:block;margin:3px 0' }, [cb, ' ' + p[1]]));
    });
  }
  body.appendChild(h('h4', { text: 'Chapters' }));
  var f = h('select', { 'aria-label': 'From chapter' }), t = h('select', { 'aria-label': 'To chapter' });
  D.moments.forEach(function (m, i) {
    var lab = chapTitle(i, m);
    f.appendChild(h('option', { value: String(i), text: lab }));
    t.appendChild(h('option', { value: String(i), text: lab }));
  });
  if (BIBLE.to < 0 || BIBLE.to >= NCH) BIBLE.to = Math.max(0, NCH - 1);
  if (BIBLE.from >= NCH) BIBLE.from = 0;
  f.value = String(BIBLE.from);
  t.value = String(BIBLE.to);
  f.addEventListener('change', function () { BIBLE.from = +f.value; }); t.addEventListener('change', function () { BIBLE.to = +t.value; });
  body.appendChild(h('div', { 'class': 'addrow' }, [f, h('span', { 'class': 'muted', text: 'to', style: 'align-self:center' }), t]));
  body.appendChild(h('h4', { text: 'Format' }));
  body.appendChild(radio('bfmt', 'md', 'Markdown (.md): plain text with simple formatting', BIBLE.fmt, function (v) { BIBLE.fmt = v; }));
  body.appendChild(radio('bfmt', 'html', 'Web page (.html): looks good, and prints to PDF', BIBLE.fmt, function (v) { BIBLE.fmt = v; }));
  var go = h('button', { 'class': 'btn', type: 'button', style: 'margin-top:14px', text: 'Export…' });
  go.addEventListener('click', function () {
    if (!NCH) { toast('Add a chapter first.'); return; }
    dlg.close();
    withWhole(function () { var B = buildBible(BIBLE), text = renderBible(B, BIBLE.fmt, BIBLE.mode === 'script');
      saveText(fileBase() + '-' + (BIBLE.mode === 'script' ? 'script' : 'story-bible') + '-' + stampName() + '.' + BIBLE.fmt, BIBLE.fmt, text); });
  });
  body.appendChild(h('div', { 'class': 'row' }, [go, closeBtn(dlg)])); sh.restore();
}
var HELP_TAB = 'legend';
function aiGuideText() { var el = document.getElementById('aiGuide'); return el ? el.textContent.trim() + '\n' : ''; }
function copyText(t, done) {   // the clipboard, with a fallback for pages the clipboard API does not reach
  var ok = function () { done(true); }, fall = function () {
    var ta = h('textarea', { style: 'position:fixed;left:-9999px;top:0' });
    ta.value = t;
    document.body.appendChild(ta);
    ta.select();
    var r = false;
    try { r = document.execCommand('copy'); } catch (e) {} ta.remove();
    done(r);
  };
  try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(ok, fall); return; } } catch (e) {} fall();
}
function openHelp(tab) {   // Legend and help, and a guide for AI agents (how a story is stored, and how to import one word for word)
  if (typeof tab === 'string') HELP_TAB = tab;
  popupPart('dlgHelp', HELP_TAB === 'ai' ? 'ai' : ''); var d = $('#dlgHelp'), sh = dlgShell(d, 'Legend and help'), tabs = h('div', { 'class': 'helptabs', role: 'tablist' });
  [['legend', 'Legend and help'], ['ai', 'For AI agents']].forEach(function (t) {
    var b = h('button', { 'class': 'btn small' + (HELP_TAB === t[0] ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(HELP_TAB === t[0]), text: t[1] });
    b.addEventListener('click', function () { openHelp(t[0]); });
    tabs.appendChild(b);
  });
  sh.body.appendChild(tabs);
  if (SERVER) {   // the user's guide, the page /guide
    var gb = h('button', { 'class': 'btn small', type: 'button', id: 'helpGuide', title: 'The whole guide to Scriptorium, part by part, on a page of its own', text: 'Open the guide →' });
    gb.addEventListener('click', function () { d.close(); openGuide(guideForView()); });
    sh.body.appendChild(gb);
  }
  if (HELP_TAB === 'ai' && !ADDONS['ai-agents']) sh.body.appendChild(h('p', { 'class': 'muted', text: missingAddon('ai-agents') }));   // (the guide for AI agents is the AI agents add-on's place here)
  else if (HELP_TAB === 'ai') {
    var g = aiGuideText(), st = h('span', { 'class': 'muted small' });
    var cp = h('button', { 'class': 'btn small', type: 'button', id: 'aiCopy', text: 'Copy the guide' }), sv = h('button', { 'class': 'btn small', type: 'button', id: 'aiSave', text: 'Save as SKILL.md…' });
    cp.addEventListener('click', function () {
      copyText(g, function (ok) { st.textContent = ok ? 'Copied.' : 'Could not copy: select the text below instead.'; });
    });
    sv.addEventListener('click', function () { saveText('SKILL.md', 'md', g); });
    sh.body.appendChild(h('div', { 'class': 'row', style: 'gap:8px;align-items:center;margin:4px 0 10px' }, [cp, sv, helpButton('Give this guide to an AI assistant to import a story written somewhere else (a PDF, Word or Pages file, a Google Doc, plain text) with every word, line of dialogue and turn of phrase exactly as you wrote it, or to build the rest from a story you wrote here: characters, locations, who is where, relationships, storylines, arcs and callbacks.\n\nThe assistant never changes your story: it asks you about anything unclear and leaves its work in the “agent-suggestions” folder beside your stories, in a folder for each story. File ▸ Import ▸ Import Agent Suggestions… in that story then shows each change for you to keep or leave. It is also a ready-made skill for Claude.', { label: 'What this guide is for' }), st]));
    sh.body.appendChild(h('pre', { 'class': 'aiguide', text: g }));
  } else { var box = h('div', { 'class': 'helpbox' }); sh.body.appendChild(box); buildCaption(box); }
  if (!d.open) d.showModal();
}
function openBible() { if (!APP) return; fillBible(); showDlg('#dlgBible'); }
