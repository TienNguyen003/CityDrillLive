const fs=require('fs');
let s=fs.readFileSync('DocRealViews.tsx','utf8');

if(s.includes('export function PhotoPaper')){ console.log('already'); process.exit(0); }

const comp = `

export function PhotoPaper({ doc, content, slug, selected, onSelect, highlightMode, highlightMark, variant = "board" }: {
  doc: any; content: string; slug?: string; selected?: string | null; onSelect?: (t: string) => void;
  highlightMode?: boolean; highlightMark?: string | null; variant?: "board" | "modal";
}) {
  const imageList: string[] = Array.isArray(doc?.images) && doc.images.length
    ? doc.images.filter((x: any) => typeof x === 'string' && x.trim())
    : (doc?.image ? [doc.image] : []);
  const isModal = variant === 'modal';
  const deg = hashDeg(String(doc?.id || 'p'));
  const mark = highlightMark?.trim() || null;
  const onMouseUp = () => {
    const sel = window.getSelection()?.toString()?.trim();
    if (sel) onSelect?.(sel);
  };
  const lines = (content || '').replace(/\\r\\n/g,'\\n').split('\\n');
  const visibleLines = isModal ? lines : lines.slice(0, 3);
  return (
    <div className={\`photoPolaroid \${isModal ? 'is-modal' : 'is-board'}\`} style={{ transform: \`rotate(\${deg * 0.6}deg)\` }} onMouseUp={onMouseUp}>
      <div className="photoPolaroid-frame">
        {imageList.length > 0 ? imageList.map((src: string, i: number) => (
          <div key={i} className="photoPolaroid-imgWrap">
            <img src={src} alt={doc?.title} className="photoPolaroid-img" loading="lazy" />
          </div>
        )) : (
          <div className="photoPolaroid-empty">Chưa có ảnh<br/><span style={{fontSize:11,opacity:.7}}>{\`/img/\${slug || 'case'}/doc-\${doc?.id || '?'}.jpg\`}</span></div>
        )}
      </div>
      <div className="photoPolaroid-caption">
        <div className="photoPolaroid-title">{doc?.title}</div>
        <div className="photoPolaroid-meta">{doc?.description}</div>
        {visibleLines.some(l=>l.trim()) && (
          <div className="photoPolaroid-lines">
            {visibleLines.map((l,i)=> l.trim() ? <div key={i} className={\`photoPolaroid-line \${mark && l.toLowerCase().includes(mark.toLowerCase()) ? 'is-hl':''}\`}>{l}</div> : <div key={i} style={{height:6}} />)}
          </div>
        )}
      </div>
    </div>
  );
}
`;
fs.appendFileSync('DocRealViews.tsx', comp, 'utf8');
console.log('ok');
