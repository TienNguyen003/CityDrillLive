import React, { useEffect, useRef } from "react";
import "./docRealViews.css";

export type DocLayout = "a4" | "receipt" | "chat" | "photo";

export function resolveDocLayout(doc: any): DocLayout {
  const l = doc?.layout || doc?.template;
  if (l === "receipt" || l === "chat" || l === "photo" || l === "a4") return l;
  const t = doc?.type;
  if (t === "receipt") return "receipt";
  if (t === "message" || t === "chat") return "chat";
  if (t === "photo" || t === "camera" || t === "cctv") return "photo";
  return "a4";
}

function hashDeg(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  const n = Math.abs(h % 5); // 0..4
  return [-2, -1, 0, 1, 2][n] ?? 0;
}

function receiptParse(content: string) {
  const lines = (content || "").replace(/\r\n/g, "\n").split("\n");
  let firstBlank = lines.findIndex((l, i) => i > 0 && l.trim() === "");
  if (firstBlank < 0) firstBlank = Math.min(2, lines.length);
  const header = lines.slice(0, firstBlank).filter((l) => l.trim() !== "");
  const body = lines.slice(firstBlank).filter((l, i, arr) => !(l.trim() === "" && (arr[i - 1] || "").trim() === ""));
  return { header, body };
}

function splitAmount(line: string): { left: string; right: string } | null {
  const m = line.match(/^(.*?)(?:\s{2,}|\.{2,}\s*)([\d.,]+)\s*$/);
  if (m) return { left: (m[1] || '').trim(), right: (m[2] || '').trim() };
  const m2 = line.match(/^(TỔNG CỘNG|THANH TOÁN|TIỀN MẶT|TIỀN THỪA|TỔNG)\s+([\d.,]+)\s*$/i);
  if (m2) return { left: (m2[1] || '').trim(), right: (m2[2] || '').trim() };
  return null;
}

function lineHasExcerpt(line: string, mark: string | null | undefined) {
  if (!mark) return false;
  const m = mark.trim();
  if (!m) return false;
  return line.toLowerCase().includes(m.toLowerCase());
}

export function ReceiptPaper({ doc, content, selected, onSelect, highlightMode, highlightMark, variant = "board" }: {
  doc: any; content: string; selected?: string | null; onSelect?: (t: string) => void;
  highlightMode?: boolean; highlightMark?: string | null; variant?: "board" | "modal";
}) {
  const { header, body } = receiptParse(content || "");
  const deg = hashDeg(String(doc?.id || "r"));
  const isModal = variant === "modal";
  const bodyLines = isModal ? body : body.slice(0, 4);
  const onMouseUp = () => {
    if (highlightMode) return;
    const sel = window.getSelection()?.toString()?.trim();
    if (sel) onSelect?.(sel);
  };
  const mark = highlightMark?.trim() || null;

  return (
    <div className={`receiptPaper ${isModal ? "is-modal" : "is-board"}`} style={{ transform: `rotate(${deg}deg)` }} onMouseUp={onMouseUp}>
      <div className="receiptPaper-inner">
        <div className="receiptPaper-head">
          {header.map((l, i) => <div key={i} className="receiptPaper-headLine">{l}</div>)}
        </div>
        <div className="receiptPaper-rule" />
        <div className="receiptPaper-body">
          {bodyLines.map((l, i) => {
            if (!l.trim()) return <div key={i} className="receiptPaper-gap" />;
            const total = /^(TỔNG CỘNG|THANH TOÁN|TIỀN MẶT|TIỀN THỪA|TỔNG)\b/i.test(l.trim());
            const cols = splitAmount(l);
            const hl = lineHasExcerpt(l, mark) || (!!selected && lineHasExcerpt(l, selected));
            if (cols) {
              return (
                <div key={i} className={`receiptPaper-row ${total ? "is-total" : ""} ${hl ? "is-hl" : ""}`}>
                  {total && <div className="receiptPaper-rule receiptPaper-rule-top" />}
                  <span className="receiptPaper-left">{cols.left}</span>
                  <span className="receiptPaper-right">{cols.right}</span>
                </div>
              );
            }
            return <div key={i} className={`receiptPaper-line ${total ? "is-total" : ""} ${hl ? "is-hl" : ""}`}>{l}</div>;
          })}
        </div>
        {isModal && (
          <>
            <div className="receiptPaper-rule" />
            <div className="receiptPaper-barcode" aria-hidden="true">
              {Array.from({ length: 36 }).map((_, i) => <span key={i} style={{ width: (i % 4 === 0 ? 3 : i % 3 === 0 ? 1 : 2), opacity: i % 5 === 0 ? 0.55 : 0.85 }} />)}
            </div>
            <div className="receiptPaper-foot">* * *</div>
          </>
        )}
      </div>
      {!isModal && <div className="receiptPaper-fade" aria-hidden="true" />}
    </div>
  );
}

