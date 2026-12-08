// (after fix_merge1.js) the stories screen is shown: the automatic merge was saved and the app went on
ck('after an automatic merge, the app went back to the stories', !!document.querySelector('.card') || /stories/i.test(document.title + document.body.textContent));
return JSON.stringify({ checks });
