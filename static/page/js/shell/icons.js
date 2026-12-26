/* ---------- the shell every page wears (the stories screen and a story): the left menu, Site Settings, pop-ups in the address. home.html includes these same files,
   so they ask only for $ and h(), and for what each page says about itself in SITE (site-settings.js). First, the line pictures: a few shapes on a 24 × 24 grid. ---------- */
var LINE = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  chart: '<path d="M3 6h4c5 0 4 6 9 6h5"/><path d="M3 18h4c5 0 4-6 9-6"/><path d="M3 12h3"/><circle cx="16" cy="12" r="1.6"/>',
  scenes: '<rect x="3.5" y="4" width="5" height="9" rx="1.3"/><rect x="9.8" y="4" width="5" height="6" rx="1.3"/><rect x="16" y="4" width="4.6" height="11" rx="1.3"/><rect x="9.8" y="12.5" width="5" height="7.5" rx="1.3"/><rect x="3.5" y="15.5" width="5" height="4.5" rx="1.3"/>',
  connections: '<circle cx="6" cy="7" r="2.6"/><circle cx="18" cy="8.5" r="2.6"/><circle cx="11" cy="18" r="2.6"/><path d="M8.6 7.4l6.8.8M7.2 9.4l2.7 6.3M16.4 10.6l-3.9 5.3"/>',
  table: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 4.5v15"/>',
  writing: '<path d="M4 20l1-4.5L16 4.5a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L8.5 19z"/><path d="M14 6.5l3.5 3.5M13 20h7"/>',
  view: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M3.5 9h17"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  importing: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14"/>',
  exporting: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 20h14"/>',
  transfer: '<path d="M8 4v15M4.5 7.5L8 4l3.5 3.5M16 20V5M12.5 16.5L16 20l3.5-3.5"/>',
  restore: '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5L4.5 8.8"/><path d="M4.5 4.5v4.3h4.3M12 8v4.3l2.8 1.7"/>',
  tour: '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  settings: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.4 2.4 0 1 1 3.4 2.2c-.7.3-1 .8-1 1.6M12 16.4v.1"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  person: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20c.8-4 3.7-6 7.5-6s6.7 2 7.5 6"/>',
  thing: '<path d="M12 3.5l7.5 8.5-7.5 8.5L4.5 12z"/>',
  file: '<path d="M7 3.5h7l4.5 4.5v12.5H7z"/><path d="M14 3.5V8h4.5"/>',
  fold: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9.5 4.5v15M16.5 9.5L14 12l2.5 2.5"/>',
  unfold: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9.5 4.5v15M14 9.5l2.5 2.5-2.5 2.5"/>',
  sort: '<path d="M4 6h10M4 12h7M4 18h4M17 5v14M14 16l3 3 3-3"/>',
  contents: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M7 9h6M7 12.5h10M7 16h4"/>',
  order: '<path d="M7 5v14M4 16l3 3 3-3M17 19V5M14 8l3-3 3 3"/>',
  pin: '<path d="M12 21s6.5-6 6.5-11a6.5 6.5 0 0 0-13 0c0 5 6.5 11 6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  map: '<path d="M3.5 6.5L9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20z"/><path d="M9 4v13.5M15 6.5V20"/>',
  saved: '<path d="M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z"/><path d="M9 13l2 2 4-4"/>',
  unsaved: '<path d="M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z"/><path d="M12 15.5v-5M9.8 12.4L12 10.2l2.2 2.2"/>',
  failed: '<path d="M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z"/><path d="M12 9.5v3.6M12 15.4v.1"/>'
};
function lineIcon(name, size) {   // name: one of LINE; an add-on's view may give its own shapes instead (only the app's own code calls this, never a story's text)
  var s = document.createElement('span'); s.className = 'line-ic'; s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<svg viewBox="0 0 24 24" width="' + (size || 22) + '" height="' + (size || 22) + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (LINE.hasOwnProperty(name) ? LINE[name] : /^</.test(name || '') ? name : LINE.view) + '</svg>';
  return s;
}
