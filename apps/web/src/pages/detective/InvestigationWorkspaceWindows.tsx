import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Clock, Lightbulb, Link2, MessageSquare, NotebookPen, Search, X } from "lucide-react";
import { resolveDocLayout, ReceiptPaper, ChatScreenshot, NotePaper, PhotoPaper } from "./DocRealViews";
import "./detectiveViewer.css";

export type TrayPutResult = "added" | "full" | "dup" | void;

type ReplyEntry = { response: string; revealNote?: string | null };

/* ================== Dialogue follow-ups ================== */

/** Hiển thị follow-up của câu hỏi (câu con) sau khi câu cha đã được hỏi. */
export function DialogueFollowUps({ options, suspectId, onAsk, replyMap }: {
  options: any[];
  suspectId: string;
  onAsk: (suspectId: string, optionId: string) => void;
  replyMap: Record<string, ReplyEntry>;
}) {
  return (
    <div className="ml-6 space-y-2 border-l border-[#354150] pl-4">
      {options.map((opt) => {
        const reply = replyMap[opt.id];
        return (
          <div key={opt.id} className="rounded-lg border border-[#354150] p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-[#E8E1D5]">{opt.label}</p>
              <button onClick={() => onAsk(suspectId, opt.id)} className="dc-btn dc-btn-secondary !py-1.5 !text-xs"><MessageSquare className="h-3.5 w-3.5" />{reply ? "Hỏi lại" : "Hỏi"}</button>
            </div>
            {reply ? (
              <>
                <p className="mt-2 text-sm leading-relaxed text-[#8793A2]"><span className="text-[#C6A36A]">Trả lời:</span> {reply.response}</p>
                {reply.revealNote ? <p className="mt-1 text-xs text-emerald-300/90">Ghi chú: {reply.revealNote}</p> : null}
              </>
            ) : null}
            {opt.nextOptions?.length ? <DialogueFollowUps options={opt.nextOptions} suspectId={suspectId} onAsk={onAsk} replyMap={replyMap} /> : null}
          </div>
        );
      })}
    </div>
  );
}

/* ================== Bảng chứng cứ ================== */

/** Bảng chứng cứ: thẻ các chứng cứ + đường nối cho các liên kết đúng. */
export function EvidenceBoard({ items, links }: { items: any[]; links: any[] }) {
  if (!items || !items.length) return null;
  const n = items.length;
  const xOf = (id: string) => {
    const idx = items.findIndex((e) => e && e.id === id);
    if (idx < 0) return 50;
    return n <= 1 ? 50 : (idx / (n - 1)) * 100;
  };
  return (
    <div className="relative mt-6">
      <div className="flex items-stretch justify-between gap-2">
        {items.map((e, i) => (
          <div key={e.id} className="min-w-0 flex-1 rounded-lg border border-[#354150] bg-[#222D3A] px-3 py-2">
            <p className="text-xs font-semibold text-[#E8E1D5] line-clamp-1">{e.label}</p>
            <p className="mt-1 text-[10px] text-[#8793A2]">Chứng cứ {i + 1}</p>
          </div>
        ))}
      </div>
      <svg className="absolute inset-0 h-40 w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        {links.map((l: any, i: number) => {
          const a = items.find((e) => e && e.id === l.a);
          const b = items.find((e) => e && e.id === l.b);
          if (!a || !b) return null;
          return <line key={i} x1={xOf(l.a)} y1={50} x2={xOf(l.b)} y2={50} stroke="#C6A36A" strokeWidth={1.2} strokeDasharray="4 2" />;
        })}
      </svg>
    </div>
  );
}

/* ================== Cửa sổ Doc (xem tài liệu) ================== */

function getMetaFromContent(content: string) {
  const lines = (content || '').split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  const meta: { so?: string; thoidiem?: string; diadiem?: string; nguoilap?: string; nguoibao?: string } = {};
  for (const l of lines.slice(0, 12)) {
    const lower = l.toLowerCase();
    if (lower.startsWith('số:')) meta.so = l.replace(/^Số:\s*/i,'').trim();
    else if (lower.startsWith('thời điểm')) meta.thoidiem = l.replace(/^Thời điểm[^:]*:\s*/i,'').trim();
    else if (lower.startsWith('địa điểm:')) meta.diadiem = l.replace(/^Địa điểm:\s*/i,'').trim();
    else if (lower.startsWith('người lập:')) meta.nguoilap = l.replace(/^Người lập:\s*/i,'').trim();
    else if (lower.startsWith('người báo tin:')) meta.nguoibao = l.replace(/^Người báo tin:\s*/i,'').trim();
    else if (lower.startsWith('người khai:')) meta.nguoilap = l.replace(/^Người khai:\s*/i,'').trim();
  }
  return meta;
}

function normWs(s: string) {
  return String(s ?? '').replace(/\s+/g, ' ').trim();
}

function renderWithMark(text: string, mark?: string | null) {
  if (!mark) return text;
  let idx = text.indexOf(mark);
  let len = mark.length;
  if (idx < 0) {
    // mark được normalize (gộp khoảng trắng) còn dòng gốc có thể có khoảng trắng khác.
    const nt = normWs(text);
    const nm = normWs(mark);
    const nidx = nt.indexOf(nm);
    if (nidx < 0) return text;
    // map vị trí trên chuỗi đã normalize về chỉ số trên chuỗi gốc
    let rawStart = -1;
    let rawEnd = -1;
    let ni = 0;
    let inSpace = false;
    for (let ri = 0; ri < text.length; ri++) {
      const ch = text.charAt(ri);
      const isWs = /\s/.test(ch);
      if (isWs) {
        if (ni === 0) continue; // bỏ khoảng trắng đầu
        if (inSpace) continue;
        // space trong normalized
        if (ni === nidx && rawStart < 0) rawStart = ri;
        ni++;
        inSpace = true;
        if (rawStart >= 0 && ni >= nidx + nm.length) { rawEnd = ri; break; }
      } else {
        inSpace = false;
        if (ni === nidx && rawStart < 0) rawStart = ri;
        ni++;
        if (rawStart >= 0 && ni >= nidx + nm.length) { rawEnd = ri + 1; break; }
      }
    }
    if (rawStart >= 0) {
      idx = rawStart;
      len = (rawEnd >= 0 ? rawEnd : text.length) - rawStart;
    } else {
      return text;
    }
  }
  return <>{text.slice(0, idx)}<mark className="hlMark">{text.slice(idx, idx + len)}</mark>{text.slice(idx + len)}</>;
}

