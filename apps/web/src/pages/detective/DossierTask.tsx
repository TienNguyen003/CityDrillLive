import { useEffect, useMemo, useRef, useState } from "react";
import { detectiveApi } from "../../lib/detectiveApi";
import "./dossierTask.css";

type Tone = "ok" | "bad" | "info";
type BoardPickState = {
  taskId: string;
  pickableDocIds: string[];
  pickedDocIds: string[];
  handler: ((docId: string) => void) | null;
} | null;

type DossierTaskProps = {
  task: any;
  chapterId: string;
  chapterTitle?: string;
  chapterIndex: number;
  chapterTotal: number;
  slug: string;
  caseCode?: string;
  caseTitle?: string;
  suspects?: any[];
  score: number;
  maxScore: number;
  priorState?: { taskPassed?: boolean; taskPenalty?: number; taskHintUsed?: boolean } | null;
  variant: "drawer" | "overlay";
  onRefresh: () => Promise<void> | void;
  onClose?: () => void;
  onNotify?: (msg: string, tone?: Tone) => void;
  onBoardPickChange?: (state: BoardPickState) => void;
};

const STAMP_VERDICTS: Array<{ key: "proven" | "refuted" | "unknown"; label: string; img: string; keyCap: string }> = [
  { key: "proven", label: "ĐÃ CHỨNG MINH", img: "/img/stamp-proven.png", keyCap: "1" },
  { key: "refuted", label: "BỊ BÁC BỎ", img: "/img/stamp-refuted.png", keyCap: "2" },
  { key: "unknown", label: "CHƯA ĐỦ CĂN CỨ", img: "/img/stamp-unknown.png", keyCap: "3" },
];

const STAMP_LABEL: Record<string, string> = {
  proven: "ĐÃ CHỨNG MINH",
  refuted: "BỊ BÁC BỎ",
  unknown: "CHƯA ĐỦ CĂN CỨ",
};

const personKeyOf = (opt: any) => String(opt?.personId ?? opt?.personName ?? opt?.id ?? "");

