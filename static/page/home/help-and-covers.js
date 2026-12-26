/* ---------- Home: what its "?" buttons say, and the cover each story's card wears ---------- */
function homeHelp() {
  var at = function (sel, words, label) { var e = $(sel); e.parentNode.insertBefore(helpButton(words, { label: label }), e.nextSibling); };
  $('#homeHelp').replaceWith(helpButton('Your stories. Click one to open it; point at it to rename it, make a copy, or move it to the Trash.\n\n“New story” starts an empty one. “Import” brings in a story you wrote somewhere else.', { label: 'How this page works', links: function () { return [['Take the tour →', function () { location.href = '/homepage'; }]]; } }));
  heading('#dlgTitle', 'Only a name is needed, and you can change it later. It is shown here, in the story’s window and in exports.');
  $('#demoRow').appendChild(helpButton('Only names, nothing plotted or written: a few groups, characters, belongings, locations, chapters and storylines to begin with. Delete or rename whatever you like.', { label: 'What the example elements are' }));
  heading('#importTitle', 'Your AI assistant (Claude, ChatGPT, Gemini…) can bring a story from a PDF, a Word or Pages document, a Google Doc or a screenplay into Scriptorium, keeping it word for word: every line of dialogue and formatting choice exactly as you wrote it.\n\nThe same guide lets an assistant build the rest from a story you wrote here: characters, locations, who is where, relationships, storylines.\n\nYour story goes only to the assistant you choose; Scriptorium never sees it. The guide is also in every story, under Legend and help ▸ For AI agents.');
  var li = $('#dlgImport').querySelectorAll('li');
  li[0].appendChild(helpButton('Copy the guide, or save it as a file, and give it to the assistant together with your story. Ask it to import the story into Scriptorium. It checks its work word for word against yours (the word counts must match) and asks you about anything unclear.', { label: 'About the first step' }));
  li[1].appendChild(helpButton('Use “New story”. The assistant puts its work in “agent-suggestions/<that story’s folder>/”, so each story only ever sees its own suggestions. It never writes into a story.', { label: 'About the second step' }));
  li[2].appendChild(helpButton('In the story, choose Settings ▸ Import and export… ▸ Agent suggestions. You see every change it suggests and keep only what you want.', { label: 'About the third step' }));
  at('#where', 'Each story is a folder of its own in there, with its backups and pictures. Copy that folder to keep a copy of everything.', 'About this folder');
}
function heading(sel, words) { var t = $(sel), line = h('div', { 'class': 'help-line' }); t.parentNode.insertBefore(line, t); line.appendChild(t); line.appendChild(helpButton(words)); }
var COVERS = [['#3f63c9', '#7a5ad8'], ['#c05a3c', '#8a3f6e'], ['#1f7f7a', '#2c5f9e'], ['#a8467a', '#5b4bb8'], ['#2f7d50', '#1d6a78'], ['#9a6a1c', '#a3482f'], ['#4b5a78', '#2f3f63'], ['#7b4fb8', '#b0487f']];
function storyCover(title) {   // always the same for the same title: its colours, its first letter and four threads that meet and part
  var n = 7, i; for (i = 0; i < title.length; i++) n = (n * 31 + title.charCodeAt(i)) >>> 0;
  var pair = COVERS[n % COVERS.length], NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 300 104'); svg.setAttribute('preserveAspectRatio', 'none');
  for (i = 0; i < 4; i++) {
    var r = function (k) { return ((n >>> ((i * 5 + k * 3) % 27)) % 9) / 8; }, y0 = 12 + 80 * r(0), y1 = 34 + 36 * r(1), y2 = 10 + 84 * r(2), p = document.createElementNS(NS, 'path');
    p.setAttribute('d', 'M-5 ' + y0 + ' C 70 ' + y0 + ', 95 ' + y1 + ', 165 ' + y1 + ' S 240 ' + y2 + ', 305 ' + y2); svg.appendChild(p);
  }
  var box = h('div', { 'class': 'cover', 'aria-hidden': 'true', style: '--c1:' + pair[0] + ';--c2:' + pair[1] });
  box.appendChild(svg); box.appendChild(h('span', { 'class': 'ini', text: (Array.from(title.trim())[0] || 'S').toUpperCase() }));
  return box;
}
