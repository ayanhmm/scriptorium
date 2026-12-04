const T = window.__tlTest, saved = () => until(() => !T.dirty() && /^Saved /.test(T.status()), 8000);
T.openTab('char', 'Mira', 'text'); await until(() => T.loaded('char:Mira'));
for (const v of ['Second version', 'Third version']) { T.data().details['char:Mira'].text.premise = v; T.edit(); T.flush(); T.save(); await saved(); }
ck('two saves made after the folder copy', !T.dirty());
note(); window.webkit.messageHandlers.tl.postMessage({ type: 'restoreTest', file: 'data-20260101-120000' }); await wait(2500);
return 'navigated';