export interface ChatMsg { raw: string; deleted: boolean; time: string; sender: string; text: string; }

function cleanChatText(v: string) {
  let t = (v || '').trim();
  if (((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"')) || (t.startsWith('“') && t.endsWith('”')) || (t.startsWith('‘') && t.endsWith('’'))) && t.length >= 2) {
    t = t.slice(1, -1).trim();
  }
  return t;
}

function parseMsgLine(line: string): { deleted: boolean; time: string; sender: string; text: string } | null {
  const raw = (line || '').trim();
  if (!raw) return null;
  let deleted = false;
  let rest = raw;
  if (rest.startsWith('!')) { deleted = true; rest = rest.slice(1).trim(); }
  const delTag = rest.match(/^\[(ĐÃ\s*X[ÓO]A|DA\s*XOA)\]\s*/i);
  if (delTag) { deleted = true; rest = rest.slice(delTag[0].length).trim(); }

  const patterns: RegExp[] = [
    /^(\d{1,2}:\d{2})\s+([^:]+?)\s*:\s*(.+)$/,            // HH:MM Ten: nd
    /^\[(\d{1,2}:\d{2})\]\s*([^:]+?)\s*:\s*(.+)$/,         // [HH:MM] Ten: nd
    /^(\d{1,2}:\d{2})\s*[-–—]\s*([^:]+?)\s*:\s*(.+)$/,   // HH:MM - Ten: nd
    /^([^:()]+?)\s*\((\d{1,2}:\d{2})\)\s*:\s*(.+)$/,      // Ten (HH:MM): nd
  ];
  for (const re of patterns) {
    const m = rest.match(re);
    if (m) {
      // pattern d swaps sender/time
      if (re === patterns[3]) {
        return { deleted, time: (m[2] || '').trim(), sender: (m[1] || '').trim(), text: cleanChatText(m[3] || '') };
      }
      return { deleted, time: (m[1] || '').trim(), sender: (m[2] || '').trim(), text: cleanChatText(m[3] || '') };
    }
  }
  // e) "Tên: nội dung" (no time) - avoid matching plain sentences with colon in middle too aggressively
  const noTime = rest.match(/^([^:]{1,28})\s*:\s*(.+)$/);
  if (noTime) {
    return { deleted, time: '', sender: (noTime[1] || '').trim(), text: cleanChatText(noTime[2] || '') };
  }
  return null;
}

export function parseChatContent(content: string): { caption: string[]; messages: ChatMsg[]; footer: string[] } {
  const lines = (content || "").replace(/\r\n/g, "\n").split("\n");
  const parsed = lines.map((l) => ({ line: l, msg: parseMsgLine(l) }));
  const first = parsed.findIndex((x) => x.msg);
  const last = [...parsed].map((x, i) => ({ x, i })).reverse().find((z) => z.x.msg)?.i ?? -1;
  if (first < 0) return { caption: lines.filter(l=>l.trim()), messages: [], footer: [] };
  const caption = lines.slice(0, first).filter((l) => l.trim() !== "");
  const footer = lines.slice(last + 1).filter((l) => l.trim() !== "");
  const messages: ChatMsg[] = [];
  for (let i = first; i <= last; i++) {
    const p = parsed[i];
    if (!p) continue;
    if (p.msg) {
      messages.push({ raw: p.line, ...p.msg });
    } else if (p.line.trim()) {
      const lastMsg = messages[messages.length - 1];
      if (lastMsg) lastMsg.text += "\n" + p.line;
      else caption.push(p.line);
    }
  }
  return { caption, messages, footer };
}

function inferContact(doc: any): string {
  const metaContact = String(doc?.chatMeta?.contact || '').trim();
  if (metaContact) return metaContact;
  const title = String(doc?.title || '').trim();
  const m = title.match(/với\s*["“']?([^"”']+)["”']?\s*$/i) || title.match(/voi\s*["“']?([^"”']+)["”']?\s*$/i);
  if (m && m[1]) return m[1].trim();
  return 'Không rõ';
}

export function ChatScreenshot({ doc, content, selected, onSelect, highlightMode, highlightMark, variant = "board" }: {
  doc: any; content: string; selected?: string | null; onSelect?: (t: string) => void;
  highlightMode?: boolean; highlightMark?: string | null; variant?: "board" | "modal";
}) {
  const meta = doc?.chatMeta || {};
  const owner = String(meta.owner || "Tôi");
  const contact = inferContact(doc);
  const app = String(meta.app || "zalo").toLowerCase();
  const appLabel = app === "messenger" ? "Messenger" : app === "sms" ? "SMS" : "Zalo";
  const { caption, messages, footer } = parseChatContent(content || "");
  const isModal = variant === "modal";
  const mark = highlightMark?.trim() || null;
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const firstDeletedRef = useRef<HTMLDivElement | null>(null);
  const onMouseUp = () => {
    if (highlightMode) return;
    const sel = window.getSelection()?.toString()?.trim();
    if (sel) onSelect?.(sel);
  };
  const isOwner = (sender: string) => sender.trim().toLowerCase() === owner.trim().toLowerCase();
  const bubbleHl = (msg: ChatMsg) => {
    if (mark && (msg.text.toLowerCase().includes(mark.toLowerCase()) || msg.raw.toLowerCase().includes(mark.toLowerCase()))) return true;
    if (selected && msg.text.toLowerCase().includes(selected.toLowerCase())) return true;
    return false;
  };

  let visibleMessages = isModal ? messages : messages.slice(0, 4);
  if (!isModal && visibleMessages.length === 0 && content && content.trim()) {
    // Fallback: never show "(Không có tin nhắn)" when content is non-empty
    console.warn("chat parse fallback", doc?.id);
    const fallback = (content || '').replace(/\r\n/g,'\n').split('\n').map(l=>l.trim()).filter(Boolean).slice(0,4)
      .map((l)=>({ raw:l, deleted: l.startsWith('!') || /^\[(ĐÃ\s*X[ÓO]A|DA\s*XOA)\]/i.test(l), time:'', sender:contact, text:cleanChatText(l.replace(/^!/,'')) }));
    visibleMessages = fallback;
  }
  const hiddenCount = !isModal ? Math.max(0, messages.length - visibleMessages.length) : 0;
  const firstDeletedIdx = messages.findIndex((m) => m.deleted || bubbleHl(m));

  useEffect(() => {
    if (!isModal) return;
    const t = setTimeout(() => {
      if (firstDeletedRef.current && bodyRef.current) {
        const top = firstDeletedRef.current.offsetTop - 24;
        bodyRef.current.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      }
    }, 60);
    return () => clearTimeout(t);
  }, [isModal, content, mark]);

  return (
    <div className={`chatPhone ${isModal ? "is-modal" : "is-board"}`} onMouseUp={onMouseUp}>
      {isModal && caption.length > 0 && <div className="chatPhone-caption">{caption.join(" ")}</div>}
      <div className="chatPhone-frame">
        <div className="chatPhone-status">
          <span>20:41</span>
          <span className="chatPhone-statusCenter">{appLabel}</span>
          <span className="chatPhone-battery">▮▮▮ ▪</span>
        </div>
        <div className="chatPhone-header">
          <div className="chatPhone-avatar">{(contact.trim()[0] || "?").toUpperCase()}</div>
          <div className="chatPhone-contact">
            <div className="chatPhone-name">{contact}</div>
            <div className="chatPhone-sub">{appLabel} • đang hoạt động</div>
          </div>
        </div>
        <div className="chatPhone-body" ref={bodyRef}>
          {visibleMessages.length === 0 ? (
            <div className="chatPhone-empty">(Không có nội dung)</div>
          ) : visibleMessages.map((m, i) => {
            const mine = isOwner(m.sender);
            const hl = bubbleHl(m);
            const actualIndex = i;
            const isTarget = isModal && firstDeletedIdx === actualIndex;
            return (
              <div key={i} className={`chatPhone-row ${mine ? "is-mine" : "is-their"}`} ref={isTarget ? firstDeletedRef : null}>
                <div className={`chatPhone-bubble ${mine ? "mine" : "their"} ${m.deleted ? "is-deleted" : ""} ${hl ? "is-hl" : ""}`}>
                  {m.deleted && <div className="chatPhone-deletedTag">ĐÃ XÓA - KHÔI PHỤC</div>}
                  <div className="chatPhone-text">{m.text}</div>
                  <div className="chatPhone-meta">{m.sender || contact}{m.time ? ` • ${m.time}` : ''}</div>
                </div>
              </div>
            );
          })}
          {!isModal && hiddenCount > 0 && <div className="chatPhone-more">+{hiddenCount} tin nhắn</div>}
        </div>
        {isModal && (
          <div className="chatPhone-inputBar">
            <span className="chatPhone-inputFake">Nhập tin nhắn...</span>
          </div>
        )}
        {!isModal && <div className="chatPhone-fade" aria-hidden="true" />}
      </div>
      {isModal && footer.length > 0 && <div className="chatPhone-footerNote">{footer.join(" ")}</div>}
    </div>
  );
}
