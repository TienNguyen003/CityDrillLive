import { useEffect, useMemo, useRef, useState } from "react";
import "./commanderBrief.css";

type Bundle = { id: string; code?: string; label: string; docIds: string[] };
type Doc = { id: string; code?: string; title: string; description?: string };

type Props = {
  chapter: any;
  caseData: any;
  docs: Doc[];
  fileBundles: Bundle[];
  unsealedBundleIds: string[];
  collapsed: boolean;
  onToggle: () => void;
  /** changes when bar should replay typewriter (e.g. chapter id + open nonce) */
  playKey: string;
};

function buildMessage(chapter: any, caseData: any): string {
  const line = chapter?.briefingLine?.text;
  if (typeof line === "string" && line.trim()) return line.trim();
  const obj = chapter?.objective;
  if (typeof obj === "string" && obj.trim()) return obj.trim();
  const mission = caseData?.briefing?.mission;
  if (typeof mission === "string" && mission.trim()) return mission.trim();
  return "Đọc kỹ hồ sơ mới chuyển đến và đối chiếu dữ kiện trước khi báo cáo.";
}

function formatDateLabel(chapter: any, caseData: any): string {
  const t = chapter?.transition?.timeLabel || caseData?.briefing?.timeLabel || caseData?.time_label || "";
  return String(t || "").trim() || "HỒ SƠ VỤ ÁN";
}

export default function CommanderBriefBar({ chapter, caseData, docs, fileBundles, unsealedBundleIds, collapsed, onToggle, playKey }: Props) {
  const fullText = useMemo(() => buildMessage(chapter, caseData), [chapter, caseData]);
  const [shown, setShown] = useState("");
  const [done, setDone] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const idxRef = useRef(0);
  const typedKeyRef = useRef<string>("");

  const speaker = chapter?.briefingLine?.speaker || "Trung tá Khải";
  const role = chapter?.briefingLine?.role || "Điều phối hiện trường";
  const dateLabel = formatDateLabel(chapter, caseData);

  const arrivedItems = useMemo(() => {
    const unsealed = new Set(unsealedBundleIds || []);
    const byId = new Map((docs || []).map((d) => [String(d.id), d]));
    const items: Array<{ key: string; code: string; label: string; meta: string; sealed: boolean }> = [];
    for (const b of fileBundles || []) {
      const ids = Array.isArray(b.docIds) ? b.docIds : [];
      const names = ids.map((id) => byId.get(String(id))?.title).filter(Boolean) as string[];
      const sealed = !unsealed.has(b.id);
      items.push({
        key: `b:${b.id}`,
        code: b.code || "HS",
        label: b.label || "Tập hồ sơ",
        meta: sealed ? `${ids.length} tài liệu · đang niêm phong` : (names.length ? names.join(", ") : `${ids.length} tài liệu`),
        sealed,
      });
    }
    // fallback: if no bundles, list docs
    if (items.length === 0) {
      for (const d of docs || []) {
        items.push({ key: `d:${d.id}`, code: d.code || "HS", label: d.title, meta: d.description || "Tài liệu", sealed: false });
      }
    }
    return items;
  }, [docs, fileBundles, unsealedBundleIds]);

  const stopTyping = () => {
    if (timerRef.current) { window.clearTimeout(timerRef.current); timerRef.current = null; }
  };

  const playKeyTick = (ch: string) => {
    try {
      const Ctx = (window.AudioContext || (window as any).webkitAudioContext);
      if (!Ctx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") { void ctx.resume().catch(() => {}); }
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const isLineBreak = ch === "\n";
      osc.type = "square";
      osc.frequency.setValueAtTime(isLineBreak ? 180 : 520 + Math.random() * 120, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(isLineBreak ? 0.018 : 0.012, t + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + (isLineBreak ? 0.05 : 0.028));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + (isLineBreak ? 0.055 : 0.03));
    } catch {
      /* ignore audio errors */
    }
  };

  useEffect(() => {
    stopTyping();
    if (collapsed) return;

    // Cùng một lời (cùng chương + cùng nội dung) thì không gõ lại khi đóng/mở.
    const typeKey = `${chapter?.id ?? ""}::${fullText}`;
    if (typedKeyRef.current === typeKey) {
      setShown(fullText);
      setDone(true);
      idxRef.current = fullText.length;
      return;
    }

    idxRef.current = 0;
    setShown("");
    setDone(false);

    const tick = () => {
      const i = idxRef.current;
      if (i >= fullText.length) {
        setDone(true);
        typedKeyRef.current = typeKey;
        timerRef.current = null;
        return;
      }
      const ch = fullText[i]!;
      idxRef.current = i + 1;
      setShown(fullText.slice(0, i + 1));
      if (ch.trim()) playKeyTick(ch); // skip sound for spaces
      const delay = ch === "\n" ? 180 : (ch === "." || ch === "!" || ch === "?") ? 90 : (ch === "," || ch === ":" || ch === ";") ? 55 : 22 + Math.random() * 28;
      timerRef.current = window.setTimeout(tick, delay);
    };
    timerRef.current = window.setTimeout(tick, 220);
    return () => { stopTyping(); };
  }, [fullText, collapsed, playKey, chapter?.id]);

  useEffect(() => () => {
    stopTyping();
    try { audioCtxRef.current?.close(); } catch {}
  }, []);

  if (collapsed) return null;

  return (
    <div className="cmdBrief" role="region" aria-label="Lệnh giao của điều phối viên">
      <div className="cmdBriefInner">
        <div className="cmdBriefLeft">
          <div className="cmdBriefKicker">
            <span className="cmdBriefDot" aria-hidden="true" />
            <span className="cmdBriefKickerText">{speaker.toUpperCase()} · {dateLabel.toUpperCase()} · LỆNH GIAO MỚI</span>
          </div>
          <div className="cmdBriefRole">{role}</div>
          <div className="cmdBriefText" aria-live="polite">
            {shown}
            {!done ? <span className="cmdBriefCursor" aria-hidden="true">▌</span> : null}
          </div>
        </div>

        <div className="cmdBriefRight">
          <div className="cmdBriefRightTop">
            <div className="cmdBriefFilesHead">HỒ SƠ VỪA CHUYỂN ĐẾN</div>
            <button type="button" className="cmdBriefAck" onClick={onToggle}>ĐÃ RÕ ▴</button>
          </div>
          <div className="cmdBriefFiles">
            {arrivedItems.map((it) => (
              <div key={it.key} className={`cmdBriefFile ${it.sealed ? "sealed" : "open"}`}>
                <span className="cmdBriefFileCode">{it.code}</span>
                <span className="cmdBriefFileBody">
                  <b>{it.label}</b>
                  <small>{it.meta}</small>
                </span>
              </div>
            ))}
            {arrivedItems.length === 0 && <div className="cmdBriefFileEmpty">Chưa có hồ sơ mới.</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