function SelectableLines({ content, selected, onSelect, renderLine, highlightMode, highlightMark }: {
  content: string;
  selected: string | null;
  onSelect: (t: string) => void;
  renderLine?: (line: string) => any;
  highlightMode?: boolean;
  highlightMark?: string | null;
}) {
  const lines = (content || '').split(/\r?\n/);
  return (
    <div className={'selectableLines' + (highlightMode ? ' hlMode' : '')}>
      {lines.map((line, i) => {
        const t = line;
        const isSel = selected !== null && t.trim() !== '' && (selected === t || normWs(selected) === normWs(t));
        const isEmpty = t.trim() === '';
        return (
          <div key={i}
            className={'docLine' + (isSel ? ' sel' : '') + (highlightMode && isSel ? ' hl' : '') + (isEmpty ? ' empty' : '')}
            onMouseUp={() => {
              if (isEmpty) return;
              const gs = window.getSelection?.()?.toString().trim();
              if (gs) { onSelect(gs); }
            }}
          >
            {renderLine ? renderLine(t) : (t ? renderWithMark(t, highlightMark) : '\u00A0')}
          </div>
        );
      })}
    </div>
  );
}

function statementRender(line: string) {
  const t = line.trimEnd();
  if (/^Hỏi\s*:/i.test(t.trim())) return <><b>Hỏi:</b>{t.trim().replace(/^Hỏi\s*:/i,'')}</>;
  if (/^Đáp\s*:/i.test(t.trim())) return <><b>Đáp:</b>{t.trim().replace(/^Đáp\s*:/i,'')}</>;
  return t || '\u00A0';
}

const A4_LINES_PER_PAGE = 22;

/** Chia nội dung thành các trang A4 theo dòng, ưu tiên cắt ở dòng trống gần cuối trang. */
function paginateContent(content: string, perPage = A4_LINES_PER_PAGE): string[] {
  const lines = (content || '').split(/\r?\n/);
  if (lines.length <= perPage) return [content || ''];
  const pages: string[] = [];
  let start = 0;
  while (start < lines.length) {
    let end = Math.min(lines.length, start + perPage);
    if (end < lines.length) {
      const floor = start + Math.floor(perPage * 0.55);
      for (let k = end; k > floor; k--) {
        if ((lines[k - 1] ?? '').trim() === '') { end = k; break; }
      }
    }
    pages.push(lines.slice(start, end).join('\n'));
    start = end;
    while (start < lines.length && (lines[start] ?? '').trim() === '') start++;
  }
  return pages.length ? pages : [content || ''];
}

type HighlightProps = { highlightMode?: boolean; highlightMark?: string | null };

function A4Doc({ doc, content, pages, selected, onSelect, isStatement, highlightMode, highlightMark }: { doc:any; content:string; pages?: string[] | null; selected: string | null; onSelect: (t:string)=>void; isStatement?: boolean } & HighlightProps) {
  const meta = getMetaFromContent(content || '');
  const pageList = Array.isArray(pages) && pages.length > 0 ? pages : paginateContent(content || '');
  const multi = pageList.length > 1;
  return (
    <>
      {pageList.map((pageContent, pi) => (
        <article className="a4doc" key={pi}>
          {pi === 0 ? (
            <>
              <div className="head">
                <div>CÔNG AN PHƯỜNG (HƯ CẤU)<br /><b>ĐỘI ĐIỀU TRA</b></div>
                <div><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br />Độc lập - Tự do - Hạnh phúc</div>
              </div>
              <h3>{doc.title}</h3>
              <div className="meta">
                {meta.so && <div><b>Số hồ sơ:</b> {meta.so}</div>}
                {meta.thoidiem && <div><b>Thời điểm:</b> {meta.thoidiem}</div>}
                {meta.diadiem && <div><b>Địa điểm:</b> {meta.diadiem}</div>}
                {meta.nguoilap && <div><b>Người lập/khai:</b> {meta.nguoilap}</div>}
                {meta.nguoibao && <div><b>Người báo tin:</b> {meta.nguoibao}</div>}
                {!meta.so && !meta.thoidiem && doc.description ? <div><b>Ghi chú:</b> {doc.description}</div> : null}
              </div>
            </>
          ) : (
            <div className="head pageCont">
              <div><b>{doc.title}</b></div>
              <div>{doc.code || meta.so || doc.id?.toUpperCase?.() || ''}</div>
            </div>
          )}
          <div className="body">
            <SelectableLines content={pageContent} selected={selected} onSelect={onSelect} renderLine={isStatement ? statementRender : undefined} highlightMode={highlightMode} highlightMark={highlightMark} />
          </div>
          {pi === pageList.length - 1 ? (
            <div className="sign">
              <b>ĐIỀU TRA VIÊN</b>
              <div className="seal">HỒ SƠ<br />HƯ CẤU</div>
              <div>(Ký, ghi rõ họ tên)</div>
            </div>
          ) : null}
          <div className="pageFoot">
            <span>{multi ? `Trang ${pi + 1}/${pageList.length}` : ''}</span>
            <span className="fiction">Tài liệu hư cấu dùng cho trò chơi.</span>
          </div>
        </article>
      ))}
    </>
  );
}

function ChatDoc({ doc, content, selected, onSelect, highlightMode, highlightMark }: { doc:any; content:string; selected:string|null; onSelect:(t:string)=>void } & HighlightProps) {
  return (
    <div className="chatDoc">
      <div className="chatHead"><b>{doc.title}</b><span>{doc.description || 'Trích xuất hội thoại'}</span></div>
      <div className="chatBody">
        <SelectableLines content={content} selected={selected} onSelect={onSelect} highlightMode={highlightMode} highlightMark={highlightMark} renderLine={(line) => {
          const m = line.match(/^(\d{1,2}:\d{2})\s+([^:]+):\s*(.*)$/);
          if (m) {
            const who = (m[2]||'').trim();
            const side = /bảo|bao/i.test(who) ? 'me' : 'other';
            const body = highlightMark && m[3] ? renderWithMark(m[3], highlightMark) : m[3];
            return <div className={'chatBubble ' + side}><div>{body}</div><div className="chatMeta">{m[1] + ' · ' + who}</div></div>;
          }
          return (line ? renderWithMark(line, highlightMark) : '\u00A0');
        }} />
      </div>
      <div className="chatFoot">Tài liệu hư cấu dùng cho trò chơi.</div>
    </div>
  );
}

