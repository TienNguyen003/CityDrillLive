import React, { useEffect, useRef } from "react";
import "./docRealViews.css";

export type DocLayout = "a4" | "receipt" | "chat" | "photo" | "note";

export function resolveDocLayout(doc: any): DocLayout {
  const l = doc?.layout || doc?.template;
  if (l === "receipt" || l === "chat" || l === "photo" || l === "a4" || l === "note") return l;
  const t = String(doc?.type || "").toLowerCase();
  if (t === "receipt") return "receipt";
  if (t === "message" || t === "chat") return "chat";
  if (t === "photo" || t === "camera" || t === "cctv") return "photo";
  if (t === "handwritten" || t === "note" || t === "handwriting") return "note";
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
  if (m) return { left: (m[1] || "").trim(), right: (m[2] || "").trim() };
  const m2 = line.match(/^(TỔNG CỘNG|THANH TOÁN|TIỀN MẶT|TIỀN THỪA|TỔNG)\s+([\d.,]+)\s*$/i);
  if (m2) return { left: (m2[1] || "").trim(), right: (m2[2] || "").trim() };
  return null;
}

function lineHasExcerpt(line: string, mark: string | null | undefined) {
  if (!mark) return false;
  const m = mark.trim();
  if (!m) return false;
  return line.toLowerCase().includes(m.toLowerCase());
}

export function ReceiptPaper({
  doc,
  content,
  selected,
  onSelect,
  highlightMode,
  highlightMark,
  variant = "board",
}: {
  doc: any;
  content: string;
  selected?: string | null;
  onSelect?: (t: string) => void;
  highlightMode?: boolean;
  highlightMark?: string | null;
  variant?: "board" | "modal";
}) {
  const { header, body } = receiptParse(content || "");
  const deg = hashDeg(String(doc?.id || "r"));
  const isModal = variant === "modal";
  const bodyLines = isModal ? body : body.slice(0, 4);
  const onMouseUp = () => {
    const sel = window.getSelection()?.toString()?.trim();
    if (sel) {
      onSelect?.(sel);
      return;
    }
  };
  const mark = highlightMark?.trim() || null;

  return (
    <div
      className={`receiptPaper ${isModal ? "is-modal" : "is-board"}`}
      style={{ transform: `rotate(${deg}deg)` }}
      onMouseUp={onMouseUp}
    >
      <div className="receiptPaper-inner">
        <div className="receiptPaper-head">
          {header.map((l, i) => (
            <div key={i} className="receiptPaper-headLine">
              {l}
            </div>
          ))}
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
            return (
              <div key={i} className={`receiptPaper-line ${total ? "is-total" : ""} ${hl ? "is-hl" : ""}`}>
                {l}
              </div>
            );
          })}
        </div>
        {isModal && (
          <>
            <div className="receiptPaper-rule" />
            <div className="receiptPaper-barcode" aria-hidden="true">
              {Array.from({ length: 36 }).map((_, i) => (
                <span
                  key={i}
                  style={{ width: i % 4 === 0 ? 3 : i % 3 === 0 ? 1 : 2, opacity: i % 5 === 0 ? 0.55 : 0.85 }}
                />
              ))}
            </div>
            <div className="receiptPaper-foot">* * *</div>
          </>
        )}
      </div>
      {!isModal && <div className="receiptPaper-fade" aria-hidden="true" />}
    </div>
  );
}

export interface ChatMsg {
  raw: string;
  deleted: boolean;
  time: string;
  sender: string;
  text: string;
}

function cleanChatText(v: string) {
  let t = (v || "").trim();
  if (
    ((t.startsWith("'") && t.endsWith("'")) ||
      (t.startsWith('"') && t.endsWith('"')) ||
      (t.startsWith("“") && t.endsWith("”")) ||
      (t.startsWith("‘") && t.endsWith("’"))) &&
    t.length >= 2
  ) {
    t = t.slice(1, -1).trim();
  }
  return t;
}

