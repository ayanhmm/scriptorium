const wait = ms => new Promise(r => setTimeout(r, ms));
document.querySelector('.card.new').click(); await wait(300);
document.querySelector('#where').textContent = '…/Scriptorium/user-data';
document.querySelector('#dlgInput').value = 'My First Story';
return 'ok';
