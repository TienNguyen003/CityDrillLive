const fs=require('fs');
let s=fs.readFileSync('DocRealViews.tsx','utf8');

const note = `

function noteTilt(id: string, i: number) {
  let h = 0; const key = id + ':' + i;
  for (let j=0;j<key.length;j++) h = (h*31 + key.charCodeAt(j))|0;
  const rot = ((Math.abs(h)%13)-6) * 0.1; // ~ -0.6..0.6
  const dx = ((Math.abs(h>>3)%3)-1); // -1..1
  return { rot, dx };
}

function renderNoteInline(text: string): React.ReactNode[] {
  // ==circled==, ~~strike~~, [...] blur
  const out: React.ReactNode[] = [];
  let rest = text;
  let k = 0;
  const re = /(==(.+?)==|~~(.+?)~~|\[(?:không đọc được|khong doc duoc|\.\.\.|…)\])/gi;
  let last = 0; let m: RegExpExecArray | null;
  while ((m = re.exec(rest))) {
    if (m.index > last) out.push(<span key={k++}>{rest.slice(last, m.index)}</span>);
    const token = m[0];
    if (token.startsWith('==')) out.push(<span key={k++} className="noteCircle">{m[2]}</span>);
    else if (token.startsWith('~~')) out.push(<span key={k++} className="noteStrike">{m[3]}</span>);
    else out.push(<span key={k++} className="noteBlur">{token}</span>);
    last = m.index + token.length;
  }
  if (last < rest.length) out.push(<span key={k++}>{rest.slice(last)}</span>);
  return out.length ? out : [text];
}

export function NotePaper({ doc, content, selected, onSelect, highlightMode, highlightMark, variant = "board" }: {
  doc: any; content: string; selected?: string | null; onSelect?: (t: string) => void;
  highlightMode?: boolean; highlightMark?: string | null; variant?: "board" | "modal";
}) {
  const isModal = variant === "modal";
  const meta = doc?.noteMeta || {};
  const paper = meta.paper || 'lined';
  const ink = meta.ink || 'blue';
  const lines = (content || '').replace(/\r\n/g,'\n').split('\n');
  const mark = highlightMark?.trim() || null;
  const onMouseUp = () => {
    if (highlightMode) return;
    const sel = window.getSelection()?.toString()?.trim();
    if (sel) onSelect?.(sel);
  };
  // split investigator notes (last lines starting with "Ghi chú kỹ thuật:" or wrapped in parens) - keep them as printed note
  let mainLines = lines;
  let noteLines: string[] = [];
  const isInv = (l:string) => /^\s*Ghi chú kỹ thuật\s*:/i.test(l) || (/^\s*\(.*\)\s*$/.test(l) && l.length < 200);
  let cut = lines.length;
  for (let i=lines.length-1;i>=0;i--){
    const l = lines[i] ?? '';
    if (l.trim()==='') { if (noteLines.length) cut = i; continue; }
    if (isInv(l)) { noteLines.unshift(l); cut = i; } else { break; }
  }
  if (noteLines.length) mainLines = lines.slice(0, cut);

  const visible = isModal ? mainLines : mainLines.filter((_,i)=>i < 6);
  const inkColor = ink === 'black' ? '#1c1c1c' : ink === 'red' ? '#9b1c1c' : ink === 'pencil' ? '#4a4a4a' : '#1f3a8a';
  const deg = hashDeg(String(doc?.id || 'n'));
  const tilt = ((deg % 7) - 3) * 0.8; // -2.4..2.4

  return (
    <div className={\`notePaper \${isModal ? 'is-modal':'is-board'} paper-\${paper}\`} style={{ ['--note-ink' as any]: inkColor, transform: \`rotate(\${tilt}deg)\` }} onMouseUp={onMouseUp}>
      <div className="notePaper-inner">
        {visible.map((line, i) => {
          const raw = line ?? '';
          const t = noteTilt(String(doc?.id||'n'), i);
          const isTitle = i === 0 && (raw === raw.toUpperCase() && /[A-ZÀ-Ỵ]/.test(raw) || /[:：]\s*$/.test(raw));
          const isBullet = /^\s*[-•]\s+/.test(raw);
          const text = isBullet ? raw.replace(/^\s*[-•]\s+/, '') : raw;
          const hl = mark && raw.toLowerCase().includes(mark.toLowerCase());
          return (
            <div key={i} className={\`noteLine \${isTitle?'is-title':''} \${isBullet?'is-bullet':''} \${hl?'is-hl':''}\`} style={{ transform: \`rotate(\${t.rot}deg) translateX(\${t.dx}px)\` }}>
              {isBullet && <span className="noteBullet">- </span>}
              <span>{renderNoteInline(text)}</span>
            </div>
          );
        })}
      </div>
      {!isModal && <div className="notePaper-fade" aria-hidden="true" />}
      {isModal && noteLines.length > 0 && <div className="notePaper-investigator">{noteLines.join('\n')}</div>}
    </div>
  );
}
`;
fs.appendFileSync('DocRealViews.tsx', note, 'utf8');
console.log('ok');