function ReceiptDoc({ doc, content, selected, onSelect, highlightMode, highlightMark }: { doc:any; content:string; selected:string|null; onSelect:(t:string)=>void } & HighlightProps) {
  return (
    <div className="receiptDoc">
      <div className="rTitle">{doc.title}</div>
      <hr />
      <SelectableLines content={content} selected={selected} onSelect={onSelect} highlightMode={highlightMode} highlightMark={highlightMark} />
      <hr />
      <div className="fiction">Tài liệu hư cấu dùng cho trò chơi.</div>
    </div>
  );
}

function PhotoDoc({ doc, content, slug, selected, onSelect, highlightMode, highlightMark }: { doc:any; content:string; slug?: string; selected:string|null; onSelect:(t:string)=>void } & HighlightProps) {
  const imageList: string[] = Array.isArray(doc.images) && doc.images.length
    ? doc.images.filter((x: any) => typeof x === 'string' && x.trim())
    : (doc.image ? [doc.image] : []);
  if (imageList.length > 0) {
    return (
      <div className="a4doc" style={{ width: 'min(820px, 100%)' }}>
        <div className="head">
          <div>
            <div style={{ fontWeight: 700 }}>CƠ QUAN ĐIỀU TRA (HƯ CẤU)</div>
            <div>HỒ SƠ HIỆN TRƯỜNG</div>
          </div>
          <div>
            <div><b>Số hồ sơ:</b> {doc.code || metaCode(doc)}</div>
          </div>
        </div>
        <h3>{doc.title}</h3>
        <div style={{ margin: '0 0 18px', display: 'grid', gap: 10 }}>
          {imageList.map((src: string, i: number) => (
            <div key={i} style={{ border: '1px solid #b9b09f', background: '#e9e4d8', padding: 10 }}>
              <img src={src} alt={`${doc.title} ${i + 1}`} style={{ display: 'block', width: '100%', height: 'auto', maxHeight: '62vh', objectFit: 'contain', background: '#d9d2c2' }} />
            </div>
          ))}
        </div>
        <div className="body">
          <SelectableLines content={content} selected={selected} onSelect={onSelect} highlightMode={highlightMode} highlightMark={highlightMark} />
        </div>
        <div className="fiction">Tài liệu hư cấu dùng cho trò chơi.</div>
      </div>
    );
  }
  return (
    <div className="photoDoc">
      <div className="photoFrame">
        <div style={{color:'#9aa6b2',fontSize:12,marginBottom:10,textTransform:'uppercase',letterSpacing:'.12em'}}>{doc.type === 'photo' ? 'Ảnh / hiện trường' : doc.type}</div>
        <h3 style={{margin:'0 0 12px',fontFamily:'Oswald,sans-serif',fontSize:28,color:'#f1ece2'}}>{doc.title}</h3>
        <div className="missingAsset photoMissing">
          <b>Chưa có tệp ảnh cho tài liệu này.</b>
          <span>Cần bổ sung: <code>/img/{slug || 'case'}/doc-{doc.id}.jpg</code> (JPG/PNG, 1200×1600 px, 200–800 KB).</span>
        </div>
        <div className="photoCaption">
          <SelectableLines content={content} selected={selected} onSelect={onSelect} highlightMode={highlightMode} highlightMark={highlightMark} />
        </div>
        <div className="fiction">Tài liệu hư cấu dùng cho trò chơi.</div>
      </div>
    </div>
  );
}

function metaCode(doc: any) {
  return String(doc.code || doc.id?.toUpperCase?.() || 'ẢNH');
}

function NewspaperDoc({ doc, content, selected, onSelect, highlightMode, highlightMark }: { doc:any; content:string; selected:string|null; onSelect:(t:string)=>void } & HighlightProps) {
  const np = doc.newspaper || {};
  const masthead = np.masthead || 'TIN ĐIỀU TRA';
  const headline = np.headline || doc.title;
  const dateline = np.dateline || doc.description || '';
  return (
    <div className="newsDoc">
      <div className="newsTop"><span>{np.issue || 'SỐ ĐẶC BIỆT'}</span><span>{doc.code || metaCode(doc)}</span></div>
      <div className="newsMasthead">{masthead}</div>
      <h3 className="newsHeadline">{headline}</h3>
      {np.subhead ? <div className="newsSub">{np.subhead}</div> : null}
      <div className="newsMeta">
        {np.byline ? <span>{np.byline}</span> : null}
        {dateline ? <span>{dateline}</span> : null}
      </div>
      <div className="newsBody">
        <SelectableLines content={content} selected={selected} onSelect={onSelect} highlightMode={highlightMode} highlightMark={highlightMark} />
      </div>
      <div className="fiction">Tài liệu hư cấu dùng cho trò chơi.</div>
    </div>
  );
}

function HandwritingDoc({ doc, content, selected, onSelect, highlightMode, highlightMark }: { doc:any; content:string; selected:string|null; onSelect:(t:string)=>void } & HighlightProps) {
  return (
    <div className="handDoc">
      <div className="handSheet">
        <div className="handHead"><span>{doc.code || metaCode(doc)}</span><span>{doc.title}</span></div>
        <div className="handBody">
          <SelectableLines content={content} selected={selected} onSelect={onSelect} highlightMode={highlightMode} highlightMark={highlightMark} />
        </div>
        <div className="fiction">Tài liệu hư cấu dùng cho trò chơi.</div>
      </div>
    </div>
  );
}

