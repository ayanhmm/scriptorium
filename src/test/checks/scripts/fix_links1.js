// 10 (fourth review, Mac app): a shortcut (symbolic link) in the story's folder: a save is refused and says where it is
const T = window.__tlTest;
try {
await wait(500);
T.data().meta.title = T.data().meta.title + ' changed'; T.edit(); T.flush(); T.save(); await wait(1200);
ck('a save is refused while the folder holds a shortcut, saying where', T.dirty() && /shortcut/.test(T.status()) && /(char--Zed\.json|\.presence)/.test(T.status()));
await T.presence(); await wait(300);
} catch (e) { ck('ERROR ' + e.message, false); }
note();
