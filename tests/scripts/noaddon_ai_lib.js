// The stories screen without the AI agents add-on: Import a story… says to contact the app administrator.
let said = ''; window.alert = m => { said = String(m); };
ck('the stories screen is told AI agents are not installed', !!window.__ADDONS && !window.__ADDONS['ai-agents'] && !!window.__ADDONS['scene-board']);
const link = q('#importLink');
ck('Import a story… is still offered', !!link && !link.hidden);
if (link) link.click(); await wait(200);
ck('Import a story… says AI agents cannot connect, and to contact the app administrator (no window opens)', /AI agents cannot connect\. Contact the app administrator to get it\./.test(said) && !q('#dlgImport').open);
return JSON.stringify({ checks });
