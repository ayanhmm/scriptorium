// Site Settings ▸ Storage: Back up everything and Read a backup back (static/page/settings/backup.js), against the real server
await wait(400);
await openSite();
// ==== next page
q('#siteSettings .ss-cat[data-group="storage"]').click(); await wait(150);
const row = id => q('#siteSettings [data-setting="' + id + '"]');
const btn = (id, words) => row(id) && [...row(id).querySelectorAll('button.bk-btn')].find(b => b.textContent.indexOf(words) === 0);
ck('Storage has Back up everything, with its two choices and a button with a title', !!row('backupall') && !!btn('backupall', 'Back up everything') && !!btn('backupall', 'Back up everything').title && row('backupall').querySelectorAll('input[type=checkbox]').length === 2);
ck('it warns that edits not saved on open pages are not in the backup', /not saved yet on pages that are open are not in the backup/.test(row('backupall').textContent));
ck('the instructions are behind a ?', !!row('backupall').querySelector('.help-i'));
ck('Storage has Read a backup back, with a button with a title', !!btn('readbackup', 'Read a backup back') && !!btn('readbackup', 'Read a backup back').title);
btn('backupall', 'Back up everything').click();
await until(() => /^Backed up/.test((row('backupall').querySelector('.bk-said') || {}).textContent || ''), 15000);
const said = row('backupall').querySelector('.bk-said').textContent;
ck('Back up everything makes the backup and says how many stories', /^Backed up 1 story \(/.test(said), said);
const name = (said.match(/scriptorium-backup-[\d-]+\.zip/) || [''])[0];
const zip = await (await fetch('/api/backup/file?name=' + encodeURIComponent(name), { credentials: 'same-origin' })).blob();
ck('the backup can be fetched by the browser', zip.size > 100 && zip.type === 'application/zip');
const click = HTMLInputElement.prototype.click;
HTMLInputElement.prototype.click = function () {   // (the file chooser: the backup just made is chosen)
  if (this.type !== 'file') return click.call(this);
  const dt = new DataTransfer(); dt.items.add(new File([zip], name, { type: 'application/zip' })); this.files = dt.files; this.dispatchEvent(new Event('change'));
};
btn('readbackup', 'Read a backup back').click();
await until(() => row('readbackup').querySelector('.bk-story'), 15000);
HTMLInputElement.prototype.click = click;
const story = row('readbackup').querySelector('.bk-story');
const pick = story && story.querySelector('select');
ck('the preview lists each story with its date and that it is already here', !!story && /Already here/.test(story.textContent) && /\d{4}-\d\d-\d\d \d\d:\d\d/.test(story.textContent));
ck('a story already here: Keep both (chosen), Replace or Skip', !!pick && pick.value === 'keep' && [...pick.options].map(o => o.textContent).join() === 'Keep both,Replace,Skip');
pick.value = 'skip'; pick.dispatchEvent(new Event('change'));
btn('readbackup', 'Read back').click();
await until(() => row('readbackup').querySelector('.bk-done'), 15000);
ck('Read back says what was done with each story', /Skipped/.test((row('readbackup').querySelector('.bk-done') || {}).textContent || ''));
ck('and the preview is gone, the button is back', !row('readbackup').querySelector('.bk-story') && !!btn('readbackup', 'Read a backup back'));
document.documentElement.style.width = '390px'; await wait(100);
ck('at phone width nothing goes past the edge', q('#siteSettings').scrollWidth <= q('#siteSettings').clientWidth + 2);
document.documentElement.style.width = '';
note();
