// The same for a story that is still one file: its first save, on another page, splits it
const T = window.__tlTest, V = Number(sessionStorage.getItem('v') || 0), D = () => T.data(), scene = () => D().details['episode:m1'].scenes.plot[0];
const next = async () => { sessionStorage.setItem('v', String(V + 1)); note(); T.goPage(location.pathname + '?view=chart&n=' + V); await wait(4000); return 'navigated'; };
await until(() => T && D().moments.length, 4000); await wait(300);
try {
  if (V === 0) { scene().text = 'One file, new text'; T.edit(); T.flush(); D().moments[0].title = 'One file'; T.edit(); return await next(); }
  if (V === 1) {
    ck('the edits came along', scene().text === 'One file, new text' && D().moments[0].title === 'One file' && T.histN() === 3 && T.dirty());
    T.save(); await saved(); return await next();
  }
  ck('saved on the second page, whole', scene() && D().moments[0].title === 'One file' && !T.dirty() && T.histN() === 3);
  await T.load(['episode:m1']); ck('text and all', scene().text === 'One file, new text' && D().moments.length === 8);
} catch (e) { ck('ERROR ' + e.message, false); }
return JSON.stringify({ checks });
