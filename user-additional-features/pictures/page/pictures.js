/* ---------- the pictures add-on: pictures in an item's Pictures tab (captions first, each fetched on Fetch image), adding them, the lightbox (user-additional-features/pictures/; the server puts this into the page's script) ---------- */
var pendingImg = {};
window.__tlImage = function (token, ok, v) {
  var cb = pendingImg[token];
  delete pendingImg[token];
  if (!cb) return;
  if (!ok) {
    toast('Could not add the picture: ' + v);
    return;
  } cb(v);
};
function sendImage(ext, b64, cb) {
  var token = rand(10);
  pendingImg[token] = cb;
  if (!toApp({ type: 'image', token: token, ext: ext, data: b64 })) {
    delete pendingImg[token];
    toast('The app could not be reached.');
  }
}
function shrinkPicture(file, most, cb) {   // a picture file made smaller when its longer side is past most.side; a png stays one unless it is past most.chars. cb gets { ext, data (base64), w, h }
  var rd = new FileReader();
  rd.onload = function () {
    var im = new Image();
    im.onload = function () {
      var sc = Math.min(1, most.side / Math.max(im.width, im.height)), cv = document.createElement('canvas'), cx;
      cv.width = Math.max(1, Math.round(im.width * sc));
      cv.height = Math.max(1, Math.round(im.height * sc));
      cx = cv.getContext('2d');
      cx.drawImage(im, 0, 0, cv.width, cv.height);
      var ext = 'png', url = file.type === 'image/png' ? cv.toDataURL('image/png') : '';
      if (!url || url.length > most.chars) {
        cx.globalCompositeOperation = 'destination-over';   // a jpg has no see-through parts: they become white (not black)
        cx.fillStyle = '#ffffff';
        cx.fillRect(0, 0, cv.width, cv.height);
        ext = 'jpg';
        url = cv.toDataURL('image/jpeg', most.quality);
      }
      cb({ ext: ext, data: url.split(',')[1], w: cv.width, h: cv.height });
    };
    im.onerror = function () { toast('That file is not a picture the app can read.'); };
    im.src = rd.result;
  };
  rd.readAsDataURL(file);
}
function processImage(file, cb) { shrinkPicture(file, { side: 1400, chars: 6000000, quality: 0.88 }, function (pic) { sendImage(pic.ext, pic.data, cb); }); }
function addImageFiles(files) {
  var list = Array.from(files).filter(function (f) { return /^image\//.test(f.type); }), kind = DT.kind, id = DT.id;
  if (!list.length) { toast('Choose picture files (png, jpg, gif or webp).'); return; }
  list.forEach(function (f) {
    processImage(f, function (name) {
      var e2 = dEntry(kind, id, true); if (e2.images.length >= 60) { toast('That is the most pictures one item can hold (60).'); return; }
      e2.images.push({ f: name, cap: '' }); touch({ noRender: true }); if (DT.kind === kind && DT.id === id) buildDetailBody();
    });
  });
}
var PICS_GOT = {}, PICS_FOR = '';   // which pictures of the open item the person has fetched (nothing is read from the folder until Fetch image is pressed)
function lightbox(src) {
  var back = document.activeElement, lb = h('div', { id: 'lightbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Picture (Escape or a click closes it)', tabindex: '-1' }, [h('img', { src: src, alt: 'The picture, full size' })]);
  lb.shut = function () { lb.remove(); if (back && back.focus) back.focus(); };
  lb.addEventListener('click', lb.shut);
  document.body.appendChild(lb); lb.focus();   // (focus goes into it, and back to where it was: review 2026-12-09 mac/web #37)
}
document.addEventListener('keydown', function (ev) {
  if (ev.key === 'Escape') {
    var lb = $('#lightbox');
    if (lb) {
      lb.shut();
      ev.stopPropagation();
    }
  }
}, true);
function bodyImages(body, tb, info) {
  var kind = DT.kind, id = DT.id, en = dEntry(kind, id, false), imgs = en ? en.images : [];
  // pictures fetched for another item are forgotten: each starts as captions with a Fetch image button
  if (PICS_FOR !== kind + ':' + id) {
    PICS_FOR = kind + ':' + id;
    PICS_GOT = {};
    if (SERVER && SERVER.web && window.WS && window.WS.releasePictures) window.WS.releasePictures(SERVER.story);
  }
  if (!APP) body.appendChild(h('div', { 'class': 'muted', text: imgs.length ? 'Pictures are shown in the ' + APP_NAME + ' app.' : 'No pictures yet.' }));
  if (APP) {
    var fi = h('input', { type: 'file', accept: 'image/*', multiple: 'multiple', hidden: 'hidden' }), add = h('button', { 'class': 'btn', type: 'button', text: '＋ Add a picture…' });
    add.addEventListener('click', function () { fi.click(); }); fi.addEventListener('change', function () { addImageFiles(fi.files); fi.value = ''; });
    body.appendChild(h('div', { 'class': 'bar' }, [add, fi]));
  }
  var grid = h('div', { 'class': 'thumbs' });
  imgs.forEach(function (im, i) {
    var th = h('div', { 'class': 'thumb' }), slot = h('div', { 'class': 'pslot' }), name = im.cap || 'Picture ' + (i + 1), lab = h('div', { 'class': 'plab', text: name });
    function showPicture() {   // only now is the picture read from the folder (or Drive)
      var img = h('img', { src: imgUrl(im.f), 'data-f': im.f, alt: im.cap || 'Picture ' + (i + 1), title: 'Click to enlarge' });
      img.addEventListener('click', function () { lightbox(imgUrl(im.f)); });
      slot.replaceChildren(img); if (capDiv) capDiv.hidden = false;
    }
    var capDiv = null;
    var get = h('button', { 'class': 'btn', type: 'button', text: 'Fetch image', title: 'Fetch this picture from the folder', 'aria-label': 'Fetch the picture: ' + name });
    get.addEventListener('click', function () { PICS_GOT[im.f] = true; showPicture(); });
    slot.appendChild(h('div', { 'class': 'pget' }, [lab, get]));
    th.appendChild(slot);
    if (APP) {
      var x = h('button', { 'class': 'x', type: 'button', 'aria-label': 'Remove this picture', title: 'Remove this picture (the file stays in user-data/images)', text: '✕' });
      x.addEventListener('click', function () {
        var e2 = dEntry(kind, id, true);
        e2.images = e2.images.filter(function (z) { return z !== im; });
        touch({ noRender: true });
        buildDetailBody();
      });
      var cap = h('input', { type: 'text', value: im.cap || '', maxlength: 200, placeholder: 'Caption', 'aria-label': 'Caption' });
      cap.addEventListener('input', function () {
        im.cap = cap.value;
        lab.textContent = im.cap || 'Picture ' + (i + 1);
        touch({ noRender: true });
      });
      th.appendChild(x); th.appendChild(cap);
    } else if (im.cap) { capDiv = h('div', { 'class': 'muted', style: 'font-size:12px', text: im.cap, hidden: 'hidden' }); th.appendChild(capDiv); }
    if (PICS_GOT[im.f]) showPicture();   // already fetched for this item: keep it shown when the panel redraws
    grid.appendChild(th);
  });
  body.appendChild(grid);
  if (APP) {
    var dz = h('div', { 'class': 'dropzone', text: imgs.length ? 'Drop more pictures here' : 'Drop pictures here, or use “Add a picture…”' });
    dz.addEventListener('dragover', function (ev) {
      if (ev.dataTransfer && Array.from(ev.dataTransfer.types || []).indexOf('Files') >= 0) {
        ev.preventDefault();
        dz.classList.add('over');
      }
    });
    dz.addEventListener('dragleave', function () { dz.classList.remove('over'); });
    dz.addEventListener('drop', function (ev) {
      ev.preventDefault();
      dz.classList.remove('over');
      if (ev.dataTransfer && ev.dataTransfer.files) addImageFiles(ev.dataTransfer.files);
    });
    body.appendChild(dz);
  }
}