function AudioDoc({ doc, content, slug, selected, onSelect, highlightMode, highlightMark }: { doc:any; content:string; slug?: string; selected:string|null; onSelect:(t:string)=>void } & HighlightProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [cur, setCur] = useState(0);
  const [dur, setDur] = useState(Number(doc.audioDurationSeconds) || 0);
  const hasUrl = typeof doc.audioUrl === 'string' && doc.audioUrl.trim().length > 0;
  const bars = useMemo(() => {
    const seed = `${doc.id}:${doc.title}`;
    let h = 7;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    return Array.from({ length: 64 }, () => {
      h ^= h << 13; h ^= h >>> 17; h ^= h << 5; h = h >>> 0;
      return Math.round(18 + (h % 80));
    });
  }, [doc.id, doc.title]);
  useEffect(() => {
    const a = audioRef.current;
    if (a) a.playbackRate = speed;
  }, [speed, hasUrl]);
  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) { void a.play().catch(() => undefined); } else { a.pause(); }
  };
  const fmt = (s: number) => {
    if (!Number.isFinite(s) || s < 0) s = 0;
    const m = Math.floor(s / 60);
    const ss = Math.floor(s % 60);
    return `${m}:${String(ss).padStart(2, '0')}`;
  };
  const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
  return (
    <div className="audioDoc">
      <div className="audioCard">
        <div className="audioKicker">Bản ghi âm · {doc.code || metaCode(doc)}</div>
        <h3>{doc.title}</h3>
        {hasUrl ? (
          <audio
            ref={audioRef}
            src={doc.audioUrl}
            preload="metadata"
            onTimeUpdate={(e) => setCur(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (Number.isFinite(d)) setDur(d); }}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => { setPlaying(false); setCur(0); }}
          />
        ) : null}
        <div className="audioPlayer">
          <button type="button" className="audioPlay" disabled={!hasUrl} onClick={toggle} aria-label={playing ? 'Tạm dừng' : 'Phát'}>
            {playing ? '❚❚' : '▶'}
          </button>
          <div
            className="audioWave"
            aria-hidden="true"
            onClick={(e) => {
              const a = audioRef.current;
              if (!hasUrl || !a || !dur) return;
              const r = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
              a.currentTime = ratio * dur;
            }}
          >
            {bars.map((h, i) => <span key={i} style={{ height: `${h}%` }} className={i / bars.length * 100 <= pct ? 'on' : ''} />)}
          </div>
          <span className="audioTime">{fmt(cur)} / {fmt(dur)}</span>
        </div>
        <div className="audioControls">
          <span>Tốc độ</span>
          {[0.75, 1, 1.25, 1.5, 2].map((s) => (
            <button key={s} type="button" className={speed === s ? 'on' : ''} onClick={() => setSpeed(s)}>{s}x</button>
          ))}
        </div>
        {!hasUrl ? (
          <div className="missingAsset">
            <b>Chưa có tệp âm thanh cho tài liệu này.</b>
            <span>Cần bổ sung: <code>/audio/{slug || 'case'}/{doc.id}.mp3</code> (MP3 128kbps, 30 giây–3 phút, ~0.5–3 MB).</span>
          </div>
        ) : null}
      </div>
      <div className="audioTranscript">
        <div className="audioTransTitle">Lời thoại / bản gỡ</div>
        <SelectableLines content={content} selected={selected} onSelect={onSelect} highlightMode={highlightMode} highlightMark={highlightMark} />
      </div>
    </div>
  );
}

export function DocPagePreview({ doc, content, pages, slug }: { doc: any; content?: string; pages?: string[] | null; slug?: string }) {
  const bodyContent = content ?? doc?.content ?? doc?.description ?? '';
  const layout = resolveDocLayout(doc);
  const type = doc?.type;
  const tpl = doc?.template || (
    type === 'message' || type === 'chat' ? 'chat'
    : type === 'receipt' ? 'receipt'
    : (type === 'photo' || type === 'camera' || type === 'cctv') ? 'photo'
    : type === 'newspaper' ? 'newspaper'
    : type === 'handwriting' ? 'handwriting'
    : type === 'audio' ? 'audio'
    : (type === 'statement' || type === 'testimony' || type === 'interrogation') ? 'a4-statement'
    : 'a4'
  );
  const noop = () => {};
  const hp = { highlightMode: false, highlightMark: null };
  if (layout === 'receipt') return <ReceiptPaper doc={doc} content={bodyContent} selected={null} onSelect={noop} {...hp} variant="board" />;
  if (layout === 'chat') return <ChatScreenshot doc={doc} content={bodyContent} selected={null} onSelect={noop} {...hp} variant="board" />;
  if (layout === 'note') return <NotePaper doc={doc} content={bodyContent} selected={null} onSelect={noop} {...hp} variant="board" />;
  const hasImages = (Array.isArray(doc?.images) && doc.images.length > 0) || !!doc?.image;
  if (layout === 'photo' || hasImages) return <PhotoPaper doc={doc} content={bodyContent} slug={slug} selected={null} onSelect={noop} {...hp} variant="board" />;
  if (tpl === 'chat') return <ChatDoc doc={doc} content={bodyContent} selected={null} onSelect={noop} {...hp} />;
  if (tpl === 'receipt') return <ReceiptDoc doc={doc} content={bodyContent} selected={null} onSelect={noop} {...hp} />;
  if (tpl === 'newspaper') return <NewspaperDoc doc={doc} content={bodyContent} selected={null} onSelect={noop} {...hp} />;
  if (tpl === 'handwriting') return <HandwritingDoc doc={doc} content={bodyContent} selected={null} onSelect={noop} {...hp} />;
  if (tpl === 'audio') return <AudioDoc doc={doc} content={bodyContent} slug={slug} selected={null} onSelect={noop} {...hp} />;
  if (tpl === 'a4-statement') return <A4Doc doc={doc} content={bodyContent} pages={pages ?? null} selected={null} onSelect={noop} isStatement {...hp} />;
  return <A4Doc doc={doc} content={bodyContent} pages={pages ?? null} selected={null} onSelect={noop} {...hp} />;
}

