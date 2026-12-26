import { useEffect, useMemo, useRef, useState } from "react";
import "./detectiveBoard.css";
import { DocPagePreview } from "./InvestigationWorkspaceWindows";

type CardItem = {
  id: string;
  kind: "doc" | "suspect" | "evidence";
  title: string;
  subtitle?: string;
  docType?: string;
  thumbText?: string;
  image?: string;
  pinId: string;
  canLink: boolean;
  isNew?: boolean;
  opened?: boolean;
  code?: string;
  doc?: any;
};

type Pt = { x: number; y: number };
type TraySel = { docId: string; docTitle: string; text: string } | null;
type ArrivedItem = {
  id: string;
  label: string;
  code: string;
  docCount: number;
  isBundle: boolean;
  sealed: boolean;
  docIds: string[];
};

export function InvestigationBoard(props: {
  c: any;
  slug: string;
  chapters: any[];
  activeChapterId?: string | null;
  missionText: string;
  docs: any[];
  suspects: any[];
  collectedEvidence: any[];
  openedDocs: string[];
  boardLinks: any[];
  boardMsg: any;
  onOpenDoc: (id: string, evidenceId?: string) => void;
  onOpenSuspect: (id: string) => void;
  onOpenNotebook: () => void;
  onOpenHints: () => void;
  onOpenReport: () => void;
  onBoardLink: (a: string, b: string) => Promise<void> | void;
  onPresent?: (a: string, b: string) => Promise<void> | void;
  onOpenEvidence?: (evidenceId: string) => void;
  showReport: boolean;
  showHints: boolean;
  showNotebook: boolean;
  trayVisible?: boolean;
  trayPrompt?: string;
  scoreText?: string;
  hintPenalty?: number;
  hintsUsedCount?: number;
  traySlots?: [TraySel, TraySel];
  onTraySlotsChange?: (s: [TraySel, TraySel]) => void;
  fileBundles?: any[];
  unsealedBundleIds?: string[];
  onUnsealBundle?: (bundleId: string) => void;
  docsContent?: Record<string, string>;
  docsPages?: Record<string, string[] | null>;
  seenResetKey?: number;
  briefingLine?: any;
  briefingCollapsed?: boolean;
  onToggleBriefing?: () => void;
  onCloseBriefing?: () => void;
  boardNotes?: any[];
  onAddNote?: (a: string, b: string) => void | Promise<void>;
  onRemoveNote?: (id: string) => void;
  contradictionPick?: { pickableDocIds: string[]; pickedDocIds: string[]; onPickDoc: (docId: string) => void } | null;
}) {
  const { c, chapters, activeChapterId, missionText, docs, suspects, collectedEvidence, openedDocs, boardLinks, boardMsg, onOpenDoc, onOpenSuspect, onOpenNotebook, onOpenHints, onOpenReport, onBoardLink, onPresent, onOpenEvidence, showReport, showHints, showNotebook, trayVisible, trayPrompt, scoreText, hintPenalty, hintsUsedCount, traySlots, onTraySlotsChange, fileBundles, unsealedBundleIds, onUnsealBundle, seenResetKey, briefingLine, briefingCollapsed, onToggleBriefing, onCloseBriefing, boardNotes, onAddNote, onRemoveNote, docsContent, docsPages, contradictionPick } = props;

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState<Pt>({ x: 0, y: 0 });
  const [pos, setPos] = useState<Record<string, Pt>>({});
  const [z, setZ] = useState<Record<string, number>>({});
  const zRef = useRef(10);
  const draggedRef = useRef<Record<string, boolean>>({});
  // Ghim kết nối ghi chú (mới): chọn 2 đinh để nối, hoặc kéo từ đinh này sang đinh kia.
  const [pinSel, setPinSel] = useState<string | null>(null);
  const [, setAnchorTick] = useState(0);
  useEffect(() => {
    const bump = () => setAnchorTick((n) => n + 1);
    window.addEventListener('resize', bump);
    // fonts/images may shift layout
    (document as any).fonts?.ready?.then?.(bump).catch?.(() => {});
    const t = window.setTimeout(bump, 80);
    const t2 = window.setTimeout(bump, 400);
    return () => { window.removeEventListener('resize', bump); window.clearTimeout(t); window.clearTimeout(t2); };
  }, []);
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || typeof ResizeObserver === 'undefined') return;
    const bump = () => setAnchorTick((n) => n + 1);
    const ro = new ResizeObserver(bump);
    wrap.querySelectorAll('.doc-object, .receiptPaper, .chatPhone-frame, .notePaper').forEach((el) => ro.observe(el));
    return () => ro.disconnect();
  }, [boardNotes?.length, docs?.length, suspects?.length, pos]);
  const [pinDragFrom, setPinDragFrom] = useState<string | null>(null);
  const [pinTemp, setPinTemp] = useState<Pt | null>(null);
  const dragRef = useRef<{ id: string; sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null);
  const panRef = useRef<{ sx: number; sy: number; ox: number; oy: number; pointers: Map<number, Pt>; pinchDist?: number; pinchScale?: number; pinchMid?: Pt; pinchPan?: Pt } | null>(null);
  const seenKey = `detective_seen_${c?.slug || "case"}`;

  const [seen, setSeen] = useState<Record<string, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem(seenKey) || "{}"); } catch { return {}; }
  });
  useEffect(() => { try { setSeen(JSON.parse(localStorage.getItem(seenKey) || "{}")); } catch { setSeen({}); } }, [seenKey]);
  const seenResetRef = useRef(seenResetKey);
  useEffect(() => {
    if (seenResetRef.current === seenResetKey) return;
    seenResetRef.current = seenResetKey;
    try { localStorage.removeItem(seenKey); } catch { /* ignore */ }
    setSeen({});
  }, [seenResetKey, seenKey]);

  const markSeen = (id:string) => {
    setSeen(prev => { if (prev[id]) return prev; const next={...prev,[id]:true}; try{localStorage.setItem(seenKey,JSON.stringify(next));}catch{} return next; });
  };

  const cards: CardItem[] = useMemo(() => {
    const docCards: CardItem[] = docs.map((d: any) => ({
      id: `doc:${d.id}`,
      kind: "doc",
      title: d.title,
      subtitle: d.description || d.type,
      docType: d.type,
      thumbText: (d.description || d.content || d.title || ""),
      image: d.image,
      pinId: d.id,
      canLink: false,
      isNew: !seen[`doc:${d.id}`],
      opened: openedDocs.includes(d.id),
      code: d.code || String(d.id || '').toUpperCase(),
      doc: d,
    }));
    const susCards: CardItem[] = suspects.map((s: any) => ({
      id: `sus:${s.id}`,
      kind: "suspect",
      title: s.name,
      subtitle: s.role,
      docType: "face",
      image: s.avatar || '',
      pinId: s.id,
      canLink: false,
      isNew: !seen[`sus:${s.id}`],
      code: s.code || '',
      doc: s,
    }));
    return [...susCards, ...docCards];
  }, [docs, suspects, openedDocs, seen]);

  useEffect(() => {
    setPos((prev) => {
      const next: Record<string, Pt> = {};
      // keep positions only for cards the user actually dragged
      for (const card of cards) {
        if (draggedRef.current[card.id] && prev[card.id]) next[card.id] = prev[card.id]!;
      }
      const marginX = 110;
      const gapX = 44;
      const gapY = 44;
      const maxRowW = 1320;
      const occupied = Object.values(next);
      const overlapsAny = (x:number,y:number,w:number,h:number) => occupied.some(p => {
        // rough check against known dragged cards using max card size
        return Math.abs(p.x - x) < 140 && Math.abs(p.y - y) < 150;
      });
      const placeGroup = (items: CardItem[], startY: number) => {
        let x = marginX;
        let y = startY;
        let rowH = 0;
        for (const card of items) {
          if (next[card.id]) continue; // user-dragged, keep
          const sz = getCardSize(card);
          if (x > marginX && (x + sz.w) > (marginX + maxRowW)) {
            x = marginX;
            y += rowH + gapY;
            rowH = 0;
          }
          // avoid landing on a dragged card
          let tries = 0;
          while (tries < 20 && overlapsAny(x,y,sz.w,sz.h)) { x += sz.w + gapX; if ((x + sz.w) > (marginX + maxRowW)) { x = marginX; y += rowH + gapY; rowH = 0; } tries++; }
          next[card.id] = { x, y };
          occupied.push({x,y});
          x += sz.w + gapX;
          rowH = Math.max(rowH, sz.h);
        }
        return y + (rowH || 0);
      };
      const sus = cards.filter(c => c.kind === "suspect");
      const dcs = cards.filter(c => c.kind === "doc");
      let y = 50;
      if (sus.length) y = placeGroup(sus, y) + gapY + 20;
      if (dcs.length) placeGroup(dcs, y);
      // Xếp các thẻ ở giữa bảng (bắt tâm khối thẻ về tâm bảng 1400x900), chừa đáy cho nút nổi.
      {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const id of Object.keys(next)) {
          const p = next[id]!;
          const card = cards.find((c) => c.id === id);
          if (!card) continue;
          const sz = getCardSize(card);
          if (p.x < minX) minX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.x + sz.w > maxX) maxX = p.x + sz.w;
          if (p.y + sz.h > maxY) maxY = p.y + sz.h;
        }
        if (isFinite(minX)) {
          const dx = (700 - (minX + maxX) / 2);
          let dy = (430 - (minY + maxY) / 2);
          // Không để cụm thẻ tràn quá thấp (vùng nút nổi).
          if (maxY + dy > 810) dy = 810 - maxY;
          if (minY + dy < 40) dy = 40 - minY;
          if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
            for (const id of Object.keys(next)) {
              next[id] = { x: next[id]!.x + dx, y: next[id]!.y + dy };
            }
          }
        }
      }
      return next;
    });
  }, [cards.map(c => c.id).join("|")]);

  const getCardSize = (card: CardItem) => {
    // Kích thước theo spec: tài liệu = trang 150x200 + nhãn; nghi phạm = polaroid 110x140 + nhãn.
    if (card.kind === "suspect") return { w: 134, h: 196 };
    if (card.kind === "evidence") return { w: 170, h: 252 };
    return { w: 170, h: 252 }; // doc: 150x200 + label
  };

  const fitToCards = (padding = 36) => {
    const wrap = wrapRef.current;
    if (!wrap || cards.length === 0) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const card of cards) {
      const p = pos[card.id];
      if (!p) continue;
      const sz = getCardSize(card);
      minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x + sz.w); maxY = Math.max(maxY, p.y + sz.h);
    }
    if (!isFinite(minX)) return;
    const contentW = maxX - minX + padding * 2;
    const contentH = maxY - minY + padding * 2;
    const viewW = wrap.clientWidth;
    const trayEl = wrap.querySelector('.tray') as HTMLElement | null;
    const trayH = (trayVisible && trayEl && !trayEl.classList.contains('min')) ? trayEl.offsetHeight : (trayVisible ? 54 : 0);
    const bottomReserve = trayH + 12;
    const viewH = Math.max(220, wrap.clientHeight - bottomReserve);
    const raw = Math.min(viewW / contentW, viewH / contentH);
    const s = Math.max(0.35, Math.min(1.15, raw)); // "Xem toàn bộ": cho phép thu nhỏ đủ để thấy hết bảng
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setScale(s);
    // align top of content near top of visible area; user can pan if it doesn't fit
    const topY = padding - minY * s;
    setPan({ x: Math.min(12, viewW / 2 - cx * s), y: Math.max(8, topY) });
  };

  const cardKey = cards.map(c => c.id).join("|");
  useEffect(() => { const t = window.setTimeout(() => fitToCards(), 50); return () => window.clearTimeout(t); /* eslint-disable-next-line */ }, [cardKey, activeChapterId]);
  useEffect(() => { const onResize = () => fitToCards(); window.addEventListener("resize", onResize); return () => window.removeEventListener("resize", onResize); /* eslint-disable-next-line */ }, [cardKey]);

  const zoomAt = (clientX: number, clientY: number, nextScale: number) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const ns = Math.max(0.25, Math.min(2.5, nextScale));
    setPan((prev) => {
      const worldX = (px - prev.x) / scale;
      const worldY = (py - prev.y) / scale;
      return { x: px - worldX * ns, y: py - worldY * ns };
    });
    setScale(ns);
  };
  const onWheel = (e: React.WheelEvent) => { e.preventDefault(); const factor = e.deltaY < 0 ? 1.1 : 0.9; zoomAt(e.clientX, e.clientY, scale * factor); };
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const handler = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      zoomAt(e.clientX, e.clientY, scale * factor);
    };
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler as any);
  }, [scale, pan]);
  const bringToFront = (id: string) => { zRef.current += 1; setZ((prev) => ({ ...prev, [id]: zRef.current })); };

  const onCardPointerDown = (e: React.PointerEvent, card: CardItem) => {
    if ((e.target as HTMLElement).closest(".pin")) return;
    // Chế độ kéo thả chứng cứ: thẻ tài liệu đích dùng native drag&drop / click chọn, không kéo di chuyển thẻ.
    if (contradictionPick && card.kind === "doc" && contradictionPick.pickableDocIds.includes(card.pinId)) return;
    e.stopPropagation();
    const cardId = card.id;
    const p = pos[cardId];
    if (!p) return;
    bringToFront(cardId);
    dragRef.current = { id: cardId, sx: e.clientX, sy: e.clientY, ox: p.x, oy: p.y, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onCardPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    e.stopPropagation();
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (Math.hypot(dx, dy) > 4) { d.moved = true; draggedRef.current[d.id] = true; }
    setPos((prev) => ({ ...prev, [d.id]: { x: d.ox + dx / scale, y: d.oy + dy / scale } }));
  };
  const onCardPointerUp = (card: CardItem) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (d && !d.moved) {
      if (card.kind === "doc") { markSeen(card.id); onOpenDoc(card.pinId); }
      if (card.kind === "suspect") { markSeen(card.id); onOpenSuspect(card.pinId); }
      if (card.kind === "evidence") {
        markSeen(card.id);
        if (onOpenEvidence) { onOpenEvidence(card.pinId); return; }
        const evObj: any = collectedEvidence.find((e:any) => e.id === card.pinId);
        const srcDoc = (evObj?.sourceDocId ? docs.find((d:any) => d.id === evObj.sourceDocId) : null)
          || docs.find((d:any) => (d.evidenceIds ?? []).includes(card.pinId));
        if (srcDoc) { onOpenDoc(srcDoc.id, card.pinId); return; }
        // last resort: open first opened/available doc and still attach evidenceId
        if (docs[0]) { onOpenDoc(docs[0].id, card.pinId); return; }
      }
    }
  };

  const onWrapPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest(".card") || (e.target as HTMLElement).closest(".boardTools") || (e.target as HTMLElement).closest(".boardZoom") || (e.target as HTMLElement).closest(".tray")) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const pointers = panRef.current?.pointers ?? new Map<number, Pt>();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    panRef.current = { sx: e.clientX, sy: e.clientY, ox: pan.x, oy: pan.y, pointers, pinchScale: scale, pinchPan: { ...pan } };
  };
  const onWrapPointerMove = (e: React.PointerEvent) => {
    const st = panRef.current;
    if (!st || !st.pointers.has(e.pointerId)) return;
    st.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = Array.from(st.pointers.values());
    if (pts.length >= 2) {
      const [p1, p2] = pts;
      if (!p1 || !p2) return;
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      if (st.pinchDist == null) { st.pinchDist = dist; st.pinchScale = scale; st.pinchPan = { ...pan }; st.pinchMid = mid; }
      const base = st.pinchDist || dist || 1;
      const nextScale = Math.max(0.25, Math.min(2.5, (st.pinchScale || scale) * (dist / base)));
      const wrap = wrapRef.current;
      if (wrap) {
        const rect = wrap.getBoundingClientRect();
        const px = mid.x - rect.left;
        const py = mid.y - rect.top;
        const startScale = st.pinchScale || scale;
        const startPan = st.pinchPan || pan;
        const worldX = (px - startPan.x) / startScale;
        const worldY = (py - startPan.y) / startScale;
        setScale(nextScale);
        setPan({ x: px - worldX * nextScale, y: py - worldY * nextScale });
      }
      return;
    }
    if (dragRef.current) return;
    setPan({ x: st.ox + (e.clientX - st.sx), y: st.oy + (e.clientY - st.sy) });
  };
  const onWrapPointerUp = (e: React.PointerEvent) => {
    const st = panRef.current;
    if (!st) return;
    st.pointers.delete(e.pointerId);
    if (st.pointers.size === 0) panRef.current = null;
    else {
      const remaining = Array.from(st.pointers.values())[0];
      if (remaining) { st.sx = remaining.x; st.sy = remaining.y; st.ox = pan.x; st.oy = pan.y; st.pinchDist = undefined; }
    }
  };

  const evidenceDocId = (evidenceId: string) => {
    const ev: any = (collectedEvidence || []).find((e:any) => e.id === evidenceId);
    if (ev?.sourceDocId) return String(ev.sourceDocId);
    // fallback: find doc containing evidence by visible doc list? (not available in public docs)
    return null;
  };
  const links = useMemo(() => (boardLinks ?? []).filter((l: any) => l && l.ok).map((l: any) => {
    const aDoc = l.aSel?.docId || evidenceDocId(String(l.a));
    const bDoc = l.bSel?.docId || evidenceDocId(String(l.b));
    return { a: String(aDoc || l.a), b: String(bDoc || l.b) };
  }), [boardLinks, collectedEvidence]);
  const getAnchorByCardId = (id: string) => {
    const card = cards.find((c) => c.id === id);
    if (!card) return null;
    // Prefer actual pin DOM center (canvas space)
    try {
      const canvas = wrapRef.current?.querySelector('.boardCanvas') as HTMLElement | null;
      const pin = wrapRef.current?.querySelector(`.doc-pin[data-pin-id="${CSS.escape(id)}"]`) as HTMLElement | null;
      if (canvas && pin) {
        const cRect = canvas.getBoundingClientRect();
        const pRect = pin.getBoundingClientRect();
        if (cRect.width > 0) {
          const sc = cRect.width / 1400; // canvas is 1400px wide before transform scaling
          return { x: (pRect.left - cRect.left + pRect.width / 2) / sc, y: (pRect.top - cRect.top + pRect.height / 2) / sc };
        }
      }
    } catch {}
    const p = pos[id];
    if (!p) return null;
    const sz = getCardSize(card);
    return { x: p.x + sz.w / 2, y: p.y + 12 };
  };
  const getAnchor = (key: string) => {
    // key is docId (preferred) or evidence id
    let card = cards.find((c) => c.kind === 'doc' && c.pinId === key);
    if (!card) {
      const docId = evidenceDocId(key);
      if (docId) card = cards.find((c) => c.kind === 'doc' && c.pinId === docId);
    }
    if (!card) return null;
    return getAnchorByCardId(card.id);
  };

  // Kéo từ đinh này sang đinh kia: vẽ đường tạm theo con trỏ, nối khi thả lên đinh khác.
  useEffect(() => {
    if (!pinDragFrom) return;
    const move = (e: PointerEvent) => setPinTemp({ x: e.clientX, y: e.clientY });
    const up = (e: PointerEvent) => {
      setPinDragFrom(null);
      setPinTemp(null);
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const pinEl = el ? (el as HTMLElement).closest?.(".pin") : null;
      if (pinEl) {
        const id = pinEl.getAttribute("data-pin-id");
        if (id && id !== pinDragFrom) {
          const a = pinDragFrom;
          void (async () => { try { await onAddNote?.(a, id); } catch { /* ignore */ } })();
        }
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [pinDragFrom, onAddNote]);

  /** Ghim trên thẻ: chọn lần lượt hai đinh để nối bằng ghi chú tự do (không chấm, không trừ điểm). */
  const addNote = async (a: string, b: string) => {
    if (!onAddNote) return;
    await onAddNote(a, b);
  };
  const onPinClick = (cardId: string) => {
    if (!pinSel) { setPinSel(cardId); return; }
    if (pinSel === cardId) { setPinSel(null); return; }
    const a = pinSel;
    setPinSel(null);
    void addNote(a, cardId);
  };
  /** Kéo từ đinh này sang đinh kia. */
  const onPinPointerDown = (e: React.PointerEvent, cardId: string) => {
    e.stopPropagation();
    setPinDragFrom(cardId);
  };

  // Tray state
  const [localSlots, setLocalSlots] = useState<[TraySel, TraySel]>([null, null]);
  const slots = (traySlots ?? localSlots) as [TraySel, TraySel];
  const setSlots = (next: [TraySel, TraySel] | ((prev:[TraySel,TraySel])=>[TraySel,TraySel])) => {
    const value = typeof next === 'function' ? (next as any)(slots) : next;
    if (onTraySlotsChange) onTraySlotsChange(value); else setLocalSlots(value);
  };
  const [trayFolded, setTrayFolded] = useState(false);
  const [trayMsg, setTrayMsg] = useState("Mở tài liệu, bấm chọn một dòng rồi đưa vào ô.");
  const [reportBlockedMsg, setReportBlockedMsg] = useState<string | null>(null);

  // keep slots valid
  useEffect(() => {
    const docIds = new Set(docs.map((d:any)=>d.id));
    setSlots((prev:any) => [prev[0] && docIds.has(prev[0].docId) ? prev[0] : null, prev[1] && docIds.has(prev[1].docId) ? prev[1] : null]);
  }, [docs.map((d:any)=>d.id).join('|')]);

  const submitTray = async () => {
    const [a,b] = slots;
    if (!a || !b) return;
    const payloadA = { docId: a.docId, text: a.text, lineText: a.text };
    const payloadB = { docId: b.docId, text: b.text, lineText: b.text };
    // onPresent/onBoardLink will be called with special objects via workspace wrapper
    if (onPresent) await (onPresent as any)(payloadA, payloadB);
    else await (onBoardLink as any)(payloadA, payloadB);
  };

  useEffect(() => {
    if (!boardMsg) return;
    if (boardMsg.ok === false) setTrayMsg("Lập luận chưa đủ vững.");
    if (boardMsg.ok === true) setTrayMsg("Đã ghi nhận liên kết.");
  }, [boardMsg]);

  const activeIndex = Math.max(0, chapters.findIndex((ch: any) => ch.id === activeChapterId));
  const activeChapter = chapters[activeIndex] ?? null;
  const trayCount = slots.filter(Boolean).length;

  /** Part 3: danh sách hồ sơ vừa chuyển đến cho chương đang mở. */
  const arrivedItems: ArrivedItem[] = useMemo(() => {
    const bundles: any[] = Array.isArray(fileBundles) ? fileBundles : [];
    if (bundles.length > 0) {
      return bundles.map((b: any) => ({
        id: String(b.id),
        label: String(b.label || 'Hồ sơ mới'),
        code: String(b.code || ''),
        docCount: Array.isArray(b.docIds) ? b.docIds.length : 0,
        isBundle: true,
        sealed: !(unsealedBundleIds ?? []).includes(b.id),
        docIds: Array.isArray(b.docIds) ? b.docIds.map(String) : [],
      }));
    }
    const chOrder = activeChapter?.order;
    const inCh = chOrder != null ? docs.filter((d: any) => d.chapter === chOrder) : [];
    const list = inCh.length ? inCh : docs;
    return list.map((d: any) => ({
      id: String(d.id),
      label: String(d.title || d.id),
      code: String(d.code || String(d.id).toUpperCase()),
      docCount: 1,
      isBundle: false,
      sealed: false,
      docIds: [String(d.id)],
    }));
  }, [fileBundles, unsealedBundleIds, docs, activeChapter?.order]);

  /** Part 6: xác định người khai của tài liệu (declarantId hoặc suy từ tên trong tiêu đề). */
  const resolveDeclarant = (docId: string) => {
    const allDocs: any[] = Array.isArray(c?.documents) ? c.documents : [];
    const doc = docs.find((d: any) => d.id === docId) || allDocs.find((d: any) => d.id === docId);
    if (!doc) return null;
    const allSuspects: any[] = Array.isArray(c?.suspects) ? c.suspects : [];
    if (doc.declarantId) {
      const byId = allSuspects.find((s: any) => s.id === doc.declarantId);
      if (byId) return byId;
    }
    const title = String(doc.title || '');
    const byName = allSuspects.find((s: any) => {
      const name = String(s.name || '').trim();
      if (!name) return false;
      const last = name.split(/\s+/).slice(-1)[0] || '';
      return title.includes(name) || (last.length >= 2 && title.includes(last));
    });
    return byName || null;
  };

  return (
    <div className="boardStage">
      <header className="boardHeader">
        <h1>{c.title}</h1>
        <span className="boardVictim">{c.victim?.name ? `${c.victim.name}` : ''}{c.time_label ? `, ${c.time_label}` : ''}</span>
      </header>

      <div className="boardSteps">
        {(chapters.length ? chapters : [{id:'c1',title:'Chương 1'}]).map((ch: any, i: number) => (
          <span key={ch.id || i} className={i === activeIndex ? "on" : (i < activeIndex ? "done" : "")}>{ch.title || `Chương ${i + 1}`}</span>
        ))}
      </div>

      <div className="boardTask">{missionText}</div>

      <div className="boardWrap">
      {briefingLine ? (
        <div className={`chapterBrief ${briefingCollapsed ? 'collapsed' : 'open'}`}>
          <div className="chapterBriefHead" onClick={onToggleBriefing} role="button" tabIndex={0} aria-expanded={!briefingCollapsed}
            onKeyDown={(e)=>{ if(e.key==='Enter'||e.key===' ') { e.preventDefault(); onToggleBriefing?.(); } }}>
            <div className="chapterBriefIdentity">
              <span className="chapterBriefAvatar" aria-hidden="true">
                {briefingLine.avatar ? <img src={briefingLine.avatar} alt="" /> : <i>{(briefingLine.speaker || '?').trim().split(/\s+/).slice(-1)[0]?.[0] || '?'}</i>}
              </span>
              <div>
                <div className="chapterBriefWho">Điều phối viên · Lệnh điều tra mới</div>
                <div className="chapterBriefName">{briefingLine.speaker}{briefingLine.role ? <span style={{fontWeight:500, color:'#5a5045'}}> · {briefingLine.role}</span> : null}</div>
              </div>
            </div>
            <div className="chapterBriefHeadRight">
              {arrivedItems.length > 0 ? <span className="arrivedBadge">{arrivedItems.length} hồ sơ vừa đến</span> : null}
              <button type="button" className="chapterBriefToggle" onClick={(e)=>{ e.stopPropagation(); onToggleBriefing?.(); }}>{briefingCollapsed ? 'Mở lại' : 'Thu gọn'}</button>
            </div>
          </div>
          {!briefingCollapsed && (
            <div className="chapterBriefBody">
              <div className="chapterBriefText">{briefingLine.text}</div>
              {arrivedItems.length > 0 && (
                <div className="arrivedList" onPointerDown={(e) => e.stopPropagation()}>
                  <div className="arrivedTitle">Hồ sơ vừa chuyển đến chương này</div>
                  {arrivedItems.map((it) => {
                    if (it.isBundle) {
                      const unsealedDocs = docs.filter((d: any) => it.docIds.includes(String(d.id)));
                      return (
                        <div key={it.id} className={`arrivedItem ${it.sealed ? 'sealed' : 'open'}`}>
                          <span className={`arrivedSeal ${it.sealed ? '' : 'ok'}`}>{it.sealed ? 'Niêm phong' : 'Đã bóc'}</span>
                          <span className="arrivedLabel">
                            <b>{it.code ? `${it.code} · ` : ''}{it.label}</b>
                            <small>
                              {it.docCount} tài liệu · {it.sealed
                                ? 'bóc phong bì trên bảng để mở'
                                : (unsealedDocs.map((d: any) => d.title).join(', ') || 'Sẵn sàng trên bảng')}
                            </small>
                          </span>
                        </div>
                      );
                    }
                    const docMeta = docs.find((d: any) => d.id === it.id);
                    return (
                      <button key={it.id} type="button" className="arrivedItem open docItem"
                        onClick={() => onOpenDoc(it.id)}>
                        <span className="arrivedSeal ok">{it.code}</span>
                        <span className="arrivedLabel">
                          <b>{it.label}</b>
                          <small>{docMeta?.description || 'Bấm để mở hồ sơ'}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      ) : null}
      <div className="boardRoot">
        <div className="boardCanvasArea" ref={wrapRef} onPointerDown={onWrapPointerDown} onPointerMove={onWrapPointerMove} onPointerUp={onWrapPointerUp} onPointerCancel={onWrapPointerUp}>

          <div className="boardCanvas" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})` }}>
          {cards.map((card, i) => {
            const p = pos[card.id] || { x: 100 + i * 30, y: 100 };
            const rot = card.kind === 'suspect' ? (i % 2 ? 2 : -2) : (i % 2 ? 1.5 : -1.5);
            // Lệch nhẹ và nghiêng nhẹ cho mỗi thẻ.
            const offX = ((i * 7) % 5) - 2;
            const offY = ((i * 5) % 3) - 1;
            const transform = `translate(${offX}px, ${offY}px) rotate(${rot}deg)`;
            const pickable = !!contradictionPick && card.kind === "doc" && contradictionPick.pickableDocIds.includes(card.pinId);
            const pickedIdx = pickable ? contradictionPick!.pickedDocIds.indexOf(card.pinId) : -1;
            const docLayout = card.kind === "doc"
              ? (card.doc?.layout
                || (card.doc?.type === 'receipt' ? 'receipt'
                  : (card.doc?.type === 'message' || card.doc?.type === 'chat') ? 'chat'
                  : (card.doc?.type === 'handwritten' || card.doc?.type === 'note' || card.doc?.type === 'handwriting') ? 'note'
                  : (card.doc?.type === 'photo' || card.doc?.type === 'camera' || card.doc?.type === 'cctv' || (Array.isArray(card.doc?.images) && card.doc.images.length) || card.doc?.image) ? 'photo'
                  : 'a4'))
              : 'a4';
            const isNote = card.kind === "doc" && docLayout === 'note';
            const isHandwriting = isNote; // compat
            const hasImages = !!(card.doc?.image || (Array.isArray(card.doc?.images) && card.doc.images.length));
            const isRealDoc = card.kind === "doc" && (docLayout === 'receipt' || docLayout === 'chat' || docLayout === 'note' || docLayout === 'photo' || hasImages);
            const cardClass = `card ${card.kind === "suspect" ? "suspectCard" : "docCard"} ${card.docType === "photo" ? "photo" : ""} ${card.kind === "evidence" ? "evidenceCard" : ""} ${pickable ? "dtaskPickable" : ""} ${pickedIdx !== -1 ? "dtaskPicked" : ""} ${isRealDoc ? "realDocCard bare is-" + docLayout : ""}`;
            const sz = getCardSize(card);
            const docRawId = card.id.startsWith("doc:") ? card.id.slice(4) : card.pinId;
            const docContent = card.kind === "doc" ? (docsContent?.[docRawId] ?? card.doc?.content) : undefined;
            const docPages = card.kind === "doc" ? (docsPages?.[docRawId] ?? card.doc?.pages ?? null) : null;
            return (
              <div key={card.id} className={cardClass}
                style={{ left: p.x, top: p.y, transform, zIndex: z[card.id] || 1, width: (typeof isRealDoc !== 'undefined' && isRealDoc) ? undefined : sz.w }}
                onPointerDown={(e) => onCardPointerDown(e, card)}
                onPointerMove={onCardPointerMove}
                onPointerUp={() => onCardPointerUp(card)}
                draggable={pickable || undefined}
                onDragStart={pickable ? (e) => {
                  e.dataTransfer.setData("application/x-vlg-doc", card.pinId);
                  e.dataTransfer.setData("text/plain", card.pinId);
                  e.dataTransfer.effectAllowed = "copy";
                } : undefined}
                onClick={pickable ? (e) => {
                  e.stopPropagation();
                  contradictionPick!.onPickDoc(card.pinId);
                } : undefined}
              >
                {pickable ? <span className="dtaskPickBadge">{pickedIdx !== -1 ? `Đã chọn ${pickedIdx + 1}` : "Kéo / bấm"}</span> : null}
                <button
                  className={`pin doc-pin ${pinSel === card.id ? "sel" : ""} ${isRealDoc ? "is-real" : ""} ${isNote ? "is-note" : ""}`}
                  aria-label={`Ghim ${card.title}`}
                  data-pin-id={card.id}
                  style={isRealDoc ? { top: docLayout === 'receipt' ? 12 : docLayout === 'note' ? 8 : 9 } : undefined}
                  onPointerDown={(e) => onPinPointerDown(e, card.id)}
                  onClick={(e) => { e.stopPropagation(); onPinClick(card.id); }}
                />
                {card.kind === "suspect" ? (
                  <div className="cardPolaroid">
                    <div className="cardPolaroidPhoto">
                      {card.image ? (
                        <img src={card.image} alt={card.title} draggable={false} />
                      ) : (
                        <div className="cardSuspectFallback" aria-hidden="true">
                          <span>{(card.title || '?').trim().split(/\s+/).slice(-1)[0]?.[0] || '?'}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  (() => {
                    const l = docLayout;
                    const hasImages = !!(card.doc?.image || (Array.isArray(card.doc?.images) && card.doc.images.length));
                    const isReal = l === 'receipt' || l === 'chat' || l === 'note' || l === 'photo' || hasImages;
                    return (
                  <div className={`cardDocFrame ${isReal ? `is-${l}` : ''} doc-object-wrap`}>
                    <div className={`cardDocScale ${isReal ? `is-${l}` : ''} doc-object`}>
                      {card.doc ? (
                        <DocPagePreview doc={card.doc} content={docContent} pages={docPages} slug={props.slug} />
                      ) : (
                        <div className="cardDocFallback" />
                      )}
                    </div>
                  </div>
                    );
                  })()
                )}

                {isRealDoc ? (
                  <div className="cardTapeLabel">
                    {card.code ? <span className="cardLabelCode">{card.code}</span> : null}
                    <span className="cardLabelName" title={card.title}>{(() => {
                      const t = String(card.title || '').trim();
                      if (t === '-' || t === '.' || !t) return 'Ảnh hiện trường';
                      return t;
                    })()}</span>
                  </div>
                ) : (
                  <div className="cardLabelStrip">
                    {card.kind !== "suspect" && card.code ? <span className="cardLabelCode">{card.code}</span> : null}
                    <span className="cardLabelName" title={card.title}>{(() => { const t = String(card.title || '').trim(); return (t === '-' || t === '.' || !t) ? 'Ảnh hiện trường' : t; })()}</span>
                  </div>
                )}

                {card.isNew && <span className="newTag">Mới</span>}
              </div>
            );
          })}

          <svg className="boardSvg" width={1400} height={900} viewBox="0 0 1400 900" preserveAspectRatio="none" style={{ pointerEvents: 'none', zIndex: 500 }}>
            {links.map((l, i) => {
              const a = getAnchor(l.a); const b = getAnchor(l.b);
              if (!a || !b) return null;
              return <path key={i} data-rule="1" style={{ pointerEvents: "none" }} d={`M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${Math.max(a.y, b.y) + 40} ${b.x} ${b.y}`} fill="none" stroke="#a3150d" strokeWidth="2.5" />;
            })}
            {(boardNotes ?? []).map((n: any, i: number) => {
              const a = getAnchorByCardId(String(n.a ?? ''));
              const b = getAnchorByCardId(String(n.b ?? ''));
              if (!a || !b) return null;
              return <path key={`n${i}`} data-note-id={String(n.id)} d={`M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${Math.max(a.y, b.y) + 40} ${b.x} ${b.y}`} fill="none" stroke="#a3150d" strokeWidth="2.5" strokeDasharray="8 4" style={onRemoveNote ? { cursor: "pointer", pointerEvents: "visibleStroke" } : { pointerEvents: "none" }} onClick={(e) => { e.stopPropagation(); onRemoveNote?.(String(n.id)); }} />;
            })}
            {pinDragFrom && pinTemp ? (() => {
              const a = getAnchorByCardId(pinDragFrom);
              if (!a || !wrapRef.current) return null;
              const rect = wrapRef.current.getBoundingClientRect();
              const tx = (pinTemp.x - rect.left - pan.x) / scale;
              const ty = (pinTemp.y - rect.top - pan.y) / scale;
              return <path d={`M${a.x} ${a.y}Q${(a.x + tx) / 2} ${Math.max(a.y, ty) + 40} ${tx} ${ty}`} fill="none" stroke="#a3150d" strokeWidth="2.5" strokeDasharray="8 4" opacity={0.7} pointerEvents="none" />;
            })() : null}
          </svg>
          </div>

          <div className="boardFloatControls" onPointerDown={(e) => e.stopPropagation()}>
            <div className="boardFloatLeft">
              <div className="boardZoom">
                <button type="button" className="boardZoomBtn" aria-label="Thu nhỏ" title="Thu nhỏ" onClick={() => { const w=wrapRef.current; if(w) zoomAt(w.getBoundingClientRect().left+w.clientWidth/2, w.getBoundingClientRect().top+w.clientHeight/2, scale/1.15); }}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
                </button>
                <button type="button" className="boardZoomBtn" aria-label="Xem toàn bộ" title="Xem toàn bộ" onClick={() => fitToCards()}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3H3v4M17 3h4v4M7 21H3v-4M17 21h4v-4" /></svg>
                </button>
                <button type="button" className="boardZoomBtn" aria-label="Phóng to" title="Phóng to" onClick={() => { const w=wrapRef.current; if(w) zoomAt(w.getBoundingClientRect().left+w.clientWidth/2, w.getBoundingClientRect().top+w.clientHeight/2, scale*1.15); }}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                </button>
                <button type="button" className="boardZoomPct" aria-label="Đặt lại thu phóng 100%" title="Về 100%" onClick={() => { const w=wrapRef.current; if(w){ const cx=w.getBoundingClientRect().left+w.clientWidth/2; const cy=w.getBoundingClientRect().top+w.clientHeight/2; const worldX=(cx - w.getBoundingClientRect().left - pan.x)/scale; const worldY=(cy - w.getBoundingClientRect().top - pan.y)/scale; setScale(1); setPan({ x: cx - w.getBoundingClientRect().left - worldX*1, y: cy - w.getBoundingClientRect().top - worldY*1 }); } else { setScale(1); } }}>
                  {Math.round(scale * 100)}%
                </button>
              </div>
            </div>
            <div className="boardFloatCenter">
              <button
                type="button"
                className={`boardReportBtn ${!showReport ? "isLocked" : ""}`}
                aria-label="Báo cáo"
                title={showReport ? "Lập báo cáo" : "Chưa thể lập báo cáo"}
                onClick={() => {
                  if (!showReport) {
                    setReportBlockedMsg("Chưa đủ điều kiện để lập báo cáo.");
                    window.setTimeout(() => setReportBlockedMsg(null), 2200);
                    return;
                  }
                  setReportBlockedMsg(null);
                  onOpenReport();
                }}
              >
                BÁO CÁO
              </button>
              {reportBlockedMsg && <div className="boardReportBlockedMsg" role="status">{reportBlockedMsg}</div>}
            </div>
            <div className="boardFloatRight">
              {showNotebook && (
                <button type="button" className="boardIconBtn" aria-label="Sổ tay" title="Sổ tay" onClick={onOpenNotebook}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h8a2 2 0 0 1 2 2v13l-2-1-2 1-2-1-2 1-2-1-2 1V6a2 2 0 0 1 2-2Z" /><path d="M9 8h6M9 12h6" /></svg>
                </button>
              )}
              {showHints && (
                <button type="button" className="boardIconBtn" aria-label={`Gợi ý${typeof hintsUsedCount === "number" ? `, đã dùng ${hintsUsedCount}` : ""}`} title={`Gợi ý${typeof hintsUsedCount === "number" ? ` (đã dùng ${hintsUsedCount})` : ""}`} onClick={onOpenHints}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 22h4M8 14c-1.2-1-2-2.5-2-4a6 6 0 1 1 12 0c0 1.5-.8 3-2 4l-1 2h-6l-1-2Z" /></svg>
                  {typeof hintsUsedCount === "number" && <span className="boardIconBadge" aria-hidden="true">{hintsUsedCount}</span>}
                </button>
              )}
            </div>
          </div>
        </div>

        {(fileBundles && fileBundles.length > 0) && (
          <div className="fileBundles" onPointerDown={(e)=>e.stopPropagation()}>
            {fileBundles.filter((b:any) => !(unsealedBundleIds||[]).includes(b.id)).map((b:any) => {
              const docCount = (b.docIds || []).length;
              return (
                <button key={b.id} type="button" className="fileBundle" title={`Bóc phong bì: ${b.label}`} onClick={() => onUnsealBundle?.(b.id)}>
                  <span className="bundleFlap" aria-hidden="true" />
                  <span className="bundleHead">
                    <span className="seal">NIÊM PHONG</span>
                    {b.code ? <span className="bundleCode">{b.code}</span> : null}
                  </span>
                  <span className="label">{b.label}</span>
                  <span className="meta"><b>{docCount}</b> tài liệu <span className="dot">·</span> Bấm để bóc</span>
                </button>
              );
            })}
          </div>
        )}
        {trayVisible && (
          <div className={`tray ${trayFolded ? 'min' : ''}`} onPointerDown={(e)=>e.stopPropagation()}>
            <div className="trayTop">
              <span className="trayCount">Đã đặt {trayCount}/2 chứng cứ</span>
              <span className="trayTopBtns">
                <button className="trayBtn" onClick={() => setTrayFolded(v=>!v)}>{trayFolded ? 'Mở rộng' : 'Thu gọn'}</button>
              </span>
            </div>
            <h2 className="trayPrompt"><span className="tag">Cần chứng minh</span><br />{trayPrompt || missionText}</h2>
            {[0,1].map((i) => {
              const sel = slots[i];
              const declarant = sel ? resolveDeclarant(sel.docId) : null;
              const declarantName = declarant ? `${declarant.name}${declarant.role ? ' · ' + declarant.role : ''}` : '';
              return (
                <div key={i} className={`slot ${sel ? 'full' : ''}`}>
                  {sel ? (
                    <span className="filled">
                      {declarant ? (
                        <span className="declarantAvatar" title={declarantName}>
                          {declarant.avatar
                            ? <img src={declarant.avatar} alt={declarant.name} draggable={false} />
                            : <i>{(declarant.name || '?').trim().split(/\s+/).slice(-1)[0]?.[0] || '?'}</i>}
                        </span>
                      ) : (
                        <span className="mini" aria-hidden="true"></span>
                      )}
                      <span className="slotText">
                        <b>{sel.text}</b>
                        <span className="slotDoc">{sel.docTitle}</span>
                        {declarant ? <span className="slotDeclarant">{declarant.name}{declarant.role ? ` · ${declarant.role}` : ''}</span> : null}
                      </span>
                      <button className="x" aria-label="Bỏ chứng cứ" onClick={(e)=>{ e.stopPropagation(); setSlots((prev) => { const n: [TraySel, TraySel] = [prev[0], prev[1]]; n[i] = null; return n; }); }}>×</button>
                    </span>
                  ) : <>Chứng cứ {i+1}<br />Mở tài liệu rồi chọn dòng hoặc bật bút dạ quang</>}
                </div>
              );
            })}
            <button className="goStamp" disabled={!(slots[0] && slots[1])} onClick={() => { void submitTray(); }}>Trình</button>
            <div className="trayScoreWrap">
              <p className="trayScore">{scoreText || ''}</p>
              <p className="trayHintCost" title="Mỗi gợi ý đã mở bị trừ vào điểm chung cuộc">
                Gợi ý đã dùng: <b>{hintsUsedCount ?? 0}</b>
                {(hintPenalty ?? 0) > 0 ? <> · Trừ <b className="pen">−{hintPenalty}</b> điểm</> : <> · Chưa trừ điểm</>}
              </p>
            </div>
            <p className="trayMsg" role="status">{trayMsg}</p>
          </div>
        )}
      </div>
    </div>
    </div>
  );
}