function normName(s: string) {
  return (s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function parseMsgLine(
  line: string,
  owner?: string,
  contact?: string,
): { deleted: boolean; time: string; sender: string; text: string } | null {
  const raw = (line || "").trim();
  if (!raw) return null;
  let deleted = false;
  let rest = raw;
  if (rest.startsWith("!")) {
    deleted = true;
    rest = rest.slice(1).trim();
  }
  const delTag = rest.match(/^\[(ĐÃ\s*X[ÓO]A|DA\s*XOA)\]\s*/i);
  if (delTag) {
    deleted = true;
    rest = rest.slice(delTag[0].length).trim();
  }

  const patterns: RegExp[] = [
    /^(\d{1,2}:\d{2})\s+([^:]+?)\s*:\s*(.+)$/, // HH:MM Ten: nd
    /^\[(\d{1,2}:\d{2})\]\s*([^:]+?)\s*:\s*(.+)$/, // [HH:MM] Ten: nd
    /^(\d{1,2}:\d{2})\s*[-??]\s*([^:]+?)\s*:\s*(.+)$/, // HH:MM - Ten: nd
    /^([^:()]+?)\s*\((\d{1,2}:\d{2})\)\s*:\s*(.+)$/, // Ten (HH:MM): nd
    /^(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\s+(\d{1,2}:\d{2})\s+([^:]+?)\s*:\s*(.+)$/, // DD/MM HH:MM Ten: nd
    /^(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\s*[-??]\s*(\d{1,2}:\d{2})\s+([^:]+?)\s*:\s*(.+)$/, // DD/MM - HH:MM Ten: nd
  ];
  for (const re of patterns) {
    const m = rest.match(re);
    if (m) {
      // pattern d swaps sender/time
      if (re === patterns[3]) {
        return { deleted, time: (m[2] || "").trim(), sender: (m[1] || "").trim(), text: cleanChatText(m[3] || "") };
      }
      // DD/MM HH:MM Name: text
      if (re === patterns[4]) {
        return { deleted, time: ((m[1] || "") + " " + (m[2] || "")).trim(), sender: (m[3] || "").trim(), text: cleanChatText(m[4] || "") };
      }
      // DD/MM - HH:MM Name: text
      if (re === patterns[5]) {
        return { deleted, time: ((m[1] || "") + " " + (m[2] || "")).trim(), sender: (m[3] || "").trim(), text: cleanChatText(m[4] || "") };
      }
      return { deleted, time: (m[1] || "").trim(), sender: (m[2] || "").trim(), text: cleanChatText(m[3] || "") };
    }
  }
  // e) "Tên: nội dung" (no time) - ONLY when sender matches owner/contact
  const noTime = rest.match(/^([^:]{1,40})\s*:\s*(.+)$/);
  if (noTime) {
    const sender = (noTime[1] || "").trim();
    const ns = normName(sender);
    const ok = [owner, contact].filter(Boolean).some((n) => normName(String(n)) === ns);
    if (ok) return { deleted, time: "", sender, text: cleanChatText(noTime[2] || "") };
  }
  return null;
}

export function parseChatContent(
  content: string,
  meta?: { owner?: string; contact?: string },
): { caption: string[]; messages: ChatMsg[]; footer: string[] } {
  const lines = (content || "").replace(/\r\n/g, "\n").split("\n");
  const parsed = lines.map((l) => ({ line: l, msg: parseMsgLine(l, meta?.owner, meta?.contact) }));
  const first = parsed.findIndex((x) => x.msg);
  const last =
    [...parsed]
      .map((x, i) => ({ x, i }))
      .reverse()
      .find((z) => z.x.msg)?.i ?? -1;
  if (first < 0) return { caption: lines.filter((l) => l.trim()), messages: [], footer: [] };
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
  const metaContact = String(doc?.chatMeta?.contact || "").trim();
  if (metaContact) return metaContact;
  const title = String(doc?.title || "").trim();
  const m = title.match(/với\s*["“']?([^"”']+)["”']?\s*$/i) || title.match(/voi\s*["“']?([^"”']+)["”']?\s*$/i);
  if (m && m[1]) return m[1].trim();
  return "Không rõ";
}

export function ChatScreenshot({
  doc,
  content,
  selected,
  onSelect,
  highlightMode,
  highlightMark,
  variant = "board",
}: {
  doc: any;
  content: string;
  selected?: string | null;
  onSelect?: (t: string) => void;
  highlightMode?: boolean;
  highlightMark?: string | null;
  variant?: "board" | "modal";
}) {
  const meta = doc?.chatMeta || {};
  let app = String(meta.app || "").toLowerCase();
  // temp parse to get caption; owner/contact may be inferred from caption
  const rawParsed0 = parseChatContent(content || "", {
    owner: String(meta.owner || ""),
    contact: String(meta.contact || ""),
  });
  let { caption, messages, footer } = rawParsed0;
  // extract app / participants from caption lines; hide technical channel lines
  const captionKeep: string[] = [];
  let inferredOwner = String(meta.owner || "");
  let inferredContact = String(meta.contact || "");
  for (const line of caption) {
    const mApp = line.match(/^\s*(k(?:e|\u00EA)nh|(?:\u01B0|u)ng d(?:\u1EE5|u)ng|app)\s*:\s*(.+)\s*$/i);
    if (mApp) {
      if (!app)
        app = String(mApp[2] || "")
          .trim()
          .toLowerCase();
      continue;
    }
    // "Doi tuong: A <-> B"
    const mDoiTuong = line.match(/^\s*(?:\u0111\u1ED1i t\u01B0\u1EE3ng|doi tuong|gi\u1EEFa|giua)\s*:\s*(.+?)\s*(?:\u2194|<->|--|\u2014)\s*(.+?)\s*$/i);
    if (mDoiTuong) {
      if (!inferredOwner) inferredOwner = String(mDoiTuong[1] || "").trim();
      if (!inferredContact) inferredContact = String(mDoiTuong[2] || "").trim();
      continue;
    }
    const mPair = line.match(/^\s*(.+?)\s*(?:--|\u2014|\u2194|<->)\s*(.+?)\s*$/) || line.match(/^\s*(.+?)\s+-\s+(.+?)\s*$/);
    const mBetween = line.match(/^\s*(?:gi(?:\u1EEF|u)a)\s+(.+?)\s+(?:v(?:\u00E0|a))\s+(.+?)\s*$/i);
    const pair = mPair
      ? [String(mPair[1] || "").trim(), String(mPair[2] || "").trim()]
      : mBetween
        ? [String(mBetween[1] || "").trim(), String(mBetween[2] || "").trim()]
        : null;
    if (pair && pair[0] && pair[1] && line.trim().length < 80) {
      if (!inferredOwner) inferredOwner = pair[0];
      if (!inferredContact) inferredContact = pair[1];
      continue; // hide pair line
    }
    // hide generic extraction/metadata headers
    if (/^\s*(TR\u00CDCH CHAT|TRICH CHAT|TIN NH\u1EAEN|TIN NHAN|B\u1EA2N IN|BAN IN|PH\u1EE4C H\u1ED2I|PHUC HOI|TR\u00CDCH|TRICH|\u0110\u1ED0I T\u01AF\u1EE2NG|DOI TUONG)/i.test(line) && line.trim().length < 140) {
      continue;
    }
    captionKeep.push(line);
  }
  caption = captionKeep;
  // apply inferred only when meta missing
  const finalOwner = String(meta.owner || inferredOwner || "Tôi");
  const finalContact = String(meta.contact || inferredContact || inferContact(doc));
  if (!app) app = "zalo";
  const owner = finalOwner;
  const contact = finalContact;
  // reparse with owner/contact for no-time rule
  const reparsed = parseChatContent(content || "", { owner, contact });
  messages = reparsed.messages;
  footer = reparsed.footer;
  // keep caption we cleaned
  const appLabel = app === "messenger" ? "Messenger" : app === "sms" ? "SMS" : "Zalo";
  const isModal = variant === "modal";
  const mark = highlightMark?.trim() || null;
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const firstDeletedRef = useRef<HTMLDivElement | null>(null);
  const onMouseUp = () => {
    const sel = window.getSelection()?.toString()?.trim();
    if (sel) {
      onSelect?.(sel);
      return;
    }
  };
  const senderNames = Array.from(new Set(messages.map((m) => (m.sender || "").trim()).filter(Boolean)));
  const effectiveOwner = (() => {
    const o = owner.trim();
    if (o && senderNames.some((n) => n.toLowerCase() === o.toLowerCase())) return o;
    const c = contact.trim().toLowerCase();
    const other = senderNames.find((n) => n.toLowerCase() !== c);
    if (other) return other;
    return senderNames[1] || o || "Tôi";
  })();
  const isOwner = (sender: string) => sender.trim().toLowerCase() === effectiveOwner.trim().toLowerCase();
  const bubbleHl = (msg: ChatMsg) => {
    if (
      mark &&
      (msg.text.toLowerCase().includes(mark.toLowerCase()) || msg.raw.toLowerCase().includes(mark.toLowerCase()))
    )
      return true;
    if (selected && msg.text.toLowerCase().includes(selected.toLowerCase())) return true;
    return false;
  };

  let visibleMessages = isModal ? messages : messages.slice(0, 4);
  if (visibleMessages.length === 0 && (content || "").trim()) {
    // Fallback: never show "(Không có tin nhắn)" when content is non-empty
    console.warn("chat parse fallback", doc?.id);
    const fallbackLines = (content || "")
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const fallback = (isModal ? fallbackLines : fallbackLines.slice(0, 4)).map((l) => ({
      raw: l,
      deleted: l.startsWith("!") || /^\[(ĐÃ\s*X[ÓO]A|DA\s*XOA)\]/i.test(l),
      time: "",
      sender: contact,
      text: cleanChatText(l.replace(/^!/, "")),
    }));
    visibleMessages = fallback;
  }
  const hiddenCount = !isModal ? Math.max(0, messages.length - visibleMessages.length) : 0;
  const firstDeletedIdx = messages.findIndex((m) => m.deleted || bubbleHl(m));

  useEffect(() => {
    if (!isModal) return;
    const t = setTimeout(() => {
      if (firstDeletedRef.current && bodyRef.current) {
        const top = firstDeletedRef.current.offsetTop - 24;
        bodyRef.current.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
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
          ) : (
            visibleMessages.map((m, i) => {
              const mine = isOwner(m.sender);
              const hl = bubbleHl(m);
              const actualIndex = i;
              const isTarget = isModal && firstDeletedIdx === actualIndex;
              return (
                <div
                  key={i}
                  className={`chatPhone-row ${mine ? "is-mine" : "is-their"}`}
                  ref={isTarget ? firstDeletedRef : null}
                >
                  <div
                    className={`chatPhone-bubble ${mine ? "mine" : "their"} ${m.deleted ? "is-deleted" : ""} ${hl ? "is-hl" : ""}`}
                  >
                    {m.deleted && <div className="chatPhone-deletedTag">ĐÃ XÓA - KHÔI PHỤC</div>}
                    <div className="chatPhone-text">{m.text}</div>
                    <div className="chatPhone-meta">
                      {m.sender || contact}
                      {m.time ? ` • ${m.time}` : ""}
                    </div>
                  </div>
                </div>
              );
            })
          )}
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

function noteTilt(id: string, i: number) {
  let h = 0;
  const key = id + ":" + i;
  for (let j = 0; j < key.length; j++) h = (h * 31 + key.charCodeAt(j)) | 0;
  const rot = ((Math.abs(h) % 13) - 6) * 0.1; // ~ -0.6..0.6
  const dx = (Math.abs(h >> 3) % 3) - 1; // -1..1
  return { rot, dx };
}

function renderNoteInline(text: string): React.ReactNode[] {
  // ==circled==, ~~strike~~, [...] blur
  const out: React.ReactNode[] = [];
  let rest = text;
  let k = 0;
  const re = /(==(.+?)==|~~(.+?)~~|[(?:không đọc được|khong doc duoc|...|…)])/gi;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(rest))) {
    if (m.index > last) out.push(<span key={k++}>{rest.slice(last, m.index)}</span>);
    const token = m[0];
    if (token.startsWith("=="))
      out.push(
        <span key={k++} className="noteCircle">
          {m[2]}
        </span>,
      );
    else if (token.startsWith("~~"))
      out.push(
        <span key={k++} className="noteStrike">
          {m[3]}
        </span>,
      );
    else
      out.push(
        <span key={k++} className="noteBlur">
          {token}
        </span>,
      );
    last = m.index + token.length;
  }
  if (last < rest.length) out.push(<span key={k++}>{rest.slice(last)}</span>);
  return out.length ? out : [text];
}

export function NotePaper({
  doc,
  content,
  selected,
  onSelect,
  highlightMode,
  highlightMark,
  variant = "board",
}: {
  doc: any;
  content: string;
  selected?: string | null;
  onSelect?: (t: string) => void;
  highlightMode?: boolean;
  highlightMark?: string | null;
  variant?: "board" | "modal";
}) {
  const isModal = variant === "modal";
  const meta = doc?.noteMeta || {};
  const paper = meta.paper || "lined";
  const ink = meta.ink || "blue";
  const lines = (content || "").replace(/\r\n/g, "\n").split("\n");
  const mark = highlightMark?.trim() || null;
  const onMouseUp = () => {
    if (highlightMode) return;
    const sel = window.getSelection()?.toString()?.trim();
    if (sel) onSelect?.(sel);
  };
  // split investigator notes (last lines starting with "Ghi chú kỹ thuật:" or wrapped in parens)
  let mainLines = lines;
  let noteLines: string[] = [];
  const isInv = (l: string) =>
    /^\s*Ghi ch(ú|u) k(ỹ|y) thu(ậ|a)t\s*:/i.test(l) || (/^\s*\(.*\)\s*$/.test(l) && l.length < 200);
  let cut = lines.length;
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i] ?? "";
    if (l.trim() === "") {
      if (noteLines.length) cut = i;
      continue;
    }
    if (isInv(l)) {
      noteLines.unshift(l);
      cut = i;
    } else {
      break;
    }
  }
  if (noteLines.length) mainLines = lines.slice(0, cut);

  const visible = isModal ? mainLines : mainLines.filter((_, i) => i < 6);
  const inkColor = ink === "black" ? "#1c1c1c" : ink === "red" ? "#9b1c1c" : ink === "pencil" ? "#4a4a4a" : "#1f3a8a";
  const deg = hashDeg(String(doc?.id || "n"));
  const tilt = ((deg % 7) - 3) * 0.8;

  return (
    <div
      className={`notePaper ${isModal ? "is-modal" : "is-board"} paper-${paper}`}
      style={{ ["--note-ink" as any]: inkColor, transform: `rotate(${tilt}deg)` }}
      onMouseUp={onMouseUp}
    >
      <div className="notePaper-inner">
        {visible.map((line, i) => {
          const raw = line ?? "";
          const t = noteTilt(String(doc?.id || "n"), i);
          const isTitle = i === 0 && ((raw === raw.toUpperCase() && /[A-ZÀ-Ỵ]/.test(raw)) || /[:：]\s*$/.test(raw));
          const isBullet = /^\s*[-•]\s+/.test(raw);
          const text = isBullet ? raw.replace(/^\s*[-•]\s+/, "") : raw;
          const hl = !!(mark && raw.toLowerCase().includes(mark.toLowerCase()));
          return (
            <div
              key={i}
              className={`noteLine ${isTitle ? "is-title" : ""} ${isBullet ? "is-bullet" : ""} ${hl ? "is-hl" : ""}`}
              style={{ transform: `rotate(${t.rot}deg) translateX(${t.dx}px)` }}
            >
              {isBullet && <span className="noteBullet">- </span>}
              <span>{renderNoteInline(text)}</span>
            </div>
          );
        })}
      </div>
      {!isModal && <div className="notePaper-fade" aria-hidden="true" />}
      {isModal && noteLines.length > 0 && <div className="notePaper-investigator">{noteLines.join("\n")}</div>}
    </div>
  );
}

export function PhotoPaper({
  doc,
  content,
  slug,
  selected,
  onSelect,
  highlightMode,
  highlightMark,
  variant = "board",
}: {
  doc: any;
  content: string;
  slug?: string;
  selected?: string | null;
  onSelect?: (t: string) => void;
  highlightMode?: boolean;
  highlightMark?: string | null;
  variant?: "board" | "modal";
}) {
  const imageList: string[] =
    Array.isArray(doc?.images) && doc.images.length
      ? doc.images.filter((x: any) => typeof x === "string" && x.trim())
      : doc?.image
        ? [doc.image]
        : [];
  const isModal = variant === "modal";
  const deg = hashDeg(String(doc?.id || "p"));
  const mark = highlightMark?.trim() || null;
  const onMouseUp = () => {
    const sel = window.getSelection()?.toString()?.trim();
    if (sel) onSelect?.(sel);
  };
  const rawLines = (content || "").replace(/\r\n/g, "\n").split("\n");
  const lines = rawLines.filter((l) => {
    const t = l.trim();
    return t && t !== "-" && t !== ".";
  });
  const visibleLines = isModal ? lines : lines.slice(0, 3);
  return (
    <div
      className={`photoPolaroid ${isModal ? "is-modal" : "is-board"}`}
      style={{ transform: `rotate(${deg * 0.6}deg)` }}
      onMouseUp={onMouseUp}
    >
      <div className="photoPolaroid-frame">
        {imageList.length > 0 ? (
          imageList.map((src: string, i: number) => (
            <div key={i} className="photoPolaroid-imgWrap">
              <img src={src} alt={doc?.title || "Ảnh hiện trường"} className="photoPolaroid-img" loading="lazy" />
            </div>
          ))
        ) : (
          <div className="photoPolaroid-empty">
            Chưa có ảnh
            <br />
            <span style={{ fontSize: 11, opacity: 0.7 }}>{`/img/${slug || "case"}/doc-${doc?.id || "?"}.jpg`}</span>
          </div>
        )}
      </div>
      {(() => {
        const t = String(doc?.title || "").trim();
        const hideTitle = !t || t === "-" || t === "." || /^Ảnh hiện trường(\s*\d+)?$/i.test(t);
        const desc = String(doc?.description || "").trim();
        const hideDesc = !desc || desc === "-" || desc === ".";
        if (hideTitle && hideDesc && !visibleLines.some((l) => l.trim())) return null;
        return (
          // <div className="photoPolaroid-caption">
          //   {!hideTitle && <div className="photoPolaroid-title">{t}</div>}
          //   {!hideDesc && <div className="photoPolaroid-meta">{desc}</div>}
          //   {visibleLines.some((l) => l.trim()) && (
          //     <div className="photoPolaroid-lines">
          //       {visibleLines.map((l, i) => (
          //         <div
          //           key={i}
          //           className={`photoPolaroid-line ${mark && l.toLowerCase().includes(mark.toLowerCase()) ? "is-hl" : ""}`}
          //         >
          //           {l}
          //         </div>
          //       ))}
          //     </div>
          //   )}
          // </div>
          <></>
        );
      })()}
    </div>
  );
}