export function DocWindow({ doc, opened, content, pages, slug, collectedEvidence, onOpen, onClose, evidenceId, onPutEvidenceInTray, onPutSelection, isFlow2, trayFull, canAddToTray }: {
  doc: any;
  opened: boolean;
  content?: string;
  pages?: string[] | null;
  slug?: string;
  collectedEvidence: any[];
  onOpen: (id: string) => void;
  onClose: () => void;
  evidenceId?: string | null;
  onPutEvidenceInTray?: (evidenceId: string) => void;
  onPutSelection?: (sel: { docId: string; docTitle: string; text: string }) => TrayPutResult;
  isFlow2?: boolean;
  trayFull?: boolean;
  canAddToTray?: boolean;
}) {
  const [selectedLine, setSelectedLine] = useState<string | null>(null);
  const [highlighterOn, setHighlighterOn] = useState(false);
  const [highlightMark, setHighlightMark] = useState<string | null>(null);
  const [hlMsg, setHlMsg] = useState('');
  const hlTimerRef = useRef<any>(null);
  const lastPartialRef = useRef(0);
  useEffect(() => {
    setSelectedLine(null);
    setHighlightMark(null);
    setHlMsg('');
    setHighlighterOn(false);
  }, [doc?.id]);
  useEffect(() => () => { if (hlTimerRef.current) clearTimeout(hlTimerRef.current); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const bodyContent = content ?? '';
  const docMeta = getMetaFromContent(bodyContent);
  const docCode = doc.code || docMeta.so || String(doc.id || '').toUpperCase();

  const setHlMessage = (m: string) => {
    setHlMsg(m);
    if (hlTimerRef.current) clearTimeout(hlTimerRef.current);
    hlTimerRef.current = window.setTimeout(() => setHlMsg(''), 3200);
  };

  const addPassage = (raw: string) => {
    const text = String(raw ?? '').replace(/\s+/g, ' ').trim();
    if (!text || !onPutSelection) return;
    if (trayFull) { setHlMessage('Hai ô chứng cứ đã đủ. Bỏ bớt 1 ô ở khay trình bày để đổi.'); return; }
    const res = onPutSelection({ docId: doc.id, docTitle: doc.title, text });
    if (res === 'full') {
      setHlMessage('Hai ô chứng cứ đã đủ. Bỏ bớt 1 ô ở khay trình bày để đổi.');
    } else if (res === 'dup') {
      setSelectedLine(text); setHighlightMark(text);
      setHlMessage('Đoạn này đã có trong khay trình bày.');
    } else {
      setSelectedLine(text); setHighlightMark(text);
      setHlMessage('Đã đánh dấu và đưa vào khay trình bày.');
    }
  };

  const handleLineSelect = (t: string) => {
    if (!highlighterOn) { setSelectedLine(t); return; }
    if (Date.now() - lastPartialRef.current < 300) return;
    addPassage(t);
  };

  const handleDocMouseUp = () => {
    if (!highlighterOn) return;
    const raw = window.getSelection?.()?.toString?.() ?? '';
    const text = raw.replace(/\s+/g, ' ').trim();
    if (text.length < 2) return;
    lastPartialRef.current = Date.now();
    addPassage(text);
  };

  const renderBody = () => {
    if (!opened || content === undefined) {
      return (
        <div className="a4doc" style={{minHeight:320,display:'grid',placeItems:'center',textAlign:'center'}}>
          <div>
            <Search className="mx-auto h-8 w-8 opacity-50" />
            <p style={{marginTop:12}}>Tài liệu này chưa được mở.</p>
            <button onClick={() => onOpen(doc.id)} style={{marginTop:14,padding:'10px 18px',border:0,background:'#b3261e',color:'#fff',font:'600 15px Oswald,sans-serif',cursor:'pointer'}}>Mở tài liệu</button>
          </div>
        </div>
      );
    }

    const layout = resolveDocLayout(doc);
    const type = doc.type;
    const tpl = doc.template || (
      type === 'message' || type === 'chat' ? 'chat'
      : type === 'receipt' ? 'receipt'
      : (type === 'photo' || type === 'camera' || type === 'cctv') ? 'photo'
      : type === 'newspaper' ? 'newspaper'
      : type === 'handwriting' ? 'handwriting'
      : type === 'audio' ? 'audio'
      : (type === 'statement' || type === 'testimony' || type === 'interrogation') ? 'a4-statement'
      : 'a4'
    );
    const hp = { highlightMode: highlighterOn, highlightMark };
    if (layout === 'receipt') return <ReceiptPaper doc={doc} content={bodyContent} selected={selectedLine} onSelect={handleLineSelect} {...hp} variant="modal" />;
    if (layout === 'chat') return <ChatScreenshot doc={doc} content={bodyContent} selected={selectedLine} onSelect={handleLineSelect} {...hp} variant="modal" />;
    if (layout === 'note') return <NotePaper doc={doc} content={bodyContent} selected={selectedLine} onSelect={handleLineSelect} {...hp} variant="modal" />;
    const hasImages = (Array.isArray(doc?.images) && doc.images.length > 0) || !!doc?.image;
    if (layout === 'photo' || hasImages) return <PhotoPaper doc={doc} content={bodyContent} slug={slug} selected={selectedLine} onSelect={handleLineSelect} {...hp} variant="modal" />;
    if (tpl === 'chat') return <ChatDoc doc={doc} content={bodyContent} selected={selectedLine} onSelect={handleLineSelect} {...hp} />;
    if (tpl === 'receipt') return <ReceiptDoc doc={doc} content={bodyContent} selected={selectedLine} onSelect={handleLineSelect} {...hp} />;
    if (tpl === 'newspaper') return <NewspaperDoc doc={doc} content={bodyContent} selected={selectedLine} onSelect={handleLineSelect} {...hp} />;
    if (tpl === 'handwriting') return <HandwritingDoc doc={doc} content={bodyContent} selected={selectedLine} onSelect={handleLineSelect} {...hp} />;
    if (tpl === 'audio') return <AudioDoc doc={doc} content={bodyContent} slug={slug} selected={selectedLine} onSelect={handleLineSelect} {...hp} />;
    if (tpl === 'a4-statement') return <A4Doc doc={doc} content={bodyContent} pages={pages} selected={selectedLine} onSelect={handleLineSelect} isStatement {...hp} />;
    return <A4Doc doc={doc} content={bodyContent} pages={pages} selected={selectedLine} onSelect={handleLineSelect} {...hp} />;
  };

  const allowTray = canAddToTray ?? isFlow2; // legacy/default: keep old behavior unless explicitly disabled
  const canPut = !!allowTray && !!selectedLine && selectedLine.trim().length > 0 && !trayFull;
  const putSelection = () => {
    if (!selectedLine) return;
    const sel = { docId: doc.id, docTitle: doc.title, text: selectedLine };
    if (onPutSelection) onPutSelection(sel);
    else if (onPutEvidenceInTray && evidenceId) onPutEvidenceInTray(evidenceId);
    onClose();
  };

  return (
    <div className="viewerOverlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="viewerTop" onClick={(e) => e.stopPropagation()}>
        <div className="viewerTopLeft">
          <span className="viewerCode">{docCode}</span>
          <span className="viewerTitle">{doc.title}</span>
        </div>
        <div className="viewerTopRight">
          {opened && allowTray ? (
            <button
              type="button"
              className={`viewerTool ${highlighterOn ? 'on' : ''}`}
              aria-pressed={highlighterOn}
              onClick={() => {
                const next = !highlighterOn;
                setHighlighterOn(next);
                setHlMessage(next
                  ? 'Bút dạ quang: bấm một dòng hoặc bôi đen một đoạn để đưa vào khay trình bày.'
                  : 'Đã tắt bút dạ quang.');
              }}
            >
              <span className="hlDot" aria-hidden="true" /> Bút dạ quang: {highlighterOn ? 'BẬT' : 'TẮT'}
            </button>
          ) : null}
          <button type="button" className="viewerClose" onClick={onClose}>Đóng (Esc)</button>
        </div>
      </div>
      <div className="viewerDocWrap" onClick={(e) => e.stopPropagation()} onMouseUp={handleDocMouseUp}>
        {hlMsg ? <div className="hlToast" role="status">{hlMsg}</div> : null}
        {renderBody()}
      </div>
      <div className="viewerBar">
        {canPut ? (
          <button className="red" onClick={putSelection}>{highlighterOn ? 'Đưa đoạn đã chọn vào khay' : 'Đưa vào ô chứng cứ'}</button>
        ) : null}
        {trayFull && selectedLine && selectedLine.trim().length > 0 ? (
          <span style={{color:'#e8d9c2',font:'13px "Be Vietnam Pro",sans-serif',alignSelf:'center'}}>Hai ô chứng cứ đã đủ. Bỏ bớt 1 ô để đổi.</span>
        ) : null}
        <button onClick={onClose}>Đóng (Esc)</button>
      </div>
    </div>
  );
}

/* ================== Cửa sổ Hồ sơ nghi phạm ================== */
export function SuspectWindow({ suspect, node, asked, repliesForSuspect, onAsk, onClose }: {
  suspect: any;
  node: any;
  asked: string[];
  repliesForSuspect: Record<string, ReplyEntry>;
  onAsk: (suspectId: string, optionId: string) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const suspectId = suspect.id;
  const askedSet = new Set(asked ?? []);
  const renderOptions = (options: any[]) => options.map((opt) => {
    const reply = repliesForSuspect[opt.id];
    const isAsked = askedSet.has(opt.id) || Boolean(reply);
    return (
      <div key={opt.id} style={{border:'1px solid #cdbb98',background:'#fbf7ee',padding:'14px 16px'}}>
        <div style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'flex-start'}}>
          <p style={{margin:0,font:'500 15px/1.5 "Be Vietnam Pro",sans-serif',color:'#1f1a14'}}>{opt.label}</p>
          <button onClick={() => onAsk(suspectId, opt.id)} style={{border:0,background:'#b3261e',color:'#fff',padding:'8px 12px',font:'600 13px Oswald,sans-serif',cursor:'pointer',whiteSpace:'nowrap'}}>{isAsked ? 'Hỏi lại' : 'Hỏi'}</button>
        </div>
        {reply ? (
          <div style={{marginTop:10,paddingTop:10,borderTop:'1px dashed #cdbb98'}}>
            <p style={{margin:0,font:'14px/1.7 "Be Vietnam Pro",sans-serif',color:'#3e372f'}}><b style={{color:'#8a2a1f'}}>Trả lời:</b> {reply.response}</p>
            {reply.revealNote ? <p style={{margin:'8px 0 0',font:'13px/1.6 "Be Vietnam Pro",sans-serif',color:'#4f6a3a'}}><b>Ghi chú:</b> {reply.revealNote}</p> : null}
          </div>
        ) : null}
        {opt.nextOptions?.length ? <div style={{marginTop:10,marginLeft:14,display:'grid',gap:10}}>{renderOptions(opt.nextOptions)}</div> : null}
      </div>
    );
  });
  return (
    <div className="viewerOverlay" onClick={onClose} role="dialog" aria-modal="true">
      <div onClick={(e) => e.stopPropagation()} style={{width:'min(980px,100%)',margin:'24px auto',background:'#f4eedf',color:'#1f1a14',boxShadow:'0 10px 40px #000a'}}>
        <div style={{padding:'22px 24px',borderBottom:'2px solid #c9b48a',background:'#efe6cf',display:'flex',gap:18,alignItems:'flex-start',flexWrap:'wrap'}}>
          {suspect.avatar ? <img src={suspect.avatar} alt={suspect.name} style={{width:96,height:120,objectFit:'cover',background:'#d8ccb3',border:'4px solid #fff',boxShadow:'0 4px 10px #0003'}} /> : <div style={{width:96,height:120,background:'#d8ccb3',border:'4px solid #fff',boxShadow:'0 4px 10px #0003',display:'grid',placeItems:'center',font:'700 34px Oswald,sans-serif',color:'#6b3f2f'}}>{(suspect.name ?? '').split(' ').slice(-1)[0]?.[0] ?? '?'}</div>}
          <div style={{flex:1,minWidth:240}}>
            <div style={{font:'700 11px Oswald,sans-serif',letterSpacing:'.16em',color:'#8a2a1f',textTransform:'uppercase'}}>Hồ sơ nghi phạm</div>
            <h3 style={{margin:'4px 0 6px',font:'700 34px Oswald,sans-serif',lineHeight:1.1}}>{suspect.name}</h3>
            <div style={{font:'15px/1.6 "Be Vietnam Pro",sans-serif',color:'#4f473d'}}>{suspect.role}{suspect.age ? ` · ${suspect.age} tuổi` : ''}</div>
            {suspect.bio ? <p style={{margin:'10px 0 0',font:'15px/1.7 "Be Vietnam Pro",sans-serif'}}>{suspect.bio}</p> : null}
            {suspect.alibi ? <p style={{margin:'8px 0 0',font:'14px/1.7 "Be Vietnam Pro",sans-serif'}}><b>Alibi:</b> {suspect.alibi}</p> : null}
            {suspect.motive ? <p style={{margin:'6px 0 0',font:'14px/1.7 "Be Vietnam Pro",sans-serif'}}><b>Động cơ:</b> {suspect.motive}</p> : null}
          </div>
        </div>
        <div style={{padding:'22px 24px 28px'}}>
          <div style={{font:'700 12px Oswald,sans-serif',letterSpacing:'.14em',color:'#8a2a1f',textTransform:'uppercase',marginBottom:10}}>Lời khai / Thẩm vấn</div>
          {node?.intro ? <p style={{margin:'0 0 14px',font:'15px/1.7 "Be Vietnam Pro",sans-serif',color:'#5a3d2f'}}>{node.intro}</p> : null}
          <div style={{display:'grid',gap:12}}>
            {node?.options?.length ? renderOptions(node.options ?? []) : <p style={{font:'14px "Be Vietnam Pro",sans-serif',color:'#5a5045'}}>Nghi phạm này chưa có lời khai để thẩm vấn.</p>}
          </div>
        </div>
      </div>
      <div className="viewerBar">
        <button onClick={onClose}>Đóng (Esc)</button>
      </div>
    </div>
  );
}


/* ================== Cửa sổ Sổ tay ================== */
export function NotebookWindow({ notes, onNotesChange, onClose }: {
  notes: string;
  onNotesChange: (v: string) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="viewerOverlay" onClick={onClose} role="dialog" aria-modal="true">
      <div onClick={(e) => e.stopPropagation()} style={{width:'min(860px,100%)',margin:'24px auto',background:'#f4eedf',color:'#1f1a14',boxShadow:'0 10px 40px #000a'}}>
        <div style={{padding:'18px 24px',borderBottom:'2px solid #c9b48a',display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,background:'#efe6cf'}}>
          <div>
            <div style={{font:'700 11px Oswald,sans-serif',letterSpacing:'.16em',color:'#8a2a1f',textTransform:'uppercase'}}>Sổ tay điều tra</div>
            <h3 style={{margin:'4px 0 0',font:'700 28px Oswald,sans-serif'}}>Ghi chú vụ án</h3>
          </div>
          <div style={{font:'13px "Be Vietnam Pro",sans-serif',color:'#5a5045'}}>Tự lưu khi dừng gõ</div>
        </div>
        <div style={{padding:'20px 24px 28px'}}>
          <textarea
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            style={{width:'100%',minHeight:'56vh',resize:'vertical',border:'1px solid #cdbb98',background:'repeating-linear-gradient(#fbf7ee 0 34px,#d8ceb8 34px 35px)',color:'#1f1a14',padding:'0 18px',font:'16px/35px "Be Vietnam Pro",sans-serif',outline:'none'}}
            placeholder="Ghi lại manh mối, mâu thuẫn, câu hỏi cần kiểm tra..."
          />
        </div>
      </div>
      <div className="viewerBar">
        <button onClick={onClose}>Đóng (Esc)</button>
      </div>
    </div>
  );
}

/* ================== Cửa sổ Bảng ghim (legacy) ================== */
export function BoardWindow({ collectedEvidence, boardLinks, boardA, setBoardA, boardB, setBoardB, onMakeBoardLink, boardMsg, onClose }: {
  collectedEvidence: any[];
  boardLinks: any[];
  boardA: string;
  setBoardA: (v: string) => void;
  boardB: string;
  setBoardB: (v: string) => void;
  onMakeBoardLink: () => void;
  boardMsg: string | null;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="viewerOverlay" onClick={onClose} role="dialog" aria-modal="true">
      <div onClick={(e) => e.stopPropagation()} style={{width:'min(980px,100%)',margin:'24px auto',background:'#f4eedf',color:'#1f1a14',boxShadow:'0 10px 40px #000a'}}>
        <div style={{padding:'18px 24px',borderBottom:'2px solid #c9b48a',background:'#efe6cf'}}>
          <div style={{font:'700 11px Oswald,sans-serif',letterSpacing:'.16em',color:'#8a2a1f',textTransform:'uppercase'}}>Bảng liên kết</div>
          <h3 style={{margin:'4px 0 0',font:'700 28px Oswald,sans-serif'}}>Nối manh mối</h3>
        </div>
        <div style={{padding:'22px 24px 28px',display:'grid',gap:16}}>
          <p style={{margin:0,font:'14px/1.7 "Be Vietnam Pro",sans-serif',color:'#4f473d'}}>Chọn 2 chứng cứ có liên hệ để kiểm tra lập luận.</p>
          <div style={{display:'grid',gridTemplateColumns:'1fr auto 1fr',gap:12,alignItems:'end'}}>
            <label style={{display:'grid',gap:6}}>
              <span style={{font:'700 12px Oswald,sans-serif',letterSpacing:'.08em',color:'#5a3d2f'}}>CHỨNG CỨ A</span>
              <select value={boardA} onChange={(e)=>setBoardA(e.target.value)} style={{padding:'10px 12px',border:'1px solid #cdbb98',background:'#fbf7ee',font:'14px "Be Vietnam Pro",sans-serif'}}>
                <option value="">-- Chọn --</option>
                {collectedEvidence.map((ev:any)=>(<option key={ev.id} value={ev.id}>{ev.label || ev.id}</option>))}
              </select>
            </label>
            <div style={{paddingBottom:10,font:'700 18px Oswald,sans-serif',color:'#8a2a1f'}}>+</div>
            <label style={{display:'grid',gap:6}}>
              <span style={{font:'700 12px Oswald,sans-serif',letterSpacing:'.08em',color:'#5a3d2f'}}>CHỨNG CỨ B</span>
              <select value={boardB} onChange={(e)=>setBoardB(e.target.value)} style={{padding:'10px 12px',border:'1px solid #cdbb98',background:'#fbf7ee',font:'14px "Be Vietnam Pro",sans-serif'}}>
                <option value="">-- Chọn --</option>
                {collectedEvidence.map((ev:any)=>(<option key={ev.id} value={ev.id}>{ev.label || ev.id}</option>))}
              </select>
            </label>
          </div>
          <div>
            <button onClick={onMakeBoardLink} disabled={!boardA || !boardB || boardA===boardB} style={{border:0,background:'#b3261e',color:'#fff',padding:'10px 18px',font:'600 14px Oswald,sans-serif',cursor:(!boardA||!boardB||boardA===boardB)?'not-allowed':'pointer',opacity:(!boardA||!boardB||boardA===boardB)?0.5:1}}>Kiểm tra liên kết</button>
          </div>
          {boardMsg ? <p style={{margin:0,font:'14px/1.7 "Be Vietnam Pro",sans-serif',color:'#8a2a1f'}}>{boardMsg}</p> : null}
          <div>
            <div style={{font:'700 12px Oswald,sans-serif',letterSpacing:'.1em',color:'#5a3d2f',marginBottom:8}}>CÁC LIÊN KẾT ĐÃ TÌM RA</div>
            <div style={{display:'grid',gap:8}}>
              {(boardLinks ?? []).filter((l:any)=>l?.ok).map((l:any, i:number)=>{
                const a = collectedEvidence.find((e:any)=>e.id===l.a); const b = collectedEvidence.find((e:any)=>e.id===l.b);
                return (
                  <div key={i} style={{padding:'10px 12px',border:'1px solid #cdbb98',background:'#fbf7ee',font:'14px/1.6 "Be Vietnam Pro",sans-serif'}}>
                    <b>{a?.label || l.a}</b> <span style={{color:'#8a2a1f'}}>↔</span> <b>{b?.label || l.b}</b>
                    {l.explanation ? <div style={{marginTop:4,color:'#4f473d',fontSize:13}}>{l.explanation}</div> : null}
                  </div>
                );
              })}
              {!(boardLinks ?? []).some((l:any)=>l?.ok) && <p style={{margin:0,font:'13px "Be Vietnam Pro",sans-serif',color:'#7a7166'}}>Chưa có liên kết đúng.</p>}
            </div>
          </div>
        </div>
      </div>
      <div className="viewerBar">
        <button onClick={onClose}>Đóng (Esc)</button>
      </div>
    </div>
  );
}

/* ================== Cửa sổ Timeline (dòng thời gian) ================== */

/** Cửa sổ Dòng thời gian: sắp xếp sự kiện và kiểm tra thứ tự. */
export function TimelineWindow({ timelineItems, timelineOrder, onMove, onCheck, timelineResult, onClose }: {
  timelineItems: any[];
  timelineOrder: string[];
  onMove: (index: number, dir: -1 | 1) => void;
  onCheck: () => void;
  timelineResult: any;
  onClose: () => void;
}) {
  const ordered = timelineOrder.flatMap((id) => timelineItems.filter((t) => t && t.id === id));
  const rest = timelineItems.filter((t) => !timelineOrder.includes(t ? t.id : ""));
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-lg bg-[#1B2531] shadow-2xl border border-[#354150]">
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#354150]">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C6A36A]">Dòng thời gian</p>
            <p className="truncate text-sm font-semibold text-[#E8E1D5]">Sắp xếp sự kiện</p>
          </div>
          <button onClick={onClose} className="text-[#8793A2] hover:text-[#C6A36A]"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-5 space-y-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C6A36A]">Thứ tự hiện tại</p>
            {ordered.length === 0 ? <p className="mt-2 text-sm text-[#8793A2]">Chưa có sự kiện nào.</p> : (
              <ol className="mt-2 space-y-2">
                {ordered.map((t, i) => (
                  <li key={t.id} className="flex items-center justify-between gap-2 rounded-lg border border-[#354150] bg-[#222D3A] px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-sm text-[#E8E1D5]">{t.label}</p>
                      <p className="text-xs text-[#8793A2]">{t.time}</p>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => onMove(i, -1)} disabled={i === 0} className="dc-btn dc-btn-ghost !py-1.5 !px-2 text-xs">↑</button>
                      <button onClick={() => onMove(i, 1)} disabled={i === ordered.length - 1} className="dc-btn dc-btn-ghost !py-1.5 !px-2 text-xs">↓</button>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
          {rest.length > 0 ? (
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C6A36A]">Các sự kiện chưa đặt</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {rest.map((t) => <span key={t.id} className="rounded-lg border border-[#354150] bg-[#222D3A] px-3 py-1 text-xs text-[#E8E1D5]">{t.label}</span>)}
              </div>
            </div>
          ) : null}
          <button onClick={onCheck} className="dc-btn dc-btn-primary"><Clock className="h-4 w-4" />Kiểm tra thứ tự</button>
          {timelineResult ? (
            <div className={`rounded-lg border px-4 py-2 text-sm ${timelineResult.solved ? "border-[#C6A36A]/30 bg-[#C6A36A]/10 text-[#C6A36A]" : "border-rose-400/30 bg-rose-500/10 text-rose-200"}`}>
              {timelineResult.solved ? "Dòng thời gian đã chính xác!" : `Đúng ${timelineResult.correctCount ?? 0}/${timelineResult.total ?? 0} sự kiện.`}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ================== Cửa sổ Hints (gợi ý) ================== */

/** Cửa sổ Gợi ý: mở các gợi ý theo trình tự cấp. */
export function HintsWindow({ hintCatalog, revealedHints, onUnlockHint, hintBusy, onClose }: {
  hintCatalog: any[];
  revealedHints: any[];
  onUnlockHint: (hintId: string) => void;
  hintBusy: string | null;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="viewerOverlay" onClick={onClose} role="dialog" aria-modal="true">
      <div onClick={(e) => e.stopPropagation()} style={{width:'min(860px,100%)',margin:'24px auto',background:'#f4eedf',color:'#1f1a14',boxShadow:'0 10px 40px #000a'}}>
        <div style={{padding:'18px 24px',borderBottom:'2px solid #c9b48a',display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,background:'#efe6cf'}}>
          <div>
            <div style={{font:'700 11px Oswald,sans-serif',letterSpacing:'.16em',color:'#8a2a1f',textTransform:'uppercase'}}>Hỗ trợ điều tra</div>
            <h3 style={{margin:'4px 0 0',font:'700 28px Oswald,sans-serif'}}>Gợi ý</h3>
          </div>
          <div style={{font:'13px "Be Vietnam Pro",sans-serif',color:'#5a5045'}}>Mở gợi ý sẽ trừ điểm</div>
        </div>
        <div style={{padding:'22px 24px 28px',display:'grid',gap:14}}>
          {(hintCatalog ?? []).map((h) => {
            const revealed = (revealedHints ?? []).find((x) => x && x.id === h.id);
            return (
              <div key={h.id} style={{border:'1px solid #cdbb98',background: revealed ? '#fbf7ee' : '#f7f1e2',padding:'16px 18px'}}>
                <div style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'flex-start',flexWrap:'wrap'}}>
                  <div>
                    <div style={{font:'700 16px Oswald,sans-serif',color:'#1f1a14'}}>Gợi ý {h.level ?? ''}</div>
                    <div style={{marginTop:4,font:'13px "Be Vietnam Pro",sans-serif',color:'#5a5045'}}>
                      Chi phí trừ: {h.cost ?? 0} điểm{h.chapter ? ` · Chương ${h.chapter}` : ''}
                    </div>
                  </div>
                  {!revealed ? (
                    <button onClick={() => onUnlockHint(h.id)} disabled={hintBusy === h.id}
                      style={{border:0,background:'#b3261e',color:'#fff',padding:'9px 14px',font:'600 13px Oswald,sans-serif',cursor: hintBusy===h.id?'wait':'pointer',opacity: hintBusy===h.id?0.7:1}}>
                      {hintBusy === h.id ? 'Đang mở...' : 'Mở gợi ý'}
                    </button>
                  ) : (
                    <span style={{font:'700 12px Oswald,sans-serif',letterSpacing:'.08em',color:'#4f6a3a',textTransform:'uppercase'}}>Đã mở</span>
                  )}
                </div>
                {revealed ? (
                  <p style={{margin:'12px 0 0',font:'15px/1.75 "Be Vietnam Pro",sans-serif',color:'#1f1a14'}}>{revealed.text}</p>
                ) : (
                  <p style={{margin:'12px 0 0',font:'13px "Be Vietnam Pro",sans-serif',color:'#7a7166',fontStyle:'italic'}}>Nội dung gợi ý sẽ hiển thị sau khi mở.</p>
                )}
              </div>
            );
          })}
          {(!hintCatalog || hintCatalog.length === 0) && (
            <p style={{font:'14px "Be Vietnam Pro",sans-serif',color:'#5a5045'}}>Chưa có gợi ý cho vụ này.</p>
          )}
        </div>
      </div>
      <div className="viewerBar">
        <button onClick={onClose}>Đóng (Esc)</button>
      </div>
    </div>
  );
}
