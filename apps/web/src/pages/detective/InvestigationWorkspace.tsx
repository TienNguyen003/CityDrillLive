import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { detectiveApi, getDetectivePlayerName } from "../../lib/detectiveApi";
import { BoardWindow, DocWindow, HintsWindow, NotebookWindow, SuspectWindow, TimelineWindow } from "./InvestigationWorkspaceWindows";
import type { TrayPutResult } from "./InvestigationWorkspaceWindows";
import { InvestigationBoard } from "./InvestigationBoard";
import { CaseVerdictPanel } from "./CaseVerdict";
import { CaseIntroOverlay, CaseLoadScreen, CaseMenuScreen } from "./InvestigationFlow2Entry";
import { DossierTask } from "./DossierTask";
import CommanderBriefBar from "./CommanderBriefBar";
import { ReceiptPaper, ChatScreenshot, NotePaper, PhotoPaper, resolveDocLayout } from "./DocRealViews";
import "./detectiveDesk.css";

type OpenObj =
  | { kind: "doc"; id: string; evidenceId?: string }
  | { kind: "suspect"; id: string }
  | { kind: "notebook" }
  | { kind: "board" }
  | { kind: "timeline" }
  | { kind: "hints" };

type TrayItem = { docId: string; docTitle: string; text: string };
type TraySel = TrayItem | null;
type Flow2Stage = "loader" | "intro" | "menu" | "desk";

const introSeenKey = (slug: string) => `vlg_detective_intro_seen_${slug}`;
const hasSeenIntro = (slug: string): boolean => {
  try { return localStorage.getItem(introSeenKey(slug)) === "1"; } catch { return false; }
};
const markIntroSeen = (slug: string): void => {
  try { localStorage.setItem(introSeenKey(slug), "1"); } catch { /* ignore */ }
};

/** Tải trước ảnh hồ sơ (bìa, ảnh nền mở đầu/menu, chuyển chương…) để thanh tải phản ánh đúng tiến độ. */
const preloadCaseMedia = async (c: any): Promise<void> => {
  const urls = new Set<string>();
  const add = (u: any) => { if (typeof u === "string" && u.trim()) urls.add(u.trim()); };
  add(c?.cover_image); add(c?.thumb_image); add(c?.intro?.backgroundImage); add(c?.menu?.coverImage);
  for (const ch of c?.chapters ?? []) {
    add(ch?.transition?.backgroundImage);
    for (const b of ch?.fileBundles ?? []) add(b?.coverImage);
  }
  if (!urls.size) return;
  await Promise.all(Array.from(urls).map((url) => new Promise<void>((resolve) => {
    let settled = false;
    const done = () => { if (settled) return; settled = true; resolve(); };
    const img = new Image();
    img.onload = done;
    img.onerror = done;
    img.src = url;
    window.setTimeout(done, 3000);
  })));
};

