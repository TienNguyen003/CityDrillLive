const fs=require('fs');
let s=fs.readFileSync('apps/web/src/pages/detective/InvestigationWorkspaceWindows.tsx','utf8');

const old1=`  if (layout === 'receipt') return <ReceiptPaper doc={doc} content={bodyContent} selected={null} onSelect={noop} {...hp} variant="board" />;
  if (layout === 'chat') return <ChatScreenshot doc={doc} content={bodyContent} selected={null} onSelect={noop} {...hp} variant="board" />;
  if (layout === 'note') return <NotePaper doc={doc} content={bodyContent} selected={null} onSelect={noop} {...hp} variant="board" />;`;
const neu1=`  if (layout === 'receipt') return <ReceiptPaper doc={doc} content={bodyContent} selected={null} onSelect={noop} {...hp} variant="board" />;
  if (layout === 'chat') return <ChatScreenshot doc={doc} content={bodyContent} selected={null} onSelect={noop} {...hp} variant="board" />;
  if (layout === 'note') return <NotePaper doc={doc} content={bodyContent} selected={null} onSelect={noop} {...hp} variant="board" />;
  const hasImages = (Array.isArray(doc?.images) && doc.images.length > 0) || !!doc?.image;`;
if(!s.includes(old1)){ console.log('NOT FOUND 1'); process.exit(1); }
s=s.replace(old1,neu1);

const old2=`  if (tpl === 'chat') return <ChatDoc doc={doc} content={bodyContent} selected={null} onSelect={noop} {...hp} />;
  if (tpl === 'receipt') return <ReceiptDoc doc={doc} content={bodyContent} selected={null} onSelect={noop} {...hp} />;
  if (tpl === 'photo') return <PhotoDoc doc={doc} content={bodyContent} slug={slug} selected={null} onSelect={noop} {...hp} />;`;
const neu2=`  if (tpl === 'chat') return <ChatDoc doc={doc} content={bodyContent} selected={null} onSelect={noop} {...hp} />;
  if (tpl === 'receipt') return <ReceiptDoc doc={doc} content={bodyContent} selected={null} onSelect={noop} {...hp} />;
  if (tpl === 'photo' || hasImages) return <PhotoDoc doc={doc} content={bodyContent} slug={slug} selected={null} onSelect={noop} {...hp} />;`;
if(!s.includes(old2)){ console.log('NOT FOUND 2'); process.exit(1); }
s=s.replace(old2,neu2);

const old3=`    if (layout === 'receipt') return <ReceiptPaper doc={doc} content={bodyContent} selected={selectedLine} onSelect={handleLineSelect} {...hp} variant="modal" />;
    if (layout === 'chat') return <ChatScreenshot doc={doc} content={bodyContent} selected={selectedLine} onSelect={handleLineSelect} {...hp} variant="modal" />;
    if (layout === 'note') return <NotePaper doc={doc} content={bodyContent} selected={selectedLine} onSelect={handleLineSelect} {...hp} variant="modal" />;`;
const neu3=`    if (layout === 'receipt') return <ReceiptPaper doc={doc} content={bodyContent} selected={selectedLine} onSelect={handleLineSelect} {...hp} variant="modal" />;
    if (layout === 'chat') return <ChatScreenshot doc={doc} content={bodyContent} selected={selectedLine} onSelect={handleLineSelect} {...hp} variant="modal" />;
    if (layout === 'note') return <NotePaper doc={doc} content={bodyContent} selected={selectedLine} onSelect={handleLineSelect} {...hp} variant="modal" />;
    const hasImages = (Array.isArray(doc?.images) && doc.images.length > 0) || !!doc?.image;`;
if(!s.includes(old3)){ console.log('NOT FOUND 3'); process.exit(1); }
s=s.replace(old3,neu3);

const old4=`    if (tpl === 'chat') return <ChatDoc doc={doc} content={bodyContent} selected={selectedLine} onSelect={handleLineSelect} {...hp} />;
    if (tpl === 'receipt') return <ReceiptDoc doc={doc} content={bodyContent} selected={selectedLine} onSelect={handleLineSelect} {...hp} />;
    if (tpl === 'photo') return <PhotoDoc doc={doc} content={bodyContent} slug={slug} selected={selectedLine} onSelect={handleLineSelect} {...hp} />;`;
const neu4=`    if (tpl === 'chat') return <ChatDoc doc={doc} content={bodyContent} selected={selectedLine} onSelect={handleLineSelect} {...hp} />;
    if (tpl === 'receipt') return <ReceiptDoc doc={doc} content={bodyContent} selected={selectedLine} onSelect={handleLineSelect} {...hp} />;
    if (tpl === 'photo' || hasImages) return <PhotoDoc doc={doc} content={bodyContent} slug={slug} selected={selectedLine} onSelect={handleLineSelect} {...hp} />;`;
if(!s.includes(old4)){ console.log('NOT FOUND 4'); process.exit(1); }
s=s.replace(old4,neu4);

fs.writeFileSync('apps/web/src/pages/detective/InvestigationWorkspaceWindows.tsx',s);
console.log('ok');
