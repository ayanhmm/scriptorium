// Review 2026-12-09 #3: a story that is one file, with no entry texts yet (a new story), is saved for the first time (into pieces): the story as it was is kept whole first
const T = window.__tlTest;
try {
await wait(300);
T.data().meta.title = 'After the first save'; T.edit(); T.flush(); await wait(100);
T.save(); await saved();
ck('the first save into pieces went through', !T.dirty() && /^Saved /.test(T.status()));
} catch (e) { ck('ERROR ' + e.message, false); }
note();
return JSON.stringify({ checks });
