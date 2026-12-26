const fs=require('fs');
let b=fs.readFileSync('apps/web/src/pages/detective/detectiveBoard.css','utf8');
b=b.replace('.cardDocScale.is-receipt .receiptPaper.is-board{width:150px;max-width:150px;font-size:9px;}',
'.cardDocScale.is-receipt .receiptPaper.is-board{width:150px;max-width:150px;font-size:9px;}');
b=b.replace('.cardDocScale.is-chat .chatPhone.is-board{width:150px;max-width:150px;}',
'.cardDocScale.is-chat .chatPhone.is-board{width:170px;max-width:170px;}');
b=b.replace('.cardDocScale.is-chat .chatPhone-frame{max-width:150px;border-radius:16px;}',
'.cardDocScale.is-chat .chatPhone-frame{max-width:170px;border-radius:16px;}');
b=b.replace('.cardDocScale.is-note .notePaper.is-board{width:180px;max-width:180px;}',
'.cardDocScale.is-note .notePaper.is-board{width:190px;max-width:190px;}');
fs.writeFileSync('apps/web/src/pages/detective/detectiveBoard.css',b);

let c=fs.readFileSync('apps/web/src/pages/detective/docRealViews.css','utf8');
c=c.replace('.chatPhone.is-board{width:150px;max-width:150px;}',
'.chatPhone.is-board{width:170px;max-width:170px;}');
c=c.replace('.chatPhone.is-board .chatPhone-frame{max-width:150px;border-radius:18px;aspect-ratio:3/4.05;}',
'.chatPhone.is-board .chatPhone-frame{max-width:170px;border-radius:18px;aspect-ratio:3/4.05;}');
fs.writeFileSync('apps/web/src/pages/detective/docRealViews.css',c);
console.log('ok');