export const InvestigationWorkspacePage = () => {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const [caseData, setCaseData] = useState<any>(null);
  const [session, setSession] = useState<any>(null);
  const [progress, setProgress] = useState<any>(null);
  const [evidenceMap, setEvidenceMap] = useState<Record<string, any>>({});
  const [docsContent, setDocsContent] = useState<Record<string, string>>({});
  const [docsPages, setDocsPages] = useState<Record<string, string[] | null>>({});
  const [replies, setReplies] = useState<Record<string, Record<string, { response: string; revealNote?: string | null }>>>({});
  const [revealedHints, setRevealedHints] = useState<any[]>([]);
  const [hintBusy, setHintBusy] = useState<string | null>(null);
  const [verdictOpen, setVerdictOpen] = useState(false);
  const [openObj, setOpenObj] = useState<OpenObj | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // ---- Flow v2: màn tải → đoạn mở đầu (lần đầu) → menu vụ án → bàn điều tra ----
  const [stage, setStage] = useState<Flow2Stage>("loader");
  const [flowV2, setFlowV2] = useState(false);
  const [loadPct, setLoadPct] = useState(0);
  const [loadStage, setLoadStage] = useState("Đang nhận hồ sơ…");
  const [loadDone, setLoadDone] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [boardA, setBoardA] = useState("");
  const [boardB, setBoardB] = useState("");
  const [boardMsg, setBoardMsg] = useState<any>(null);
  const [traySlots, setTraySlots] = useState<[TraySel, TraySel]>([null,null]);
  const traySlotsRef = useRef(traySlots);
  traySlotsRef.current = traySlots;
  const updateTraySlots = (next: [TraySel, TraySel]) => {
    traySlotsRef.current = next;
    setTraySlots(next);
  };
  const putSelectionInTray = (sel: TrayItem): TrayPutResult => {
    const cur = traySlotsRef.current;
    const key = sel.docId + '::' + sel.text;
    if (cur.some(s => s && (s.docId + '::' + s.text) === key)) return 'dup';
    const idx = cur[0] ? (cur[1] ? -1 : 1) : 0;
    if (idx === -1) return 'full';
    const next: [TraySel, TraySel] = [cur[0], cur[1]];
    next[idx] = sel;
    traySlotsRef.current = next;
    setTraySlots(next);
    return 'added';
  };
  const putSelectionInTrayRef = useRef(putSelectionInTray);
  putSelectionInTrayRef.current = putSelectionInTray;
  useEffect(() => { (window as any).__vlgPutSelection = (sel:any) => putSelectionInTrayRef.current(sel); return () => { delete (window as any).__vlgPutSelection; }; }, []);
  const [timelineOrder, setTimelineOrder] = useState<string[]>([]);
  const [timelineResult, setTimelineResult] = useState<any>(null);
  const [notes, setNotes] = useState("");
  const saveTimer = useRef<any>(null);

  // ---- Flow v2 (config-driven) ----
  const isFlow2 = !!(caseData?.flowVersion === 2 || caseData?.chapters?.some((ch: any) => !!ch.unlocks));
  // Đồng nhất giao diện: mọi case dùng layout board mới.
  const useBoardUi = true;
  useEffect(() => {
    if (!useBoardUi) return;
    document.body.classList.add('vlg-flow2');
    return () => document.body.classList.remove('vlg-flow2');
  }, [useBoardUi]);
  useEffect(() => {
    if (!isFlow2 && stage !== 'desk') setStage('desk');
  }, [isFlow2, stage]);
  const [gateStatuses, setGateStatuses] = useState<Record<string, any>>({});
  const [gateBusy, setGateBusy] = useState(false);
  const [gateAssessmentAnswers, setGateAssessmentAnswers] = useState<Record<string,'true'|'false'|'unknown'>>({});
  const [briefingCollapsed, setBriefingCollapsed] = useState<Record<string, boolean>>({});
  const [briefingPlayNonce, setBriefingPlayNonce] = useState<Record<string, number>>({});
  const [seenResetKey, setSeenResetKey] = useState(0);
  const [gateOverlayOpen, setGateOverlayOpen] = useState(false);
  const [gateChapterId, setGateChapterId] = useState<string | null>(null);
  const [gateMode, setGateMode] = useState<'question' | 'assessment'>('question');
  const [gateSelectedOption, setGateSelectedOption] = useState<string | null>(null);
  const [gateResult, setGateResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [gateSignature, setGateSignature] = useState<string>(() => getDetectivePlayerName() || 'Điều tra viên');
  const [score, setScore] = useState(0);
  const [scoreBreakdown, setScoreBreakdown] = useState<any>(null);
  const [gatesSynced, setGatesSynced] = useState(false);
  const [transitionChapter, setTransitionChapter] = useState<any | null>(null);
  const [transitionExplainOpen, setTransitionExplainOpen] = useState(false);
  const [topMenuOpen, setTopMenuOpen] = useState(false);
  const [taskOverlayOpen, setTaskOverlayOpen] = useState(false);
  const [taskChapterId, setTaskChapterId] = useState<string | null>(null);
  const [boardPick, setBoardPick] = useState<{ taskId: string; pickableDocIds: string[]; pickedDocIds: string[] } | null>(null);
  const boardPickHandlerRef = useRef<((docId: string) => void) | null>(null);
  const dismissedTaskKeyRef = useRef<string | null>(null);
  const handleBoardPickChange = useCallback((st: {
    taskId: string;
    pickableDocIds: string[];
    pickedDocIds: string[];
    handler: ((docId: string) => void) | null;
  } | null) => {
    boardPickHandlerRef.current = st?.handler ?? null;
    setBoardPick(st ? { taskId: st.taskId, pickableDocIds: st.pickableDocIds, pickedDocIds: st.pickedDocIds } : null);
  }, []);
  useEffect(() => {
    if (!gateOverlayOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setGateOverlayOpen(false); setGateChapterId(null); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gateOverlayOpen]);
  useEffect(() => {
    if (!taskOverlayOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setTaskOverlayOpen(false); setTaskChapterId(null); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [taskOverlayOpen]);
  useEffect(() => {
    if (!transitionChapter) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const chId = transitionChapter?.id;
        setTransitionExplainOpen(false);
        setTransitionChapter(null);
        // Mở lại lệnh giao của chương vừa chuyển tới để người chơi không bỏ lỡ.
        if (chId) {
          setBriefingCollapsed((prev) => ({ ...prev, [chId]: false }));
          setBriefingPlayNonce((prev) => ({ ...prev, [chId]: (prev[chId] ?? 0) + 1 }));
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [transitionChapter]);

  const refreshGateStatuses = async () => {
    try {
      const res = await detectiveApi.gateStatus(slug);
      if (res?.gates) setGateStatuses(res.gates);
      if (typeof res?.score === 'number') setScore(res.score);
      if (res?.scoreBreakdown) setScoreBreakdown(res.scoreBreakdown);
      setGatesSynced(true);
    } catch { /* ignore */ }
  };
  useEffect(() => {
    if (!slug) return;
    void refreshGateStatuses();
  }, [
    slug,
    (progress?.opened_documents ?? []).length,
    (progress?.board_links ?? []).length,
    (progress?.collected_evidence ?? []).length,
    (progress?.timeline_order ?? []).join('|'),
    (session?.hints_used ?? []).length,
  ]);

  const chaptersSorted = useMemo(() => [...(caseData?.chapters ?? [])].sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0)), [caseData?.chapters]);

  const isChapterGatePassed = (ch: any) => {
    if (!ch?.gate) return true;
    const st = gateStatuses[ch.id];
    const readIds: string[] = ch.gate.readDocIds ?? ch.unlocks?.docIds ?? [];
    const readOk = readIds.every((id: string) => (progress?.opened_documents ?? []).includes(id));
    const qOk = ch.gate.question ? !!st?.questionCorrect : true;
    const assessmentOk = ch.gate.assessment ? !!st?.assessmentCorrect : true;
    const linkOk = (ch.gate.requiredLinkRuleIds?.length ?? 0) > 0 ? !!st?.link : true;
    const taskOk = ch.gate.task ? !!st?.taskPassed : true;
    return readOk && qOk && assessmentOk && linkOk && taskOk;
  };

  const unlockedChapterIds = useMemo(() => {
    if (!isFlow2) return new Set<string>(chaptersSorted.map((ch: any) => ch.id));
    const out = new Set<string>();
    for (const ch of chaptersSorted) {
      out.add(ch.id);
      if (!isChapterGatePassed(ch)) break; // next chapters locked
    }
    return out;
  }, [isFlow2, chaptersSorted, gateStatuses, (progress?.opened_documents ?? []).join('|'), (progress?.board_links ?? []).length]);

  const activeChapterObj = useMemo(() => {
    if (!isFlow2) return null;
    for (const ch of chaptersSorted) { if (!isChapterGatePassed(ch)) return ch; }
    return chaptersSorted[chaptersSorted.length - 1] ?? null;
  }, [isFlow2, chaptersSorted, gateStatuses, (progress?.opened_documents ?? []).join('|'), (progress?.board_links ?? []).length]);

  // Part 8: hiện màn chuyển chương khi sang chương mới (hoãn tới khi đóng biên bản gate).
  const prevActiveChapterRef = useRef<string | null>(null);
  const pendingTransitionRef = useRef<any | null>(null);
  const gateOverlayRef = useRef(false);
  gateOverlayRef.current = gateOverlayOpen || taskOverlayOpen;
  useEffect(() => {
    if (!isFlow2 || !gatesSynced) return;
    const curId = activeChapterObj?.id ?? null;
    if (prevActiveChapterRef.current === null) { prevActiveChapterRef.current = curId; return; }
    if (curId === prevActiveChapterRef.current) return;
    const prevIdx = chaptersSorted.findIndex((ch: any) => ch.id === prevActiveChapterRef.current);
    const curIdx = chaptersSorted.findIndex((ch: any) => ch.id === curId);
    prevActiveChapterRef.current = curId;
    if (curIdx > prevIdx && activeChapterObj) {
      if (gateOverlayRef.current) pendingTransitionRef.current = activeChapterObj;
      else setTransitionChapter(activeChapterObj);
    }
  }, [isFlow2, gatesSynced, activeChapterObj?.id, chaptersSorted]);
  useEffect(() => {
    if (gateOverlayOpen || taskOverlayOpen) return;
    if (pendingTransitionRef.current) {
      const ch = pendingTransitionRef.current;
      pendingTransitionRef.current = null;
      setTransitionChapter(ch);
    }
  }, [gateOverlayOpen, taskOverlayOpen]);

  // Auto-mở câu hỏi toàn màn hình (suspect_lineup / mcq) khi chặng đã đọc đủ hồ sơ và chưa hoàn thành.
  const activeGateTask = activeChapterObj?.gate?.task ?? null;
  const activeGateTaskIsOverlay = activeGateTask?.type === 'suspect_lineup' || activeGateTask?.type === 'mcq';
  useEffect(() => {
    if (!isFlow2 || !activeChapterObj || !activeGateTaskIsOverlay) return;
    const readIds: string[] = activeChapterObj.gate?.readDocIds ?? activeChapterObj.unlocks?.docIds ?? [];
    const opened = new Set(progress?.opened_documents ?? []);
    if (!readIds.every((id: string) => opened.has(id))) return;
    const st = gateStatuses[activeChapterObj.id];
    if (st?.taskPassed) return;
    if (activeChapterObj.gate?.question && !st?.questionCorrect) return;
    if (activeChapterObj.gate?.assessment && !st?.assessmentCorrect) return;
    if (dismissedTaskKeyRef.current === `${activeChapterObj.id}:${activeGateTask.id}`) return;
    setTaskChapterId(activeChapterObj.id);
    setTaskOverlayOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFlow2, activeChapterObj?.id, (progress?.opened_documents ?? []).length, gateStatuses, activeGateTaskIsOverlay]);

  const hintsUsed: string[] = Array.isArray(session?.hints_used) ? session.hints_used : [];

  // Menu vụ án: đã có tiến độ thật hay chưa (chưa có thì nút đầu là "Bắt đầu").
  const hasProgress = useMemo(() => {
    if (!progress) return false;
    if ((progress.opened_documents ?? []).length > 0) return true;
    if ((progress.collected_evidence ?? []).length > 0) return true;
    if ((progress.board_links ?? []).length > 0) return true;
    if ((progress.board_notes ?? []).length > 0) return true;
    if (Object.values(progress.asked_questions ?? {}).some((v: any) => Array.isArray(v) && v.length > 0)) return true;
    if (hintsUsed.length > 0) return true;
    if (typeof progress.notes === "string" && progress.notes.trim().length > 0) return true;
    if (progress.phase && progress.phase !== "briefing") return true;
    if (session?.status === "completed") return true;
    return false;
  }, [progress, session?.status, hintsUsed.length]);

  const visible = useMemo(() => {
    if (!isFlow2) return { docs: new Set((caseData?.documents ?? []).map((d: any) => d.id)), suspects: new Set((caseData?.suspects ?? []).map((s: any) => s.id)), board: true, timeline: true, report: true, notebook: true, hints: true };
    const docs = new Set<string>();
    const suspects = new Set<string>();
    let board=false,timeline=false,report=false,notebook=false,hints=false;
    for (const ch of chaptersSorted) {
      if (!unlockedChapterIds.has(ch.id)) continue;
      for (const id of ch.unlocks?.docIds ?? []) docs.add(id);
      for (const id of ch.unlocks?.suspectIds ?? []) suspects.add(id);
      if (ch.unlocks?.board) board = true;
      if (ch.unlocks?.timeline) timeline = true;
      if (ch.unlocks?.report) report = true;
      if (ch.unlocks?.notebook) notebook = true;
      if (ch.unlocks?.hints) hints = true;
    }
    return { docs, suspects, board, timeline, report, notebook, hints };
  }, [isFlow2, caseData, chaptersSorted, unlockedChapterIds]);

  const accessibleDocs = useMemo(
    () => (caseData?.documents ?? []).filter((d: any) => visible.docs.has(d.id)),
    [caseData?.documents, visible.docs],
  );
  const seenDocsCount = accessibleDocs.filter((d: any) => (progress?.opened_documents ?? []).includes(d.id)).length;
  const hintPenalty = useMemo(() => {
    if (scoreBreakdown && typeof scoreBreakdown.hintPenalty === 'number') return scoreBreakdown.hintPenalty;
    return hintsUsed.reduce((sum: number, hid: string) => {
      const h = (caseData?.hintCatalog ?? []).find((x: any) => x.id === hid);
      return sum + (h?.cost ?? caseData?.scoring?.hintPenaltyPerUse ?? 20);
    }, 0);
  }, [scoreBreakdown, hintsUsed, caseData]);

  const applySessionPayload = (sRes: any, c: any) => {
    setSession(sRes.session);
    setProgress(sRes.progress);
    setNotes(sRes.progress?.notes ?? "");
    const docs: any[] = Array.isArray(sRes.documents) ? sRes.documents : [];
    const contentMap: Record<string, string> = {};
    const pagesMap: Record<string, string[] | null> = {};
    for (const d of docs) { contentMap[d.id] = d.content; if (Array.isArray(d.pages)) pagesMap[d.id] = d.pages; }
    setDocsContent(contentMap);
    setDocsPages(pagesMap);
    setReplies(sRes.replies ?? {});
    setRevealedHints(Array.isArray(sRes.hints) ? sRes.hints : []);
    const ids: string[] = (c?.timeline ?? []).map((t: any) => t.id);
    const saved: string[] = (sRes.progress?.timeline_order ?? []).filter((id: string) => ids.includes(id));
    setTimelineOrder(Array.from(new Set<string>([...saved, ...ids])));
  };

  const resetDesk = async (opts?: { skipConfirm?: boolean }): Promise<boolean> => {
    if (!opts?.skipConfirm) {
      if (!window.confirm('Chơi lại từ đầu? Toàn bộ tiến độ vụ này sẽ bị xóa và bạn sẽ bắt đầu lại từ chương 1.')) return false;
    }
    try {
      const sRes = await detectiveApi.reset(slug);
      try { localStorage.removeItem(`detective_desk_${slug}`); } catch {}
      applySessionPayload(sRes, caseData);
      setOpenObj(null);
      setBoardA(''); setBoardB(''); setBoardMsg(null);
      setTimelineResult(null);
      setGateStatuses({});
      setGatesSynced(false);
      setScore(0);
      setScoreBreakdown(null);
      setGateOverlayOpen(false);
      setGateChapterId(null);
      setGateResult(null);
      setGateSelectedOption(null);
      setGateAssessmentAnswers({});
      setGateMode('question');
      setTaskOverlayOpen(false);
      setTaskChapterId(null);
      dismissedTaskKeyRef.current = null;
      setBoardPick(null);
      boardPickHandlerRef.current = null;
      setTransitionChapter(null);
      setBriefingCollapsed({});
      pendingTransitionRef.current = null;
      prevActiveChapterRef.current = null;
      updateTraySlots([null, null]);
      setSeenResetKey((k) => k + 1);
      setVerdictOpen(false);
      setError(null);
      await refreshGateStatuses();
      flash('Đã bắt đầu lại vụ án. Tiến độ cũ đã được xóa.');
      return true;
    } catch (e: any) {
      setError(e?.message ?? 'Không thể bắt đầu lại vụ án.');
      return false;
    }
  };

  const load = async () => {
    setLoading(true);
    setError(null);
    setCaseData(null);
    setFlowV2(false);
    setStage('loader');
    setLoadPct(0);
    setLoadStage('Đang nhận hồ sơ…');
    setLoadDone(false);
    let v2 = false;
    try {
      const cRes = await detectiveApi.getCase(slug);
      const c = cRes.case;
      setCaseData(c);
      v2 = !!(c?.flowVersion === 2 || c?.chapters?.some((ch: any) => !!ch.unlocks));
      setFlowV2(v2);

      if (!v2) {
        // Luồng cũ (flow 1): giữ nguyên hành vi tải như trước.
        const [sRes, evRes] = await Promise.all([detectiveApi.start(slug), detectiveApi.evidence(slug).catch(() => ({ evidence: [] }))]);
        applySessionPayload(sRes, c);
        const map: Record<string, any> = {};
        for (const e of (evRes as any).evidence ?? []) map[e.id] = e;
        setEvidenceMap(map);
        setLoading(false);
        return;
      }

      // Flow v2: từng bước tải thật, thanh tiến độ cập nhật theo kết quả từng bước.
      setLoadPct(0.18);
      setLoadStage('Đã nhận hồ sơ vụ án');
      await new Promise((r) => window.setTimeout(r, 160));

      setLoadPct(0.3);
      setLoadStage('Đang mở phiên điều tra…');
      const sRes = await detectiveApi.start(slug);
      applySessionPayload(sRes, c);
      setLoadPct(0.48);
      setLoadStage('Đang tải danh mục chứng cứ…');

      const evRes = await detectiveApi.evidence(slug).catch(() => ({ evidence: [] as any[] }));
      const map: Record<string, any> = {};
      for (const e of (evRes as any).evidence ?? []) map[e.id] = e;
      setEvidenceMap(map);
      setLoadPct(0.65);
      setLoadStage('Đang kiểm tra tiến độ điều tra…');

      await refreshGateStatuses();
      setLoadPct(0.82);
      setLoadStage('Đang chuẩn bị hình ảnh hồ sơ…');

      await preloadCaseMedia(c);
      setLoadPct(1);
      setLoadStage('Hồ sơ đã sẵn sàng');
      setLoadDone(true);
      // Giữ màn tải và nút "Mở hồ sơ" tới khi người chơi bấm.
    } catch (e: any) {
      setError(e?.message ?? "Không thể tải vụ án");
      if (!v2) setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [slug]);

  const handleOpenDossier = () => {
    const c = caseData;
    if (!c) return;
    const introHasLines = Array.isArray(c.intro?.lines) && c.intro.lines.length > 0;
    setLoading(false);
    // Đoạn mở đầu chỉ tự chạy lần đầu; các lần sau vào thẳng menu (xem lại được từ menu).
    if (introHasLines && !hasSeenIntro(slug)) setStage('intro');
    else setStage('menu');
  };

  const finishIntro = () => {
    markIntroSeen(slug);
    setStage('menu');
  };

  const goMenu = () => {
    setOpenObj(null);
    setVerdictOpen(false);
    setGateOverlayOpen(false);
    setGateChapterId(null);
    setGateResult(null);
    setGateSelectedOption(null);
    setGateAssessmentAnswers({});
    setTransitionChapter(null);
    setStage('menu');
  };

  const enterDesk = () => {
    setOpenObj(null);
    setVerdictOpen(false);
    setGateOverlayOpen(false);
    setGateChapterId(null);
    setGateResult(null);
    setGateSelectedOption(null);
    setGateAssessmentAnswers({});
    setTransitionChapter(null);
    setStage('desk');
  };

  const collectedIds: string[] = progress?.collected_evidence ?? [];
  const openedDocs: string[] = progress?.opened_documents ?? [];
  const askedQuestions: Record<string, string[]> = progress?.asked_questions ?? {};
  const boardLinks: any[] = progress?.board_links ?? [];

  const collectedEvidence = useMemo(() => collectedIds.map(id => evidenceMap[id]).filter(Boolean), [collectedIds, evidenceMap]);

  const mergeEvidence = (items: any[]) => {
    if (!items?.length) return;
    setEvidenceMap(prev => { const next = { ...prev }; for (const e of items) next[e.id] = e; return next; });
  };

  const flash = (msg: string) => { setNotice(msg); window.setTimeout(() => setNotice(null), 2400); };

  const ensureOpen = async (docId: string) => {
    const alreadyOpened = (progress?.opened_documents ?? []).includes(docId);
    if (alreadyOpened && docsContent[docId] !== undefined) return;
    try {
      const res = await detectiveApi.openDocument(slug, docId);
      mergeEvidence(res.revealedEvidence ?? []);
      if (res.document) {
        setDocsContent(prev => ({ ...prev, [res.document.id]: res.document.content }));
        setDocsPages(prev => ({ ...prev, [res.document.id]: Array.isArray(res.document.pages) ? res.document.pages : null }));
      }
      setProgress((p: any) => ({ ...p, opened_documents: res.opened_documents, collected_evidence: res.collected_evidence, phase: "investigation" }));
      if ((res.revealedEvidence ?? []).length > 0) flash(`Thu thập +${res.revealedEvidence.length} chứng cứ`);
    } catch (e: any) { setError(e.message); }
  };

  const ask = async (suspectId: string, optionId: string) => {
    try {
      const res = await detectiveApi.ask(slug, suspectId, optionId);
      mergeEvidence(res.revealedEvidence ?? []);
      if (res.reply) setReplies(prev => ({ ...prev, [suspectId]: { ...(prev[suspectId] ?? {}), [optionId]: res.reply } }));
      setProgress((p: any) => ({ ...p, asked_questions: res.asked_questions, collected_evidence: res.collected_evidence, phase: "investigation" }));
      if ((res.revealedEvidence ?? []).length > 0) flash(`Phát hiện thêm chứng cứ mới`);
    } catch (e: any) { setError(e.message); }
  };

  const unlockHint = async (hintId: string) => {
    if (hintBusy || revealedHints.some(h => h.id === hintId)) return;
    setHintBusy(hintId);
    try {
      const res = await detectiveApi.hint(slug, hintId);
      setRevealedHints(Array.isArray(res.hints) ? res.hints : []);
      setSession((s: any) => (s ? { ...s, hints_used: res.hints_used ?? s.hints_used } : s));
      flash(`Đã mở gợi ý (trừ ${res.hint?.cost ?? 0} điểm khi chấm)`);
    } catch (e: any) { setError(e.message); }
    finally { setHintBusy(null); }
  };

  const saveNotes = async (value: string) => {
    setSaving(true);
    try {
      const res = await detectiveApi.progress(slug, { notes: value, phase: progress?.phase ?? "investigation" });
      setProgress(res.progress); setSession(res.session);
    } catch (e: any) { setError(e.message); }
    finally { setSaving(false); }
  };
  const onNotesChange = (v: string) => {
    setNotes(v);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { void saveNotes(v); }, 800);
  };

  const makeBoardLink = async () => {
    if (!boardA || !boardB || boardA === boardB) return;
    try {
      const res = await detectiveApi.boardLink(slug, boardA, boardB);
      setProgress((p: any) => ({ ...p, board_links: res.links, phase: "deduction" }));
      setBoardMsg(res);
      if (res.ok) {
        flash("Liên kết hợp lệ! Bạn đã phát hiện một mối nối.");
        setBoardA(""); setBoardB("");
      }
    } catch (e: any) { setError(e.message); }
  };

  const checkTimeline = async () => {
    try {
      const res = await detectiveApi.timeline(slug, timelineOrder);
      setTimelineResult(res);
      setProgress((p: any) => ({ ...p, timeline_order: res.timeline_order, phase: "deduction" }));
      if (res.solved) flash("Dòng thời gian đã chính xác!");
    } catch (e: any) { setError(e.message); }
  };

  const moveTimeline = (index: number, dir: -1 | 1) => {
    setTimelineOrder(prev => {
      const next = [...prev];
      const j = index + dir;
      if (j < 0 || j >= next.length) return prev;
      const tmp = next[index]!;
      next[index] = next[j]!;
      next[j] = tmp;
      return next;
    });
    setTimelineResult(null);
  };

  const missionText = isFlow2 && activeChapterObj ? activeChapterObj.objective : '';

  if (loading && flowV2) {
    return (
      <CaseLoadScreen
        c={caseData}
        pct={loadPct}
        stageLabel={loadStage}
        done={loadDone}
        error={error}
        onRetry={() => { void load(); }}
        onOpen={handleOpenDossier}
      />
    );
  }
  if (loading) return <div className="detective-theme"><div className="mx-auto max-w-7xl px-5 py-16"><div className="dc-panel h-96 animate-pulse" /></div></div>;
  if (error && !caseData) return <div className="detective-theme"><div className="mx-auto max-w-5xl px-5 py-16"><div className="dc-panel p-8 text-[#8793A2]">{error} <button className="text-[#C6A36A] underline ml-2" onClick={() => void load()}>Thử lại</button></div></div></div>;
  if (!caseData) return null;

  const c = caseData;

  const currentChapterIndex = isFlow2 ? Math.max(0, chaptersSorted.findIndex((ch:any)=>ch.id===activeChapterObj?.id)) : 0;
  const totalChapters = isFlow2 ? chaptersSorted.length : (c.chapters?.length ?? 0);

  const handleQuestionAnswer = async (chapterId: string, questionId: string, optionId: string) => {
    setGateBusy(true);
    try {
      const res = await detectiveApi.checkQuestion(slug, chapterId, questionId, optionId);
      await refreshGateStatuses();
      if (res?.correct) flash('Chính xác. Có hồ sơ mới.');
      else flash('Chưa khớp. Xem lại dữ kiện trong tài liệu.');
    } catch (e:any) { setError(e.message); }
    finally { setGateBusy(false); }
  };

  if (useBoardUi) {
    const introHasLines = Array.isArray(c.intro?.lines) && c.intro.lines.length > 0;
    if (isFlow2 && stage === 'intro' && introHasLines) {
      return <CaseIntroOverlay c={c} slug={slug} intro={c.intro} onDone={finishIntro} />;
    }
    if (isFlow2 && (stage === 'menu' || (stage === 'intro' && !introHasLines))) {
      return (
        <CaseMenuScreen
          c={c}
          slug={slug}
          menu={c.menu}
          hasProgress={hasProgress}
          introExists={introHasLines}
          seenDocsCount={seenDocsCount}
          accessibleDocsCount={accessibleDocs.length}
          score={score}
          onStart={enterDesk}
          onReplayIntro={() => setStage('intro')}
          onRestart={async () => {
            const ok = await resetDesk({ skipConfirm: true });
            if (ok) enterDesk();
            return ok;
          }}
          onExit={() => navigate('/detective/cases')}
        />
      );
    }

    const gateQ = activeChapterObj?.gate?.question ?? null;
    const gateReadIds: string[] = activeChapterObj?.gate?.readDocIds ?? activeChapterObj?.unlocks?.docIds ?? [];
    const gateReadDone = gateReadIds.length === 0 ? true : gateReadIds.every((id:string) => (progress?.opened_documents ?? []).includes(id));
    const gateSt = activeChapterObj ? gateStatuses[activeChapterObj.id] : null;
    const gateAnsweredCorrect = !!gateSt?.questionCorrect;
    const gateQuestionPending = !!(gateQ && gateReadDone && !gateAnsweredCorrect);
    const gateA = (activeChapterObj as any)?.gate?.assessment ?? null;
    const gateAssessmentAnsweredCorrect = !!(gateSt as any)?.assessmentCorrect;
    const gateAssessmentPending = !!(gateA && gateReadDone && !gateAssessmentAnsweredCorrect && (!gateQ || gateAnsweredCorrect));
    const gateTask = (activeChapterObj as any)?.gate?.task ?? null;
    const gateTaskType: string | null = gateTask?.type ?? null;
    const gateTaskIsOverlay = gateTaskType === 'suspect_lineup' || gateTaskType === 'mcq';
    const gateTaskPending = !!(gateTask && gateReadDone && !(gateSt as any)?.taskPassed && (!gateQ || gateAnsweredCorrect) && (!gateA || gateAssessmentAnsweredCorrect));
    const gateTaskDrawerActive = gateTaskPending && !gateTaskIsOverlay;
    const taskChapterObj = taskChapterId ? (chaptersSorted.find((ch:any) => ch.id === taskChapterId) ?? null) : null;
    const overlayTask = taskChapterObj?.gate?.task ?? null;
    const overlayTaskChapterIndex = taskChapterObj ? Math.max(0, chaptersSorted.findIndex((ch:any) => ch.id === taskChapterObj.id)) : 0;
    const overlayTaskState = taskChapterObj ? gateStatuses[taskChapterObj.id] : null;
    const closeTaskOverlay = () => {
      if (taskChapterObj && overlayTask) dismissedTaskKeyRef.current = `${taskChapterObj.id}:${overlayTask.id}`;
      setTaskOverlayOpen(false);
      setTaskChapterId(null);
    };
    const allChaptersPassed = chaptersSorted.length > 0 && chaptersSorted.every((ch:any) => isChapterGatePassed(ch));

    // Overlay giữ đúng chương đã mở: khi nộp đúng gate, activeChapterObj có thể đã chuyển sang chương kế tiếp.
    const gateChapterObj = gateChapterId ? (chaptersSorted.find((ch:any) => ch.id === gateChapterId) ?? null) : null;
    const overlayGateQ = gateChapterObj?.gate?.question ?? null;
    const overlayGateA = (gateChapterObj as any)?.gate?.assessment ?? null;
    const closeGateOverlay = () => { setGateOverlayOpen(false); setGateChapterId(null); };

    const linkGateActive = !!(activeChapterObj?.gate?.requiredLinkRuleIds?.length > 0 && (() => {
      const ch = activeChapterObj; const gate = ch.gate; const readIds: string[] = gate.readDocIds ?? ch.unlocks?.docIds ?? [];
      const readDone = readIds.every((id:string) => (progress?.opened_documents ?? []).includes(id));
      const st = gateStatuses[ch.id]; const linkDone = !!st?.link; const qOk = gate.question ? !!st?.questionCorrect : true;
      return readDone && qOk && !linkDone;
    })());
    const trayPrompt = activeChapterObj?.objective || missionText;

    const onReportClick = () => {
      if (gateQuestionPending || gateAssessmentPending) {
        setGateChapterId(activeChapterObj?.id ?? null);
        setGateMode(gateQuestionPending ? 'question' : 'assessment');
        setGateSelectedOption(null);
        setGateAssessmentAnswers({});
        setGateSignature(getDetectivePlayerName() || 'Điều tra viên');
        setGateResult(null);
        setGateOverlayOpen(true);
        return;
      }
      if (gateTaskPending) {
        if (gateTaskIsOverlay && activeChapterObj) {
          dismissedTaskKeyRef.current = null;
          setTaskChapterId(activeChapterObj.id);
          setTaskOverlayOpen(true);
        } else {
          flash(gateTaskType === 'audit_stamps'
            ? 'Hãy hoàn tất phiếu rà soát ở thanh dưới trước khi lập báo cáo.'
            : 'Hãy hoàn tất phiếu câu hỏi ở thanh dưới trước khi lập báo cáo.');
        }
        return;
      }
      setVerdictOpen(true);
    };

    const unsealBundle = async (chapterId: string, bundleId: string) => {
      try {
        const res = await detectiveApi.unsealBundle(slug, chapterId, bundleId);
        if (res?.unsealedBundles) {
          setProgress((prev: any) => ({ ...(prev || {}), verdict_draft: { ...((prev?.verdict_draft) || {}), unsealedBundles: res.unsealedBundles } }));
        } else {
          const sRes = await detectiveApi.session(slug); setSession(sRes.session); setProgress(sRes.progress);
        }
      } catch (e:any) { flash(e.message || 'Không thể mở tập hồ sơ.'); }
    };

    const submitGateAssessment = async () => {
      if (!gateChapterObj || !overlayGateA) return;
      const answers = (overlayGateA.items || []).map((it:any) => ({ itemId: it.id, value: gateAssessmentAnswers[it.id] })).filter((a:any) => a.value);
      if (answers.length !== (overlayGateA.items || []).length) { flash('Hãy đóng dấu tất cả nhận định.'); return; }
      if (!gateSignature.trim()) { flash('Hãy ký tên trước khi nộp biên bản.'); return; }
      setGateBusy(true);
      try {
        const res = await detectiveApi.checkAssessment(slug, gateChapterObj.id, overlayGateA.id, answers);
        if (res?.correct) {
          setGateResult({ ok: true, message: 'ĐÃ KHỚP HỒ SƠ' });
          await refreshGateStatuses();
        } else {
          // Không chỉ ra nhận định nào sai — chỉ báo chung.
          setGateResult({ ok: false, message: 'Biên bản chưa khớp với hồ sơ. Rà soát lại toàn bộ nhận định rồi ký nộp lại.' });
        }
      } catch (e:any) { setError(e.message); }
      finally { setGateBusy(false); }
    };

    const submitGateAnswer = async () => {
      if (!gateChapterObj || !overlayGateQ || !gateSelectedOption) return;
      setGateBusy(true);
      try {
        const res = await detectiveApi.checkQuestion(slug, gateChapterObj.id, overlayGateQ.id, gateSelectedOption);
        if (res?.correct) {
          setGateResult({ ok: true, message: 'TRÙNG KHỚP' });
          await refreshGateStatuses();
        } else {
          setGateResult({ ok: false, message: 'Chưa khớp. Xem lại dữ kiện trong hồ sơ.' });
        }
      } catch (e:any) {
        setError(e.message);
      } finally {
        setGateBusy(false);
      }
    };

    const inStoryDate = c.briefing?.timeLabel || c.time_label || '';
    // Lệnh giao chỉ huy (thanh dưới mission-bar, overlay trên bảng): thu gọn/mở lại + replay typewriter.
    const activeBriefing = isFlow2 ? (activeChapterObj?.briefingLine ?? null) : null;
    const commanderName = String(activeBriefing?.speaker || "Trung tá Khải");
    const activeBriefingCollapsed = !!(briefingCollapsed[activeChapterObj?.id ?? ""] ?? false);
    const briefingPlayKey = `${activeChapterObj?.id ?? "none"}:${briefingPlayNonce[activeChapterObj?.id ?? ""] ?? 0}`;
    const openBriefing = () => {
      if (!activeChapterObj) return;
      setBriefingCollapsed((prev) => ({ ...prev, [activeChapterObj.id]: false }));
      setBriefingPlayNonce((prev) => ({ ...prev, [activeChapterObj.id]: (prev[activeChapterObj.id] ?? 0) + 1 }));
    };
    const closeBriefing = () => { if (activeChapterObj) setBriefingCollapsed((prev) => ({ ...prev, [activeChapterObj.id]: true })); };
    // Ghi chú tự do trên bảng (kết nối đinh): lưu cùng tiến độ, không trừ điểm.
    const boardNotes: any[] = Array.isArray(progress?.board_notes) ? progress.board_notes : [];
    const missionLine = missionText || c.briefing?.mission || 'Khám phá hiện trường và thu thập dữ kiện.';

    return (
      <div className="flow2Root">
        <div className="flow2Top">
          <div className="flow2TopTier">
            <div className="flow2TopRow">
              <div className="left">
                <span className="caseCode">{c.code || 'VỤ ÁN'}</span>
                <span className="caseTitle">{c.title}</span>
                {inStoryDate ? <span className="topDate"><i>Thời điểm</i> {inStoryDate}</span> : null}
              </div>
              <div className="topStats">
                <span className="topStat score" title="Điểm hiện tại do máy chủ tính (chưa gồm phần kết luận cuối)">
                  <small>Điểm</small><b>{score}</b><em>/{c.scoring?.total ?? 1000}</em>
                </span>
                <span className="topStat docs" title="Số hồ sơ đã mở trong số hồ sơ đã được chuyển đến">
                  <small>Hồ sơ đã xem</small><b>{seenDocsCount}/{accessibleDocs.length}</b>
                </span>
                <span className="topStat hints" title="Mỗi gợi ý đã mở bị trừ vào điểm chung cuộc">
                  <small>Gợi ý đã dùng</small><b>{hintsUsed.length}</b>{hintPenalty > 0 ? <em className="pen">−{hintPenalty}</em> : null}
                </span>
              </div>
              <div className="right">
                <button className="btn" onClick={() => setTopMenuOpen((v) => !v)}>{topMenuOpen ? 'Đóng' : 'Menu'}</button>
              </div>
            </div>
            <div className="flow2Mission"><b>Nhiệm vụ:</b> {missionLine}{activeBriefingCollapsed ? (<span className="flow2MissionBriefWrap"><button type="button" className="flow2MissionBriefBtn" onClick={openBriefing}>■ LỜI {commanderName.toUpperCase()} ▾</button></span>) : null}</div>
          </div>
          <div className="flow2Chapters">
            {chaptersSorted.map((ch:any, idx:number) => {
              const passed = isChapterGatePassed(ch);
              const active = ch.id === activeChapterObj?.id;
              const locked = !unlockedChapterIds.has(ch.id);
              const hasGateReq = !!ch?.gate && ((ch.gate.readDocIds?.length ?? 0) > 0 || !!ch.gate.question || !!ch.gate.assessment || !!ch.gate.task || (ch.gate.requiredLinkRuleIds?.length ?? 0) > 0);
              const done = hasGateReq && passed && (!active || allChaptersPassed);
              return (
                <span key={ch.id} className={`flow2Chap ${active ? 'on' : ''} ${done ? 'done' : ''} ${locked ? 'locked' : ''}`}>
                  <i>{idx + 1}</i>
                  <span className="chapTitle">{ch.title}</span>
                  {done ? <b className="chapDone">Xong</b> : null}
                </span>
              );
            })}
            <span className="flow2ChapCount">Chương {currentChapterIndex + 1}/{totalChapters}</span>
          </div>
          {topMenuOpen ? (
            <div className="flow2TopMenu">
              <button type="button" onClick={() => { setTopMenuOpen(false); goMenu(); }}>Menu vụ án</button>
              <button type="button" onClick={() => { setTopMenuOpen(false); void resetDesk(); }}>Chơi lại từ đầu</button>
              <button type="button" onClick={() => { setTopMenuOpen(false); setNotes(notes); void saveNotes(notes); flash('Đã lưu tiến độ'); }}>Lưu</button>
              <Link type="button" to={`/detective/case/${slug}`}>Thoát</Link>
            </div>
          ) : null}
        </div>

        <div className="flow2Main" style={{ position: "relative" }}>
          {!activeBriefingCollapsed && activeChapterObj && !transitionChapter && (
            <CommanderBriefBar
              chapter={activeChapterObj}
              caseData={c}
              docs={(c.documents ?? []).filter((d: any) => {
                if (!visible.docs.has(d.id)) return false;
                const bundles = Array.isArray((activeChapterObj as any)?.fileBundles) ? (activeChapterObj as any).fileBundles : [];
                const inBundle = bundles.find((b: any) => (b.docIds || []).includes(d.id));
                if (!inBundle) return true;
                const unsealed = ((progress?.verdict_draft?.unsealedBundles || {})[activeChapterObj?.id] || []);
                return unsealed.includes(inBundle.id);
              })}
              fileBundles={Array.isArray((activeChapterObj as any)?.fileBundles) ? (activeChapterObj as any).fileBundles : []}
              unsealedBundleIds={((progress?.verdict_draft?.unsealedBundles || {})[activeChapterObj?.id] || [])}
              collapsed={activeBriefingCollapsed}
              onToggle={closeBriefing}
              playKey={briefingPlayKey}
            />
          )}
          <InvestigationBoard
            c={c}
            slug={slug}
            chapters={chaptersSorted}
            activeChapterId={activeChapterObj?.id ?? null}
            missionText={missionText || c.briefing?.mission || 'Khám phá hiện trường và thu thập dữ kiện.'}
            docs={(c.documents ?? []).filter((d:any) => {
              if (!visible.docs.has(d.id)) return false;
              const bundles = Array.isArray((activeChapterObj as any)?.fileBundles) ? (activeChapterObj as any).fileBundles : [];
              const inBundle = bundles.find((b:any) => (b.docIds||[]).includes(d.id));
              if (!inBundle) return true;
              const unsealed = ((progress?.verdict_draft?.unsealedBundles || {})[activeChapterObj?.id] || []);
              return unsealed.includes(inBundle.id);
            })}
            suspects={(c.suspects ?? []).filter((s:any) => visible.suspects.has(s.id))}
            collectedEvidence={collectedEvidence}
            openedDocs={openedDocs}
            boardLinks={boardLinks}
            boardNotes={boardNotes}
            onAddNote={async (a: string, b: string) => { const res = await detectiveApi.boardNote(slug, a, b); if (res?.ok) { setProgress((p:any) => ({ ...p, board_notes: res.notes ?? p?.board_notes ?? [], phase: 'deduction' })); await refreshGateStatuses(); } }}
            onRemoveNote={async (id: string) => { const res = await detectiveApi.removeBoardNote(slug, id); if (res?.ok) { setProgress((p:any) => ({ ...p, board_notes: res.notes ?? [], phase: 'deduction' })); await refreshGateStatuses(); } }}
            boardMsg={boardMsg}
            onOpenDoc={(id:string, evidenceId?:string) => { setOpenObj({ kind:'doc', id, evidenceId }); if (!(progress?.opened_documents ?? []).includes(id)) void ensureOpen(id); }}
            onOpenSuspect={(id:string) => setOpenObj({ kind:'suspect', id })}
            onOpenNotebook={() => setOpenObj({ kind:'notebook' })}
            onOpenHints={() => setOpenObj({ kind:'hints' })}
            onOpenReport={onReportClick}
            onBoardLink={async (a:string,b:string) => { setBoardA(a); setBoardB(b); try { const res = await detectiveApi.boardLink(slug, a, b); setProgress((p:any) => ({ ...p, board_links: res.links, phase: 'deduction' })); setBoardMsg(res); if (res.ok) { flash('Đã ghi nhận liên kết.'); } await refreshGateStatuses(); } catch(e:any){ setError(e.message); } }}
            onPresent={async (a:string,b:string) => { setBoardA(a); setBoardB(b); try { const res = await detectiveApi.boardLink(slug, a, b); setProgress((p:any) => ({ ...p, board_links: res.links, phase: 'deduction' })); setBoardMsg(res); if (res.ok) { flash('Đã ghi nhận liên kết.'); } await refreshGateStatuses(); } catch(e:any){ setError(e.message); } }}
            onOpenEvidence={(evidenceId:string) => {
              const ev = collectedEvidence.find((x:any)=>x.id===evidenceId);
              const docId = ev?.sourceDocId;
              if (docId) {
                setOpenObj({ kind:'doc', id: docId, evidenceId });
                if (!(progress?.opened_documents ?? []).includes(docId)) void ensureOpen(docId);
              } else {
                setOpenObj({ kind:'doc', id: (c.documents?.[0]?.id ?? ''), evidenceId });
              }
            }}
            showReport={!!visible.report || gateQuestionPending || gateAssessmentPending || gateTaskPending || allChaptersPassed}
            fileBundles={Array.isArray((activeChapterObj as any)?.fileBundles) ? (activeChapterObj as any).fileBundles : []}
            unsealedBundleIds={((progress?.verdict_draft?.unsealedBundles || {})[activeChapterObj?.id] || [])}
            onUnsealBundle={(bundleId:string) => { if (activeChapterObj) void unsealBundle(activeChapterObj.id, bundleId); }}
            seenResetKey={seenResetKey}
            briefingLine={null}
            briefingCollapsed={!!(activeChapterObj && briefingCollapsed[activeChapterObj.id])}
            onToggleBriefing={() => { if (!activeChapterObj) return; if (activeBriefingCollapsed) openBriefing(); else closeBriefing(); }}
            onCloseBriefing={closeBriefing}
            showHints={!!visible.hints}
            showNotebook={!!visible.notebook}
            trayVisible={!!visible.board && linkGateActive}
            traySlots={traySlots}
            onTraySlotsChange={updateTraySlots}
            trayPrompt={trayPrompt}
            hintPenalty={hintPenalty}
            hintsUsedCount={hintsUsed.length}
            scoreText={`Bằng chứng: ${collectedEvidence.length}${c.totals?.evidence ? '/' + c.totals.evidence : ''} · Điểm hiện tại: ${score}/${c.scoring?.total ?? 1000}`}
            docsContent={docsContent}
            docsPages={docsPages}
            contradictionPick={gateTaskDrawerActive && gateTaskType === 'contradiction_pair' && boardPick && activeChapterObj && boardPick.taskId === gateTask.id ? {
              pickableDocIds: boardPick.pickableDocIds,
              pickedDocIds: boardPick.pickedDocIds,
              onPickDoc: (docId: string) => { boardPickHandlerRef.current?.(docId); },
            } : null}
          />

          {gateTaskDrawerActive && gateTask && activeChapterObj && (
            <DossierTask
              key={`drawer:${activeChapterObj.id}:${gateTask.id}`}
              task={gateTask}
              chapterId={activeChapterObj.id}
              chapterTitle={activeChapterObj.title}
              chapterIndex={currentChapterIndex}
              chapterTotal={totalChapters}
              slug={slug}
              caseCode={c.code}
              caseTitle={c.title}
              suspects={c.suspects ?? []}
              score={score}
              maxScore={c.scoring?.total ?? 1000}
              priorState={gateSt}
              variant="drawer"
              onRefresh={refreshGateStatuses}
              onNotify={(msg) => flash(msg)}
              onBoardPickChange={handleBoardPickChange}
            />
          )}
        </div>

        {notice && <div style={{position:'fixed',top:120,right:12,zIndex:150,background:'#eee6d6',color:'#221e18',padding:'8px 12px',borderLeft:'4px solid #b3261e',boxShadow:'2px 6px 10px #0007'}}>{notice}</div>}
        {error && <div style={{position:'fixed',bottom:90,left:12,zIndex:150,background:'#3a1512',color:'#ffd9d4',padding:'8px 12px',borderLeft:'4px solid #ff6b5f',boxShadow:'2px 6px 10px #0007'}}>{error} <button type="button" onClick={() => setError(null)} style={{marginLeft:8,background:'transparent',border:'1px solid #ff9a8c',color:'#ffd9d4',cursor:'pointer'}}>Đóng</button></div>}

        {(gateOverlayOpen && gateMode === 'question' && overlayGateQ) && (
          <div className="gateOverlay" onClick={(e) => { if (e.target === e.currentTarget) closeGateOverlay(); }}>
            <div className="gateCard" role="dialog" aria-modal="true">
              <div className="gateKicker">Báo cáo chương</div>
              <h2 className="gateTitle">{overlayGateQ.prompt}</h2>
              <div className="gateOptions">
                {(overlayGateQ.options ?? []).map((opt:any) => (
                  <button key={opt.id} className={`gateOpt ${gateSelectedOption===opt.id ? 'sel' : ''}`} disabled={gateBusy || gateResult?.ok === true}
                    onClick={() => { setGateSelectedOption(opt.id); if (gateResult && !gateResult.ok) setGateResult(null); }}>
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="gateActions">
                <button className="ghost" onClick={closeGateOverlay}>Quay lại hồ sơ</button>
                {!gateResult?.ok && <button className="primary" disabled={!gateSelectedOption || gateBusy} onClick={() => { void submitGateAnswer(); }}>{gateBusy ? 'Đang kiểm tra...' : 'Gửi'}</button>}
                {gateResult?.ok && (
                  <button className="primary" onClick={() => {
                    const st = gateChapterObj ? gateStatuses[gateChapterObj.id] : null;
                    const needsAssessment = !!(overlayGateA && !(st as any)?.assessmentCorrect);
                    if (needsAssessment) {
                      setGateMode('assessment');
                      setGateResult(null);
                      setGateSelectedOption(null);
                      setGateAssessmentAnswers({});
                      setGateSignature(getDetectivePlayerName() || 'Điều tra viên');
                    } else {
                      closeGateOverlay();
                      setGateResult(null);
                      setGateSelectedOption(null);
                    }
                  }}>Tiếp tục</button>
                )}
              </div>
              {gateResult && (
                <div className="gateResult">
                  <div className={`gateStamp ${gateResult.ok ? 'ok' : 'bad'}`}>{gateResult.message}</div>
                </div>
              )}
            </div>
          </div>
        )}

        {(gateOverlayOpen && gateMode === 'assessment' && overlayGateA) && (() => {
          const items = overlayGateA.items || [];
          const allStamped = items.every((it:any) => !!gateAssessmentAnswers[it.id]);
          const locked = gateResult?.ok === true;
          const STAMPS: Array<{ v: 'true'|'false'|'unknown'; label: string }> = [
            { v: 'true', label: 'Đã chứng minh' },
            { v: 'false', label: 'Bị bác bỏ' },
            { v: 'unknown', label: 'Chưa đủ căn cứ' },
          ];
          return (
            <div className="gateOverlay reviewOverlay" onClick={(e) => { if (e.target === e.currentTarget) closeGateOverlay(); }}>
              <div className="reviewSheet" role="dialog" aria-modal="true" aria-label="Biên bản rà soát nhận định">
                <div className="reviewHead">
                  <div>
                    <div className="reviewKicker">CƠ QUAN ĐIỀU TRA (HƯ CẤU) · BIÊN BẢN RÀ SOÁT NHẬN ĐỊNH</div>
                    <h2 className="reviewTitle">{overlayGateA.prompt || 'Đánh dấu từng nhận định theo hồ sơ hiện có.'}</h2>
                  </div>
                  <div className="reviewCaseTag">{c.code}<small>{c.title}</small></div>
                </div>
                <table className="reviewTable">
                  <thead>
                    <tr><th>STT</th><th>Nhận định</th><th>Kết luận</th></tr>
                  </thead>
                  <tbody>
                    {items.map((it:any, idx:number) => {
                      const val = gateAssessmentAnswers[it.id];
                      return (
                        <tr key={it.id} className="reviewRow">
                          <td className="reviewIdx">{idx + 1}</td>
                          <td className="reviewStatement">{it.statement}</td>
                          <td className="reviewStampCell">
                            <div className="reviewStampBtns" role="group" aria-label={`Kết luận cho nhận định ${idx + 1}`}>
                              {STAMPS.map((s) => {
                                const on = val === s.v;
                                return (
                                  <button key={s.v} type="button" disabled={locked || gateBusy}
                                    className={`reviewStampBtn ${s.v} ${on ? 'sel' : ''}`}
                                    aria-pressed={on}
                                    onClick={() => {
                                      setGateAssessmentAnswers(prev => ({ ...prev, [it.id]: s.v }));
                                      if (gateResult && !gateResult.ok) setGateResult(null);
                                    }}>
                                    <span className="stampRing">{s.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div className="reviewSign">
                  <label className="reviewSignLine">
                    <span>Điều tra viên ký tên:</span>
                    <input type="text" value={gateSignature} disabled={locked} maxLength={40}
                      onChange={(e) => setGateSignature(e.target.value)}
                      placeholder="Nhập họ tên người ký" aria-label="Chữ ký điều tra viên" />
                  </label>
                  <p className="reviewSignNote">Mỗi nhận định chỉ được đóng một dấu. Nộp sai sẽ không hiển thị nhận định nào sai.</p>
                </div>
                <div className="reviewActions">
                  <button type="button" className="ghost" onClick={closeGateOverlay}>Quay lại hồ sơ</button>
                  {!locked && (
                    <button type="button" className="primary" disabled={gateBusy || !allStamped || !gateSignature.trim()} onClick={() => { void submitGateAssessment(); }}>
                      {gateBusy ? 'Đang kiểm tra...' : 'Ký & nộp'}
                    </button>
                  )}
                  {locked && (
                    <button type="button" className="primary" onClick={() => { closeGateOverlay(); setGateResult(null); setGateAssessmentAnswers({}); }}>Tiếp tục</button>
                  )}
                </div>
                {gateResult && (
                  <div className="reviewResult">
                    <div className={`gateStamp ${gateResult.ok ? 'ok' : 'bad'}`}>{gateResult.message}</div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {taskOverlayOpen && overlayTask && taskChapterObj && (overlayTask.type === 'suspect_lineup' || overlayTask.type === 'mcq') && (
          <DossierTask
            key={`overlay:${taskChapterObj.id}:${overlayTask.id}`}
            task={overlayTask}
            chapterId={taskChapterObj.id}
            chapterTitle={taskChapterObj.title}
            chapterIndex={overlayTaskChapterIndex}
            chapterTotal={totalChapters}
            slug={slug}
            caseCode={c.code}
            caseTitle={c.title}
            suspects={c.suspects ?? []}
            score={score}
            maxScore={c.scoring?.total ?? 1000}
            priorState={overlayTaskState}
            variant="overlay"
            onRefresh={refreshGateStatuses}
            onClose={closeTaskOverlay}
          />
        )}

        {openObj && (
          <ObjectWindow
            openObj={openObj}
            onClose={() => setOpenObj(null)}
            c={c}
            slug={slug}
            openedDocs={progress?.opened_documents ?? []}
            collectedEvidence={collectedEvidence}
            docsContent={docsContent}
            docsPages={docsPages}
            replies={replies}
            askedQuestions={askedQuestions}
            revealedHints={revealedHints}
            boardLinks={boardLinks}
            timelineOrder={timelineOrder}
            timelineResult={timelineResult}
            onOpenDoc={ensureOpen}
            onAsk={ask}
            onUnlockHint={unlockHint}
            boardA={boardA}
            setBoardA={setBoardA}
            boardB={boardB}
            setBoardB={setBoardB}
            onMakeBoardLink={() => { void makeBoardLink(); }}
            boardMsg={boardMsg}
            onCheckTimeline={() => { void checkTimeline(); }}
            moveTimeline={moveTimeline}
            notes={notes}
            onNotesChange={setNotes}
            hintBusy={hintBusy}
            onPutSelectionInTray={putSelectionInTray}
            traySlots={traySlots}
            trayVisible={!!visible.board && linkGateActive}
            isFlow2={isFlow2}
          />
        )}

        {verdictOpen && (
          <CaseVerdictPanel
            slug={slug}
            embedded
            onClose={() => { setVerdictOpen(false); void (async () => { try { const sRes = await detectiveApi.session(slug); setSession(sRes.session); setProgress(sRes.progress); } catch {} })(); }}
          />
        )}

        {transitionChapter && (() => {
          const tr = transitionChapter.transition || {};
          const bg = tr.backgroundImage || c.cover_image || c.intro?.backgroundImage || '';
          const chIdx = chaptersSorted.findIndex((ch: any) => ch.id === transitionChapter.id);
          const chapterNo = chIdx >= 0 ? chIdx + 1 : 1;
          const timePlace = String(tr.timeLabel || [c.time_label, c.location].filter(Boolean).join(' · ') || '').trim();
          const titleLine = String(tr.title || transitionChapter.title || '').trim();
          const narrative = String(tr.narrative || transitionChapter.unlockNote || transitionChapter.objective || '').trim();
          const highlight = String(tr.highlight || '').trim();
          const nextLead = String(tr.nextLead || transitionChapter.briefingLine?.text || '').trim();
          const explain = String(tr.explain || transitionChapter.unlockNote || '').trim();
          const btn = String(tr.buttonLabel || 'MỞ HỒ SƠ MỚI').trim();
          return (
            <div className={`chapterUpdate ${bg ? 'hasBg' : ''}`}
              style={bg ? { backgroundImage: `linear-gradient(180deg,rgba(10,10,10,.72),rgba(10,10,10,.84)), radial-gradient(ellipse at center, rgba(0,0,0,.08) 0%, rgba(0,0,0,.62) 100%), url("${bg}")` } : undefined}
              role="dialog" aria-modal="true" aria-label={`Cập nhật vụ án chương ${chapterNo}`}>
              <div className="chapterUpdateInner">
                <div className="chapterUpdateTop">
                  <span className="chapterUpdateKicker">CẬP NHẬT VỤ ÁN</span>
                  <button type="button" className="chapterUpdateExplainBtn" onClick={() => setTransitionExplainOpen((v) => !v)}>
                    ? Giải thích chặng {Math.max(1, chapterNo - 1)}
                  </button>
                </div>
                {transitionExplainOpen && (
                  <div className="chapterUpdateExplain">
                    <div className="chapterUpdateExplainTitle">GIẢI THÍCH CHẶNG {Math.max(1, chapterNo - 1)}</div>
                    <p>{explain || "Hệ thống đã ghi nhận đáp án/chấm điểm của chặng trước. Mở hồ sơ mới để tiếp tục điều tra."}</p>
                  </div>
                )}
                {timePlace && <div className="chapterUpdateTime">{timePlace}</div>}
                {titleLine && <h2 className="chapterUpdateTitle">{titleLine}</h2>}
                {narrative && <p className="chapterUpdateNarrative">{narrative}</p>}
                {highlight && <p className="chapterUpdateHighlight">{highlight}</p>}
                {nextLead && <p className="chapterUpdateLead">{nextLead}</p>}
                <div className="chapterUpdateActions">
                  <button
                    type="button"
                    className="chapterUpdateBtn"
                    autoFocus
                    onClick={() => {
                      setTransitionExplainOpen(false);
                      setTransitionChapter(null);
                      openBriefing();
                    }}
                  >
                    {btn}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    );
  }

  return (
    <div className="deskStage min-h-screen">
      {/* Header */}
      <header>
        <h1>{c.title}</h1>
        <div>
          {isFlow2 && <button className="act" onClick={() => { void resetDesk(); }}>Chơi lại từ đầu</button>}
          <button className="act" onClick={() => { void saveNotes(notes); flash("Đã lưu tiến độ"); }}>{saving ? "Đang lưu..." : "Lưu"}</button>
          {(!isFlow2 || visible.report) && <Link className="act gold" to={`/detective/case/${slug}/verdict`}>Kết luận</Link>}
        </div>
      </header>

      {notice && <div style={{maxWidth:1200,margin:'10px auto 0',padding:'0 24px'}}><div style={{background:'#d0a85f22',border:'1px solid #d0a85f',color:'#e9e0ca',padding:'8px 12px'}}>{notice}</div></div>}
      {error && <div style={{maxWidth:1200,margin:'10px auto 0',padding:'0 24px'}}><div style={{background:'#a32a2022',border:'1px solid #a32a20',color:'#f2d6d3',padding:'8px 12px'}}>{error} <button className="act" style={{marginLeft:8,padding:'2px 8px'}} onClick={() => setError(null)}>Đóng</button></div></div>}

      {/* Top bar: chapter progress */}
      {isFlow2 && (
        <div style={{maxWidth:1200,margin:'10px auto 0',padding:'0 24px'}}>
          <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',color:'#e9e0ca',fontFamily:'Be Vietnam Pro,sans-serif'}}>
            {chaptersSorted.map((ch:any, idx:number) => {
              const passed = isChapterGatePassed(ch);
              const active = ch.id === activeChapterObj?.id;
              const hasGateReq = !!ch?.gate && ((ch.gate.readDocIds?.length ?? 0) > 0 || !!ch.gate.question || !!ch.gate.assessment || !!ch.gate.task || (ch.gate.requiredLinkRuleIds?.length ?? 0) > 0);
              return <span key={ch.id} style={{padding:'4px 10px',border:'1px solid #8a755a',background: active ? '#d0a85f33' : (passed ? '#2a3a2a' : 'transparent'),fontSize:12}}>{idx+1}. {ch.title}{hasGateReq && passed ? ' ✓' : ''}</span>;
            })}
            <span style={{marginLeft:'auto',fontSize:12,opacity:.85}}>Chương {currentChapterIndex+1}/{totalChapters}</span>
          </div>
        </div>
      )}

      {/* Mission line */}
      {(missionText || !isFlow2) && (
        <div style={{maxWidth:1200,margin:'10px auto 0',padding:'0 24px'}}>
          <div style={{background:'#e9e0ca',color:'#231f19',padding:'10px 14px',borderLeft:'6px solid #a32a20',fontFamily:'"Be Vietnam Pro",sans-serif',boxShadow:'2px 6px 12px #0006'}}>
            <b style={{fontFamily:'Lora,serif'}}>Nhiệm vụ hiện tại:</b> {missionText || c.briefing?.mission || 'Khám phá hiện trường và thu thập dữ kiện.'}
          </div>
        </div>
      )}

      {/* Mặt bàn điều tra */}
      <main>
        {(() => {
          const docs: any[] = (c.documents ?? []).filter((d:any) => !isFlow2 || visible.docs.has(d.id));
          const used = new Set<string>();
          const pick = (pred: (d:any)=>boolean) => { const d = docs.find((x:any)=>!used.has(x.id) && pred(x)); if (d) used.add(d.id); return d; };
          const sceneDoc = pick((d)=>d.type==='report' && /hiện trường/i.test(d.title||'')) || pick((d)=>d.type==='report') || pick(()=>true);
          const camDoc = pick((d)=>d.type==='photo' || /camera|ảnh/i.test(d.title||'')) || null;
          const phoneDoc = pick((d)=>d.type==='message') || null;
          const receiptDoc = pick((d)=>d.type==='receipt') || null;
          const statementDoc = pick((d)=>d.type==='statement') || null;
          const folderDoc = pick((d)=>d.type==='report' || d.type==='diary' || d.type==='map' || d.type==='email') || null;
          const extras = docs.filter((d:any)=>!used.has(d.id));
          const openDoc = (id:string) => {
            setOpenObj({ kind:'doc', id });
            if ((progress?.opened_documents ?? []).includes(id)) return;
            void ensureOpen(id);
          };
          const isOpened = (id:string) => (progress?.opened_documents ?? []).includes(id);
          const showSuspects = !isFlow2 || (c.suspects ?? []).some((s:any) => visible.suspects.has(s.id));

          return (
            <>
              {sceneDoc && (
                <button className="o paper scene" onClick={() => openDoc(sceneDoc.id)}>
                  <b>{sceneDoc.title}</b>
                  {sceneDoc.description ? <>{sceneDoc.description}<br/></> : null}
                  <span className="stamp">HỒ SƠ VỤ ÁN</span>
                  {isOpened(sceneDoc.id) && <span className="stampSmall" style={{marginLeft:8}}>Đã mở</span>}
                </button>
              )}
              {folderDoc && (
                <button className="o folder" onClick={() => openDoc(folderDoc.id)}>
                  <b>{folderDoc.title}</b>
                  {folderDoc.description || ''}
                  {isOpened(folderDoc.id) && <div className="stampSmall">Đã mở</div>}
                </button>
              )}
              {phoneDoc && (
                <button className="o phone phone-real" onClick={() => openDoc(phoneDoc.id)} style={{ background: 'transparent', border: 0, padding: 0, boxShadow: 'none', textAlign: 'left' }}>
                  <ChatScreenshot doc={phoneDoc} content={phoneDoc.content || phoneDoc.description || ''} variant="board" />
                  {isOpened(phoneDoc.id) && <div style={{marginTop:8,fontSize:10,color:'#d0a85f',fontWeight:700, textAlign:'center'}}>ĐÃ MỞ</div>}
                </button>
              )}
              {camDoc && (
                <button className="o cam" onClick={() => openDoc(camDoc.id)}>
                  <div className="screen">● {c.location || 'Camera'}</div>
                  <b>{camDoc.title}</b>
                  {isOpened(camDoc.id) && <span style={{fontSize:10,color:'#a32a20',fontWeight:700}}> Đã mở</span>}
                </button>
              )}
              {receiptDoc && (
                <button className="o receipt receipt-real" onClick={() => openDoc(receiptDoc.id)} style={{ background: 'transparent', border: 0, padding: 0, boxShadow: 'none' }}>
                  <ReceiptPaper doc={receiptDoc} content={receiptDoc.content || receiptDoc.description || ''} variant="board" />
                  {isOpened(receiptDoc.id) && <div style={{marginTop:8,fontSize:10,color:'#a32a20',fontWeight:700, textAlign:'center', background:'#f7f4ec', padding:'2px 6px'}}>ĐÃ MỞ</div>}
                </button>
              )}
              {statementDoc && (
                <button className="o statement" onClick={() => openDoc(statementDoc.id)}>
                  <b>{statementDoc.title}</b>
                  {statementDoc.description || ''}
                  {isOpened(statementDoc.id) && <div className="stampSmall" style={{marginTop:10}}>Đã mở</div>}
                </button>
              )}

              {showSuspects && (
                <div className="faces">
                  {(c.suspects ?? []).filter((s:any) => !isFlow2 || visible.suspects.has(s.id)).map((s:any) => (
                    <button key={s.id} className="o face" onClick={() => setOpenObj({ kind:'suspect', id:s.id })}>
                      <i>{(s.name ?? '?').trim().split(/\s+/).slice(-1)[0]?.[0] ?? '?'}</i>
                      {s.name}
                    </button>
                  ))}
                </div>
              )}

              {(!isFlow2 || visible.board) && (
                <button className="o board" aria-label="Bảng chứng cứ" onClick={() => setOpenObj({ kind:'board' })}>
                  <span className="pin" style={{left:'12%',top:'22%'}}></span>
                  <span className="pin" style={{left:'68%',top:'30%'}}></span>
                  <span className="pin" style={{left:'38%',top:'66%'}}></span>
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M18 26L75 34L46 70Z" fill="none" stroke="#a32a20" strokeWidth=".8"/></svg>
                  <b style={{position:'absolute',left:14,bottom:10,color:'#f7f5ef',fontSize:15}}>Bảng chứng cứ</b>
                </button>
              )}

              {(!isFlow2 || visible.notebook) && (
                <button className="o note" onClick={() => setOpenObj({ kind:'notebook' })}>
                  <b>Sổ tay điều tra</b>
                </button>
              )}

              {(!isFlow2 || visible.timeline) && (
                <button className="o time" onClick={() => setOpenObj({ kind:'timeline' })}>
                  <b>Dòng thời gian</b>
                </button>
              )}

              {(!isFlow2 || visible.hints) && (
                <button className="o hint" onClick={() => setOpenObj({ kind:'hints' })}>
                  <b>Cần gợi ý?</b>
                  Trừ điểm khi mở
                </button>
              )}

              {extras.map((d:any) => {
                const layout = resolveDocLayout(d);
                if (layout === 'receipt') {
                  return (
                    <button key={d.id} className="o extraDoc receipt-real" onClick={() => openDoc(d.id)} style={{ background:'transparent', border:0, padding:0, boxShadow:'none' }}>
                      <ReceiptPaper doc={d} content={d.content || d.description || ''} variant="board" />
                      {isOpened(d.id) && <div style={{marginTop:8,fontSize:10,color:'#a32a20',fontWeight:700,textAlign:'center',background:'#f7f4ec',padding:'2px 6px'}}>ĐÃ MỞ</div>}
                    </button>
                  );
                }
                if (layout === 'chat') {
                  return (
                    <button key={d.id} className="o extraDoc phone-real" onClick={() => openDoc(d.id)} style={{ background:'transparent', border:0, padding:0, boxShadow:'none', textAlign:'left' }}>
                      <ChatScreenshot doc={d} content={d.content || d.description || ''} variant="board" />
                      {isOpened(d.id) && <div style={{marginTop:8,fontSize:10,color:'#d0a85f',fontWeight:700,textAlign:'center'}}>ĐÃ MỞ</div>}
                    </button>
                  );
                }
                if (layout === 'note') {
                  return (
                    <button key={d.id} className="o extraDoc note-real" onClick={() => openDoc(d.id)} style={{ background:'transparent', border:0, padding:0, boxShadow:'none', textAlign:'left' }}>
                      <NotePaper doc={d} content={d.content || d.description || ''} variant="board" />
                      {isOpened(d.id) && <div style={{marginTop:8,fontSize:10,color:'#d0a85f',fontWeight:700,textAlign:'center'}}>ĐÃ MỞ</div>}
                    </button>
                  );
                }
                if (layout === 'photo' || !!d?.image || (Array.isArray(d?.images) && d.images.length)) {
                  return (
                    <button key={d.id} className="o extraDoc photo-real" onClick={() => openDoc(d.id)} style={{ background:'transparent', border:0, padding:0, boxShadow:'none', textAlign:'left' }}>
                      <PhotoPaper doc={d} content={d.content || d.description || ''} slug={slug} variant="board" />
                      {isOpened(d.id) && <div style={{marginTop:8,fontSize:10,color:'#d0a85f',fontWeight:700,textAlign:'center'}}>ĐÃ MỞ</div>}
                    </button>
                  );
                }
                return (
                  <button key={d.id} className="o paper extraDoc" onClick={() => openDoc(d.id)}>
                    <b>{d.title}</b>
                    {d.description || ''}
                    {isOpened(d.id) && <div className="stampSmall">Đã mở</div>}
                  </button>
                );
              })}
            </>
          );
        })()}
      </main>

      {isFlow2 && activeChapterObj?.gate?.question && (() => {
        const ch = activeChapterObj;
        const gate = ch.gate;
        const readIds: string[] = gate.readDocIds ?? ch.unlocks?.docIds ?? [];
        const readDone = readIds.every((id:string) => (progress?.opened_documents ?? []).includes(id));
        const st = gateStatuses[ch.id];
        const answeredCorrect = !!st?.questionCorrect;
        if (!readDone || answeredCorrect) return null;
        const q = gate.question;
        return (
          <div style={{maxWidth:1200,margin:'0 auto',padding:'0 24px 24px'}}>
            <div style={{background:'#e9e0ca',color:'#231f19',padding:'18px 20px',border:'2px solid #a32a20',boxShadow:'3px 10px 18px #0009',maxWidth:720}}>
              <p style={{margin:0,fontSize:12,fontWeight:700,letterSpacing:'.08em',color:'#a32a20',textTransform:'uppercase'}}>Câu hỏi chốt chương</p>
              <h2 style={{fontFamily:'Lora,serif',margin:'8px 0 12px',fontSize:22}}>{q.prompt}</h2>
              <div style={{display:'grid',gap:10}}>
                {(q.options ?? []).map((opt:any) => (
                  <button key={opt.id} className="act" disabled={gateBusy} style={{textAlign:'left',marginLeft:0,background:'transparent'}}
                    onClick={() => { void handleQuestionAnswer(ch.id, q.id, opt.id); }}>
                    {opt.label}
                  </button>
                ))}
              </div>
              <p style={{margin:'10px 0 0',color:'#5a5045',fontSize:12}}>Sai thì thử lại. Hệ thống không gợi ý đáp án.</p>
            </div>
          </div>
        );
      })()}


      {/* Cửa sổ lớn cho vật thể đã chọn */}
      {openObj && (
        <ObjectWindow
          openObj={openObj}
          onClose={() => setOpenObj(null)}
          c={c}
          openedDocs={openedDocs}
          collectedEvidence={collectedEvidence}
          docsContent={docsContent}
          replies={replies}
          askedQuestions={askedQuestions}
          revealedHints={revealedHints}
          boardLinks={boardLinks}
          timelineOrder={timelineOrder}
          timelineResult={timelineResult}
          onOpenDoc={ensureOpen}
          onAsk={ask}
          onUnlockHint={unlockHint}
          boardA={boardA}
          setBoardA={setBoardA}
          boardB={boardB}
          setBoardB={setBoardB}
          onMakeBoardLink={makeBoardLink}
          boardMsg={boardMsg}
          onCheckTimeline={checkTimeline}
          moveTimeline={moveTimeline}
          notes={notes}
          onNotesChange={onNotesChange}
          hintBusy={hintBusy}
        />
      )}
    </div>
  );
}

// ================== Component cửa sổ ==================

function ObjectWindow({
  openObj, onClose, c, slug, openedDocs, collectedEvidence, docsContent, docsPages, replies, askedQuestions, revealedHints,
  boardLinks, timelineOrder, timelineResult,
  onOpenDoc, onAsk, onUnlockHint,
  boardA, setBoardA, boardB, setBoardB, onMakeBoardLink, boardMsg,
  onCheckTimeline, moveTimeline,
  notes, onNotesChange,
  hintBusy,
  onPutSelectionInTray,
  traySlots,
  trayVisible,
  isFlow2,
}: {
  openObj: OpenObj;
  onClose: () => void;
  c: any;
  slug?: string;
  openedDocs: string[];
  collectedEvidence: any[];
  docsContent: Record<string, string>;
  docsPages?: Record<string, string[] | null>;
  replies: Record<string, Record<string, { response: string; revealNote?: string | null }>>;
  askedQuestions: Record<string, string[]>;
  revealedHints: any[];
  boardLinks: any[];
  timelineOrder: string[];
  timelineResult: any;
  onOpenDoc: (id: string) => void;
  onAsk: (suspectId: string, optionId: string) => void;
  onUnlockHint: (hintId: string) => void;
  boardA: string;
  setBoardA: (v: string) => void;
  boardB: string;
  setBoardB: (v: string) => void;
  onMakeBoardLink: () => void;
  boardMsg: any;
  onCheckTimeline: () => void;
  moveTimeline: (index: number, dir: -1 | 1) => void;
  notes: string;
  onNotesChange: (v: string) => void;
  hintBusy: string | null;
  onPutSelectionInTray?: (sel: TrayItem) => TrayPutResult;
  traySlots?: [TraySel, TraySel];
  trayVisible?: boolean;
  isFlow2?: boolean;
}) {
  if (!openObj) return null;
  if (openObj.kind === "doc") {
    const doc = c.documents?.find((d: any) => d.id === openObj.id);
    if (!doc) return null;
    return <DocWindow doc={doc} opened={openedDocs.includes(doc.id)} content={docsContent[doc.id]} pages={docsPages?.[doc.id] ?? null} slug={slug} collectedEvidence={collectedEvidence} onOpen={onOpenDoc} onClose={onClose} onPutSelection={onPutSelectionInTray} isFlow2={isFlow2} trayFull={!!(traySlots && traySlots[0] && traySlots[1])} canAddToTray={!!trayVisible} />;
  }
  if (openObj.kind === "suspect") {
    const s = c.suspects?.find((s: any) => s.id === openObj.id);
    if (!s) return null;
    const node = c.dialogues?.[s.id];
    if (!node) return <p className="text-sm text-[#8793A2]">Nghi phạm này chưa có lời khai để thẩm vấn.</p>;
    return <SuspectWindow suspect={s} node={node} asked={askedQuestions[s.id] ?? []} repliesForSuspect={replies[s.id] ?? {}} onAsk={onAsk} onClose={onClose} />;
  }
  if (openObj.kind === "notebook") {
    return <NotebookWindow notes={notes} onNotesChange={onNotesChange} onClose={onClose} />;
  }
  if (openObj.kind === "board") {
    return <BoardWindow collectedEvidence={collectedEvidence} boardLinks={boardLinks} boardA={boardA} setBoardA={setBoardA} boardB={boardB} setBoardB={setBoardB} onMakeBoardLink={onMakeBoardLink} boardMsg={boardMsg} onClose={onClose} />;
  }
  if (openObj.kind === "timeline") {
    const timelineItems = (c.timeline ?? []).map((t: any) => ({ id: t.id, label: t.label, time: t.time }));
    return <TimelineWindow timelineItems={timelineItems} timelineOrder={timelineOrder} onMove={moveTimeline} onCheck={onCheckTimeline} timelineResult={timelineResult} onClose={onClose} />;
  }
  if (openObj.kind === "hints") {
    return <HintsWindow hintCatalog={c.hintCatalog ?? []} revealedHints={revealedHints} onUnlockHint={onUnlockHint} hintBusy={hintBusy} onClose={onClose} />;
  }
  return null;
}