export function DossierTask(props: DossierTaskProps) {
  const {
    task,
    chapterId,
    chapterTitle,
    chapterIndex,
    chapterTotal,
    slug,
    caseCode,
    caseTitle,
    suspects,
    score,
    maxScore,
    priorState,
    variant,
    onRefresh,
    onClose,
    onNotify,
    onBoardPickChange,
  } = props;

  const options: any[] = Array.isArray(task?.options) ? task.options : [];
  const type: string = task?.type ?? "";
  const penalty = Math.max(0, Number(task?.penalty) || 0);
  const stageNumber = task?.stage != null && String(task.stage).trim() !== "" ? task.stage : chapterIndex + 1;
  const stageLabel = `${chapterIndex + 1}/${chapterTotal}`;

  const [verdicts, setVerdicts] = useState<Record<string, string>>({});
  const [activeRow, setActiveRow] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [slots, setSlots] = useState<[string | null, string | null]>([null, null]);
  const [busy, setBusy] = useState(false);
  const [passed, setPassed] = useState(false);
  const [resultMsg, setResultMsg] = useState<{ tone: Tone; text: string } | null>(null);
  const [hintText, setHintText] = useState<string | null>(null);
  const [hintBusy, setHintBusy] = useState(false);
  const [hintUsed, setHintUsed] = useState(!!priorState?.taskHintUsed);
  const [penaltyTotal, setPenaltyTotal] = useState(Math.max(0, Number(priorState?.taskPenalty) || 0));
  const [toast, setToast] = useState<{ tone: Tone; text: string } | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const toastTimer = useRef<any>(null);

  const showToast = (text: string, tone: Tone = "info") => {
    setToast({ text, tone });
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  };
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // Nếu người chơi đã mở manh mối trước đó, lấy lại nội dung (server không trừ thêm lần nữa).
  useEffect(() => {
    if (!hintUsed || hintText || !task?.hasHint || passed) return;
    let alive = true;
    void (async () => {
      try {
        const res = await detectiveApi.taskHint(slug, chapterId, task.id);
        if (!alive) return;
        if (res?.hint) setHintText(res.hint);
        if (typeof res?.totalPenalty === "number") setPenaltyTotal(res.totalPenalty);
      } catch { /* ignore */ }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openHint = async () => {
    if (hintBusy || passed || !task?.hasHint || hintUsed) return;
    setHintBusy(true);
    try {
      const res = await detectiveApi.taskHint(slug, chapterId, task.id);
      if (res?.hint) setHintText(res.hint);
      setHintUsed(true);
      if (typeof res?.totalPenalty === "number") setPenaltyTotal(res.totalPenalty);
      const msg = res?.charged && penalty > 0 ? `Đã mở manh mối (−${penalty} điểm)` : "Đã mở manh mối";
      showToast(msg, "info");
      await onRefresh();
    } catch (e: any) {
      showToast(e?.message || "Không thể mở manh mối.", "bad");
    } finally {
      setHintBusy(false);
    }
  };

  const submit = async (response: any) => {
    if (busy || passed) return;
    setBusy(true);
    setResultMsg(null);
    try {
      const res = await detectiveApi.checkTask(slug, chapterId, task.id, response);
      if (typeof res?.totalPenalty === "number") setPenaltyTotal(res.totalPenalty);
      if (res?.correct) {
        setPassed(true);
        setResultMsg({ tone: "ok", text: "Chính xác! Câu trả lời đã được ghi nhận." });
        showToast(variant === "overlay" ? "Chính xác! Đã ghi nhận câu trả lời." : "Chính xác! Đã hoàn thành chặng.", "ok");
        if (variant === "drawer") onNotify?.("Chính xác! Đã hoàn thành chặng.", "ok");
        await onRefresh();
      } else {
        const pen = Math.max(0, Number(res?.penalty) || 0);
        const msg = pen > 0
          ? `Chưa chính xác. Bị trừ ${pen} điểm. Hãy xem lại hồ sơ và thử lại.`
          : "Chưa chính xác. Hãy xem lại hồ sơ và thử lại.";
        setResultMsg({ tone: "bad", text: msg });
        showToast(pen > 0 ? `Sai! −${pen} điểm` : "Chưa chính xác!", "bad");
        await onRefresh();
      }
    } catch (e: any) {
      const msg = e?.message || "Không thể gửi câu trả lời.";
      setResultMsg({ tone: "bad", text: msg });
      showToast(msg, "bad");
    } finally {
      setBusy(false);
    }
  };

  // ---- Mode 1: audit_stamps ----
  const applyStamp = (verdict: "proven" | "refuted" | "unknown") => {
    if (passed || busy) return;
    const row = options[activeRow];
    if (!row) return;
    const next: Record<string, string> = { ...verdicts, [row.id]: verdict };
    setVerdicts(next);
    if (resultMsg && resultMsg.tone === "bad") setResultMsg(null);
    for (let step = 1; step <= options.length; step++) {
      const i = (activeRow + step) % options.length;
      const candidate = options[i];
      if (candidate && !next[candidate.id]) { setActiveRow(i); break; }
    }
  };
  const auditDone = options.length > 0 && options.every((o) => !!verdicts[o.id]);
  const submitAudit = () => {
    if (!auditDone) return;
    const payload = options.reduce((acc, o) => { acc[o.id] = verdicts[o.id]; return acc; }, {} as Record<string, string>);
    void submit({ verdicts: payload });
  };

  useEffect(() => {
    if (variant !== "drawer" || type !== "audit_stamps" || passed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "1") { e.preventDefault(); applyStamp("proven"); }
      else if (e.key === "2") { e.preventDefault(); applyStamp("refuted"); }
      else if (e.key === "3") { e.preventDefault(); applyStamp("unknown"); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ---- Mode 3: MCQ keyboard A/B/C/D ----
  useEffect(() => {
    if (type !== "mcq" || passed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const idx = ["a", "b", "c", "d"].indexOf(e.key.toLowerCase());
      const opt = idx >= 0 ? options[idx] : null;
      if (opt) { setSelected(opt.id); if (resultMsg?.tone === "bad") setResultMsg(null); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [type, passed, options.map((o) => o.id).join("|"), resultMsg?.tone]);

  // ---- Mode 4: two_testimonies ----
  const assignStatement = (slotIdx: 0 | 1, optId: string) => {
    if (passed || busy) return;
    const opt = options.find((o) => o.id === optId);
    if (!opt) return;
    const otherIdx: 0 | 1 = slotIdx === 0 ? 1 : 0;
    const otherId = slots[otherIdx];
    if (otherId) {
      if (otherId === optId) { showToast("Lời khai này đã được chọn ở ô kia.", "bad"); return; }
      const otherOpt = options.find((o) => o.id === otherId);
      if (otherOpt && personKeyOf(otherOpt) === personKeyOf(opt)) {
        showToast("Hãy chọn lời khai của hai người khác nhau!", "bad");
        return;
      }
    }
    const next: [string | null, string | null] = [slots[0], slots[1]];
    next[slotIdx] = optId;
    setSlots(next);
    if (resultMsg?.tone === "bad") setResultMsg(null);
  };
  const onStatementClick = (optId: string) => {
    if (passed || busy) return;
    const usedIdx = slots.indexOf(optId);
    if (usedIdx !== -1) {
      const next: [string | null, string | null] = [slots[0], slots[1]];
      next[usedIdx as 0 | 1] = null;
      setSlots(next);
      return;
    }
    const emptyIdx: 0 | 1 | -1 = slots[0] === null ? 0 : slots[1] === null ? 1 : -1;
    if (emptyIdx === -1) { showToast("Đã đủ 2 lời khai. Bấm vào ô hoặc thẻ đã chọn để gỡ bớt.", "bad"); return; }
    assignStatement(emptyIdx, optId);
  };
  const submitTwo = () => {
    if (!slots[0] || !slots[1]) return;
    void submit({ optionIds: [slots[0], slots[1]] });
  };

  // ---- Mode 5: contradiction_pair ----
  const docIdOfOption = (opt: any) => String(opt?.docId ?? opt?.id ?? "");
  const assignDocToSlot = (slotIdx: 0 | 1, docId: string) => {
    if (passed || busy) return;
    const opt = options.find((o) => docIdOfOption(o) === docId);
    if (!opt) { showToast("Tài liệu này không có trong danh sách cần đối chiếu.", "bad"); return; }
    const otherIdx: 0 | 1 = slotIdx === 0 ? 1 : 0;
    if (slots[otherIdx] === opt.id) { showToast("Chứng cứ này đã nằm ở ô kia.", "bad"); return; }
    const next: [string | null, string | null] = [slots[0], slots[1]];
    next[slotIdx] = opt.id;
    setSlots(next);
    if (resultMsg?.tone === "bad") setResultMsg(null);
  };
  const pickDoc = (docId: string) => {
    if (passed || busy) return;
    const opt = options.find((o) => docIdOfOption(o) === docId);
    if (!opt) { showToast("Tài liệu này không có trong danh sách cần đối chiếu.", "bad"); return; }
    const usedIdx = slots.indexOf(opt.id);
    if (usedIdx !== -1) {
      const next: [string | null, string | null] = [slots[0], slots[1]];
      next[usedIdx as 0 | 1] = null;
      setSlots(next);
      return;
    }
    const emptyIdx: 0 | 1 | -1 = slots[0] === null ? 0 : slots[1] === null ? 1 : -1;
    if (emptyIdx === -1) { showToast("Đã đủ 2 chứng cứ. Bấm vào ô để gỡ bớt.", "bad"); return; }
    assignDocToSlot(emptyIdx, docId);
  };
  const pickedDocIds = useMemo(() => slots
    .map((id) => (id ? options.find((o) => o.id === id) : null))
    .filter(Boolean)
    .map((o: any) => docIdOfOption(o)), [slots, options]);
  const pickableDocIds = useMemo(() => options.map(docIdOfOption), [options]);

  useEffect(() => {
    if (type !== "contradiction_pair" || !onBoardPickChange) return;
    onBoardPickChange({
      taskId: task.id,
      pickableDocIds,
      pickedDocIds,
      handler: passed ? null : pickDoc,
    });
    return () => onBoardPickChange(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, task.id, pickedDocIds.join("|"), passed, busy]);

  const submitContradiction = () => {
    if (!slots[0] || !slots[1]) return;
    void submit({ optionIds: [slots[0], slots[1]] });
  };
  const onDropSlot = (slotIdx: 0 | 1, e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(null);
    const docId = e.dataTransfer.getData("application/x-vlg-doc") || e.dataTransfer.getData("text/plain");
    if (!docId) return;
    assignDocToSlot(slotIdx, docId);
  };

  // ---- Mode 2: suspect_lineup ----
  const suspectImage = (opt: any) => {
    if (opt?.image) return String(opt.image);
    const list: any[] = Array.isArray(suspects) ? suspects : [];
    const hit = list.find((s) => s && (s.name === opt?.label || s.id === opt?.personId));
    return hit?.avatar ? String(hit.avatar) : "";
  };
  const submitLineup = () => {
    if (!selected) return;
    void submit({ optionId: selected });
  };
  const submitMcq = () => {
    if (!selected) return;
    void submit({ optionId: selected });
  };

  const hintButtonLabel = penalty > 0 ? `-${penalty} điểm` : "Miễn phí";
  const penaltyNote = penalty > 0 ? `Trả lời sai sẽ bị trừ ${penalty} điểm.` : "Không trừ điểm khi trả lời sai.";
  const penaltyBank = penaltyTotal > 0 ? ` · Đã trừ ${penaltyTotal} điểm` : "";

  // ===================== OVERLAY: suspect_lineup / mcq =====================
  if (variant === "overlay") {
    return (
      <div className="dtask-noir" role="dialog" aria-modal="true" aria-label={task.title}>
        {type === "mcq" && (
          <div className="dtask-stageStamp" aria-hidden="true">
            <span className="sm">CHẶNG</span>
            <span className="lg">{String(stageNumber).padStart(2, "0")}</span>
          </div>
        )}
        <div className="dtask-noirTop">
          <button type="button" className="dtask-backBtn" onClick={() => onClose?.()} disabled={busy}>‹ Quay lại hồ sơ</button>
          <div className="dtask-noirScore">ĐIỂM HỒ SƠ <strong>{score}</strong></div>
        </div>

        {passed ? (
          <div className="dtask-success">
            <div className="dtask-successKicker">ĐÃ TRÌNH {task.speaker ? `· ${task.speaker}` : ""}</div>
            <div className="dtask-successStamp">CHÍNH XÁC</div>
            <p className="dtask-successText">Câu trả lời đã được ghi nhận vào hồ sơ điều tra.</p>
            {penaltyTotal > 0 && <p className="dtask-successPen">Đã trừ {penaltyTotal} điểm cho câu hỏi này.</p>}
            <button type="button" className="dtask-successBtn" onClick={() => onClose?.()}>Tiếp tục</button>
          </div>
        ) : (
          <>
            <div className="dtask-noirCenter">
              <div className="dtask-noirSpeaker">
                {task.speaker || "Điều tra viên"}{task.speakerRole ? ` · ${task.speakerRole}` : ""}
              </div>
              <h1 className="dtask-noirQuestion">{task.title}</h1>
              {task.subtitle ? <p className="dtask-noirSub">{task.subtitle}</p> : null}
              <div className="dtask-kicker">{type === "suspect_lineup" ? "Chọn một người" : "Chọn một đáp án"}</div>

              {type === "suspect_lineup" ? (
                <div className={`dtask-suspectGrid ${selected ? "hasSelection" : ""}`}>
                  {options.map((opt, idx) => {
                    const isSel = selected === opt.id;
                    const img = suspectImage(opt);
                    return (
                      <button
                        type="button"
                        key={opt.id}
                        className={`dtask-suspectCard ${isSel ? "selected" : ""}`}
                        aria-pressed={isSel}
                        disabled={busy}
                        onClick={() => { setSelected(opt.id); if (resultMsg?.tone === "bad") setResultMsg(null); }}
                      >
                        <span className="tape" aria-hidden="true" />
                        <span className="dtask-suspectPhoto">
                          <span className="dtask-suspectNum">N°{String(idx + 1).padStart(2, "0")}</span>
                          {img ? (
                            <img src={img} alt={opt.label} draggable={false} />
                          ) : (
                            <span className="dtask-suspectSilhouette" aria-hidden="true">
                              <span className="head" /><span className="body" />
                            </span>
                          )}
                          <span className="dtask-suspectStamp">NGHI VẤN</span>
                        </span>
                        <span className="dtask-suspectName">{opt.label}</span>
                        {opt.description ? <span className="dtask-suspectRole">{opt.description}</span> : null}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="dtask-mcqList">
                  {options.map((opt, idx) => {
                    const isSel = selected === opt.id;
                    const letter = String.fromCharCode(65 + idx);
                    return (
                      <button
                        type="button"
                        key={opt.id}
                        className={`dtask-mcqOption ${isSel ? "selected" : ""}`}
                        aria-pressed={isSel}
                        disabled={busy}
                        onClick={() => { setSelected(opt.id); if (resultMsg?.tone === "bad") setResultMsg(null); }}
                      >
                        <span className="dtask-mcqKey">{letter}</span>
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="dtask-noirFooter">
              <div className="dtask-noirSubmitRow">
                {task.hasHint ? (
                  <button type="button" className="dtask-noirHint" onClick={() => { void openHint(); }} disabled={hintBusy || hintUsed}>
                    <span><span className="lbl">MANH MỐI</span><span className="cost">{hintUsed ? "Đã mở" : hintButtonLabel}</span></span>
                    <span className="cnt">{hintUsed ? "1/1" : "0/1"}</span>
                  </button>
                ) : (
                  <div className="dtask-noirHint static">
                    <span><span className="lbl">CÂU HỎI</span><span className="cost">Chặng {stageLabel}</span></span>
                  </div>
                )}
                <button
                  type="button"
                  className={`dtask-noirSubmit ${selected ? "ready" : ""}`}
                  disabled={!selected || busy || passed}
                  onClick={type === "suspect_lineup" ? submitLineup : submitMcq}
                >
                  {busy ? "Đang gửi..." : `Gửi ${task.speaker || "câu trả lời"}`}
                </button>
              </div>
              {hintText && <div className="dtask-hintReveal"><b>Manh mối:</b> {hintText}</div>}
              {resultMsg && <div className={`dtask-resultBanner ${resultMsg.tone}`} role="status">{resultMsg.text}</div>}
              <div className="dtask-noirPenalty">{penaltyNote}{penaltyBank}</div>
            </div>
          </>
        )}

        {toast && <div className={`dtask-toast ${toast.tone}`} role="status">{toast.text}</div>}
      </div>
    );
  }

  // ===================== DRAWER: audit_stamps =====================
  if (type === "audit_stamps") {
    const doneCount = options.filter((o) => !!verdicts[o.id]).length;
    const active = options[activeRow];
    return (
      <div className="dtask-drawer" role="region" aria-label="Phiếu rà soát hồ sơ">
        <div className="dtask-drawerTop">
          {task.hasHint ? (
            <button type="button" className="dtask-topHintBtn" onClick={() => { void openHint(); }} disabled={hintBusy || hintUsed}>
              Manh mối {hintUsed ? "1/1" : "0/1"}{!hintUsed && penalty > 0 ? ` −${penalty}` : ""}
            </button>
          ) : null}
        </div>
        {hintText && <div className="dtask-hintReveal drawer"><b>Manh mối:</b> {hintText}</div>}
        <div className="dtask-auditLayout">
          <div className="dtask-paper">
            <div className="dtask-paperHead">
              <div className="left">CƠ QUAN CẢNH SÁT ĐIỀU TRA<br />{caseCode ? `HỒ SƠ ${caseCode}` : (caseTitle || "")}</div>
              <div className="center">
                <h3>PHIẾU RÀ SOÁT HỒ SƠ</h3>
                <p>{task.subtitle || chapterTitle || `Chặng ${stageLabel}`}</p>
              </div>
              <div className="right">Mẫu RS-03<br />Chặng {stageLabel}</div>
            </div>
            <table className="dtask-auditTable">
              <thead>
                <tr>
                  <th style={{ width: 36 }}>TT</th>
                  <th>{task.title}</th>
                  <th style={{ width: 150 }}>Kết luận rà soát</th>
                </tr>
              </thead>
              <tbody>
                {options.map((opt, idx) => {
                  const v = verdicts[opt.id];
                  return (
                    <tr
                      key={opt.id}
                      className={idx === activeRow ? "activeRow" : ""}
                      onClick={() => { if (!passed && !busy) setActiveRow(idx); }}
                    >
                      <td style={{ textAlign: "center" }}>{idx + 1}</td>
                      <td>{opt.label}</td>
                      <td className="dtask-auditResult">
                        {v ? <span className={`dtask-stampMark ${v}`}>{STAMP_LABEL[v]}</span> : (idx === activeRow ? "?" : "")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="dtask-stampControls">
            <div className="dtask-stampTitle">
              {task.title} · Nhận định {Math.min(activeRow + 1, Math.max(1, options.length))}/{options.length}
            </div>
            <div className="dtask-stampsRow">
              {STAMP_VERDICTS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  className="dtask-rubberStamp"
                  aria-label={s.label}
                  title={`${s.label} (phím ${s.keyCap})`}
                  disabled={passed || busy || !active}
                  onClick={() => applyStamp(s.key)}
                >
                  <span className="dtask-stampImgWrap"><img src={s.img} alt={s.label} draggable={false} /></span>
                  <span className="dtask-stampKey">{s.keyCap}</span>
                </button>
              ))}
            </div>
            {resultMsg && <div className={`dtask-resultBanner ${resultMsg.tone}`} role="status">{resultMsg.text}</div>}
            <div className="dtask-stampFooter">
              <div>
                Đã đóng <strong>{doneCount}/{options.length}</strong><br />
                {penaltyNote}{penaltyBank}
              </div>
              <button
                type="button"
                className={`dtask-submitInline ${auditDone ? "ready" : ""}`}
                disabled={!auditDone || busy || passed}
                onClick={submitAudit}
              >
                {busy ? "Đang trình..." : passed ? "ĐÃ TRÌNH" : "KÝ & TRÌNH"}
              </button>
            </div>
            <div className="dtask-paperHint">Dùng phím 1 / 2 / 3 để đóng dấu nhanh nhận định đang chọn.</div>
          </div>
        </div>
        {toast && <div className={`dtask-toast ${toast.tone}`} role="status">{toast.text}</div>}
      </div>
    );
  }

  // ===================== DRAWER: two_testimonies / contradiction_pair =====================
  const isTestimony = type === "two_testimonies";
  const badge = task.badge || "VẬT CHỨNG";
  const personCount = new Set(options.map(personKeyOf)).size;
  const folderText = isTestimony
    ? `LỜI KHAI\n${personCount} NGƯỜI`
    : `ĐỐI CHIẾU\n${options.length} HỒ SƠ`;
  const ready = !!(slots[0] && slots[1]) && !passed;

  return (
    <div className="dtask-drawer" role="region" aria-label="Phiếu câu hỏi điều tra">
      <div className="dtask-drawerTop">
        {task.hasHint ? (
          <button type="button" className="dtask-topHintBtn" onClick={() => { void openHint(); }} disabled={hintBusy || hintUsed}>
            Manh mối {hintUsed ? "1/1" : "0/1"}{!hintUsed && penalty > 0 ? ` −${penalty}` : ""}
          </button>
        ) : null}
      </div>
      {hintText && <div className="dtask-hintReveal drawer"><b>Manh mối:</b> {hintText}</div>}

      <div className="dtask-evidenceInner">
        <div className="dtask-folderBadge" aria-hidden="true">
          <span className="tag">{badge}</span>
          <span className="txt">{folderText.split("\n").map((line, i) => <span key={i}>{line}<br /></span>)}</span>
        </div>

        <div className="dtask-claimBox">
          <span className="claimKicker">CẦN CHỨNG MINH</span>
          <div className="dtask-claimTitle">{task.title}</div>
          {task.subtitle ? <div className="dtask-claimNote">{task.subtitle}</div> : null}
          {isTestimony && <div className="dtask-claimNote">Chọn hai lời khai của hai người khác nhau.</div>}
        </div>

        <div className="dtask-arrowLabel" aria-hidden="true">CHỨNG<br />MINH<br />BẰNG<br />──▸</div>

        <div className="dtask-slotsWrap">
          {([0, 1] as const).map((idx) => {
            const selId = slots[idx];
            const opt = selId ? options.find((o) => o.id === selId) : null;
            const filled = !!opt;
            if (isTestimony) {
              return (
                <div
                  key={idx}
                  className={`dtask-evidenceSlot ${filled ? "filled" : ""}`}
                  onClick={() => {
                    if (passed || busy || !filled) return;
                    const next: [string | null, string | null] = [slots[0], slots[1]];
                    next[idx] = null; setSlots(next);
                  }}
                >
                  <div className="slotTitle">CHỨNG CỨ {idx + 1}</div>
                  {opt ? (
                    <>
                      <div className="dtask-slotWho">{opt.personName || opt.personId || "Nhân chứng"}</div>
                      <div className="dtask-slotText">{opt.label}</div>
                      <div className="dtask-slotSub">Bấm để gỡ bỏ</div>
                    </>
                  ) : (
                    <>
                      <div className="dtask-slotSub">Chọn lời khai của</div>
                      <div className="dtask-slotSub hint">một người khác với ô kia</div>
                    </>
                  )}
                </div>
              );
            }
            const over = dragOver === idx;
            return (
              <div
                key={idx}
                className={`dtask-evidenceSlot dropSlot ${filled ? "filled" : ""} ${over ? "dragOver" : ""}`}
                onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; if (dragOver !== idx) setDragOver(idx); }}
                onDragLeave={() => setDragOver((cur) => (cur === idx ? null : cur))}
                onDrop={(e) => onDropSlot(idx, e)}
                onClick={() => {
                  if (passed || busy || !filled) return;
                  const next: [string | null, string | null] = [slots[0], slots[1]];
                  next[idx] = null; setSlots(next);
                }}
              >
                <div className="slotTitle">CHỨNG CỨ {idx + 1}</div>
                {opt ? (
                  <>
                    <div className="dtask-slotCode">{opt.code || opt.docId || opt.id}</div>
                    <div className="dtask-slotText">{opt.label}</div>
                    <div className="dtask-slotSub">Bấm để gỡ bỏ</div>
                  </>
                ) : (
                  <div className="dtask-slotSub">Kéo chứng cứ từ bảng vào đây<br />hoặc bấm thẳng vào thẻ trên bảng</div>
                )}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          className={`dtask-roundBtn ${ready ? "ready" : ""}`}
          disabled={!ready || busy}
          onClick={isTestimony ? submitTwo : submitContradiction}
        >
          {busy ? "..." : "TRÌNH"}
        </button>
      </div>

      {isTestimony && (
        <div className="dtask-statementPool" aria-label="Danh sách lời khai">
          {options.map((opt) => {
            const usedIdx = slots.indexOf(opt.id);
            return (
              <button
                type="button"
                key={opt.id}
                className={`dtask-statementCard ${usedIdx !== -1 ? "used" : ""}`}
                disabled={passed || busy}
                aria-pressed={usedIdx !== -1}
                onClick={() => onStatementClick(opt.id)}
              >
                <span className="who">
                  {opt.avatar ? <img src={opt.avatar} alt="" draggable={false} /> : <i>{(opt.personName || "?").trim().split(/\s+/).slice(-1)[0]?.[0] || "?"}</i>}
                  <b>{opt.personName || opt.personId || "Nhân chứng"}</b>
                  {opt.role ? <em>· {opt.role}</em> : null}
                  {usedIdx !== -1 ? <span className="pickBadge">Ô {usedIdx + 1}</span> : null}
                </span>
                <span className="txt">{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {resultMsg && <div className={`dtask-resultBanner drawer ${resultMsg.tone}`} role="status">{resultMsg.text}</div>}
      <div className="dtask-drawerFoot">
        <span>{penaltyNote}{penaltyBank}</span>
        <span className="dtask-drawerFootHint">{isTestimony ? "Chọn 2 lời khai của 2 người khác nhau rồi bấm TRÌNH." : "Kéo hoặc bấm 2 thẻ tài liệu trên bảng để đưa vào 2 ô, rồi bấm TRÌNH."}</span>
      </div>
      {toast && <div className={`dtask-toast ${toast.tone}`} role="status">{toast.text}</div>}
    </div>
  );
}
