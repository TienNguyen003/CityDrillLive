import { Router } from "express";
import { z } from "zod";
import { asyncHandler, badRequest, forbidden, notFound } from "../lib/http.js";
import { ensureDetectiveSeed, listCases, getCaseBySlug, ensurePlayer, getOrCreateSession, getSessionByCaseAndPlayer, resetSession, saveProgress, completeSession, listPlayerSessions, getLeaderboard, getPlayerStats, updatePlayerName, getCaseEngagement, getPlatformStats, unlockAchievement } from "../services/detective/store.js";
import { toPublicListItem, toPublicCase, isCaseSealed, getPublicEvidenceByIds, getDialogueRevealEvidence, getOpenedDocumentContents, getRevealedDialogueReplies, getRevealedHints, checkBoardLink, checkTimeline, scoreVerdict, checkChapterQuestion, checkChapterAssessment, checkChapterTask, getChapterGateStatus , resolveEvidenceFromSelection, computeLiveScore, sumGatePenalties } from "../services/detective/engine.js";
import { parseJson } from "../db/index.js";
import type { DetectiveCaseRecord } from "../services/detective/types.js";

const router = Router();

const playerIdFrom = (req: any): string | null => {
  const h = req.headers["x-detective-player"];
  const v = Array.isArray(h) ? h[0] : h;
  if (typeof v === "string" && /^[a-zA-Z0-9_-]{8,64}$/.test(v)) return v;
  const b = req.body?.playerId;
  if (typeof b === "string" && /^[a-zA-Z0-9_-]{8,64}$/.test(b)) return b;
  const q = req.query?.playerId;
  if (typeof q === "string" && /^[a-zA-Z0-9_-]{8,64}$/.test(q)) return q;
  return null;
};

const needPlayer = (req: any) => {
  const id = playerIdFrom(req);
  if (!id) throw badRequest("Thiếu mã người chơi (x-detective-player).");
  return ensurePlayer(id, typeof req.body?.playerName === "string" ? req.body.playerName : undefined);
};

const ensureSeed = () => { ensureDetectiveSeed(); };

/** Chỉ cho thao tác gameplay với hồ sơ đã xuất bản và đã tới giờ mở. */
const openCaseOrThrow = (slug: string) => {
  const c = getCaseBySlug(slug);
  if (!c || c.status !== "published") throw notFound("Không tìm thấy vụ án.");
  if (isCaseSealed(c)) throw forbidden("Hồ sơ đang niêm phong. Vui lòng quay lại sau khi hồ sơ được mở.");
  return c;
};

// Public
router.get("/cases", asyncHandler((_req, res) => {
  ensureSeed();
  const engagement = getCaseEngagement();
  const now = Date.now();
  const cases = listCases({ status: "published" }).map(c => toPublicListItem(c, engagement[c.id], now));
  res.json({ cases, stats: getPlatformStats() });
}));

router.get("/cases/:slug", asyncHandler((req, res) => {
  ensureSeed();
  const c = getCaseBySlug(String(req.params.slug ?? ''));
  if (!c || c.status !== "published") throw notFound("Không tìm thấy vụ án.");
  res.json({ case: toPublicCase(c, { stats: getCaseEngagement()[c.id] }) });
}));

router.get("/leaderboard", asyncHandler((_req, res) => {
  ensureSeed();
  res.json({ entries: getLeaderboard(30) });
}));

// Player profile/stats
router.get("/me", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const stats = getPlayerStats(player.id);
  const sessions = listPlayerSessions(player.id).map(s => ({
    ...s,
    score_breakdown: parseJson(s.score_breakdown, {}),
    verdict: parseJson(s.verdict, {}),
    hints_used: parseJson(s.hints_used, []),
  }));
  res.json({ player, stats, sessions });
}));

// Cập nhật tên hiển thị (không tạo phiên chơi mới)
router.patch("/me", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const schema = z.object({ displayName: z.string().trim().min(1, "Tên hiển thị không được để trống.").max(40, "Tên hiển thị tối đa 40 ký tự.") });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Tên hiển thị không hợp lệ.");
  const updated = updatePlayerName(player.id, parsed.data.displayName);
  if (!updated) throw badRequest("Không thể cập nhật tên hiển thị.");
  res.json({ player: updated });
}));

// Start / resume session
router.post("/cases/:slug/start", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const c = openCaseOrThrow(String(req.params.slug ?? ''));
  const { session, progress } = getOrCreateSession(c.id, player.id);
  res.json({ session: serializeSession(session), progress: serializeProgress(progress), ...sessionExtras(c, { session, progress }) });
}));

router.get("/cases/:slug/session", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const c = getCaseBySlug(String(req.params.slug ?? ''));
  if (!c || c.status !== "published") throw notFound("Không tìm thấy vụ án.");
  if (isCaseSealed(c)) { res.json({ session: null, progress: null, replies: {}, documents: [], hints: [], locked: true }); return; }
  const sp = getSessionByCaseAndPlayer(c.id, player.id);
  if (!sp) { res.json({ session: null, progress: null, replies: {}, documents: [], hints: [] }); return; }
  res.json({ session: serializeSession(sp.session), progress: serializeProgress(sp.progress), ...sessionExtras(c, sp) });
}));

// Open document -> returns evidence revealed
router.post("/cases/:slug/open-document", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const c = openCaseOrThrow(String(req.params.slug ?? ''));
  const docId = String(req.body?.documentId ?? "");
  const doc = c.documents.find(d => d.id === docId);
  if (!doc) throw badRequest("Tài liệu không hợp lệ.");
  const sp = getOrCreateSession(c.id, player.id);
  const prog = serializeProgress(sp.progress);
  // Flow 2: tài liệu nằm trong phong bì niêm phong chỉ được mở sau khi người chơi bóc phong bì.
  const isFlow2Case = (c as any).flowVersion === 2 || (c.chapters ?? []).some((ch: any) => !!ch.unlocks);
  if (isFlow2Case) {
    const draft: any = prog.verdict_draft && typeof prog.verdict_draft === 'object' ? prog.verdict_draft : {};
    const unsealed: any = draft.unsealedBundles && typeof draft.unsealedBundles === 'object' ? draft.unsealedBundles : {};
    const owners = (c.chapters ?? []).flatMap((ch: any) =>
      (ch.fileBundles ?? []).filter((b: any) => (b.docIds ?? []).includes(docId)).map((b: any) => ({ chapterId: ch.id, bundleId: b.id })));
    if (owners.length > 0 && !owners.some(o => Array.isArray(unsealed[o.chapterId]) && unsealed[o.chapterId].includes(o.bundleId))) {
      throw badRequest("Hồ sơ còn niêm phong. Hãy bóc phong bì trước.");
    }
  }
  const opened = Array.from(new Set([...(prog.opened_documents as string[]), docId]));
  const revealed = getPublicEvidenceByIds(c, c.evidence.filter(e => (doc.evidenceIds ?? []).includes(e.id)).map(e => e.id));
  const collected = Array.from(new Set([...(prog.collected_evidence as string[]), ...revealed.map(e=>e.id)]));
  saveProgress(sp.session.id, { opened_documents: opened, collected_evidence: collected, phase: "investigation" });
  // Nội dung tài liệu chỉ được trả về ở đây (và cho các tài liệu đã mở khi khôi phục phiên).
  res.json({ document: { id: doc.id, title: doc.title, type: doc.type, chapter: doc.chapter, content: doc.content, pages: doc.pages ?? null }, opened_documents: opened, collected_evidence: collected, revealedEvidence: revealed });
}));

// Ask dialogue question
router.post("/cases/:slug/ask", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const c = openCaseOrThrow(String(req.params.slug ?? ''));
  const suspectId = String(req.body?.suspectId ?? "");
  const optionId = String(req.body?.optionId ?? "");
  const node = c.dialogues[suspectId];
  if (!node) throw badRequest("Nghi phạm không hợp lệ.");
  // validate option exists
  const exists = findOption(node.options, optionId);
  if (!exists) throw badRequest("Câu hỏi không hợp lệ.");
  const sp = getOrCreateSession(c.id, player.id);
  const prog = serializeProgress(sp.progress);
  const asked = { ...(prog.asked_questions as Record<string,string[]>) };
  const arr = new Set(asked[suspectId] ?? []);
  arr.add(optionId);
  asked[suspectId] = Array.from(arr);
  const revealed = getDialogueRevealEvidence(c, suspectId, optionId);
  const collected = Array.from(new Set([...(prog.collected_evidence as string[]), ...revealed.map(e=>e.id)]));
  saveProgress(sp.session.id, { asked_questions: asked, collected_evidence: collected, phase: "investigation" });
  const reply = { suspectId, optionId, response: exists.response, revealNote: exists.revealNote ?? null };
  res.json({ reply, asked_questions: asked, collected_evidence: collected, revealedEvidence: revealed });
}));

  // Chapter assessment gate (flow v2)
  router.post("/cases/:slug/check-assessment", asyncHandler((req, res) => {
    ensureSeed();
    const player = needPlayer(req);
    const c = getCaseBySlug(String(req.params.slug ?? ''));
    if (!c || c.status !== "published") throw notFound("Không tìm thấy vụ án.");
    if (isCaseSealed(c)) throw badRequest("Vụ án đang niêm phong.");
    const chapterId = String(req.body?.chapterId ?? '');
    const assessmentId = String(req.body?.assessmentId ?? '');
    const answers = Array.isArray(req.body?.answers) ? req.body.answers.map((a:any) => ({ itemId: String(a?.itemId ?? ''), value: String(a?.value ?? '') })) : [];
    const result = checkChapterAssessment(c, chapterId, assessmentId, answers);
    if (!result.ok) {
      if (result.error === 'incomplete') throw badRequest("Hãy đánh dấu tất cả nhận định.");
      throw badRequest("Không tìm thấy bài rà soát.");
    }
    const sp = getOrCreateSession(c.id, player.id);
    const prog = serializeProgress(sp.progress);
    const draft = (prog.verdict_draft && typeof prog.verdict_draft === 'object') ? { ...(prog.verdict_draft as any) } : {};
    const gates = (draft.gates && typeof draft.gates === 'object') ? { ...draft.gates } : {};
    const cg = (gates[chapterId] && typeof gates[chapterId] === 'object') ? { ...gates[chapterId] } : {};
    const assessments = (cg.assessments && typeof cg.assessments === 'object') ? { ...cg.assessments } : {};
    assessments[assessmentId] = { correct: result.correct, at: Date.now() };
    cg.assessments = assessments;
    gates[chapterId] = cg;
    draft.gates = gates;
    saveProgress(sp.session.id, { verdict_draft: draft });
    res.json({ correct: result.correct, chapterId, assessmentId });
  }));

  // Unseal file bundle (flow v2)
  router.post("/cases/:slug/unseal-bundle", asyncHandler((req, res) => {
    ensureSeed();
    const player = needPlayer(req);
    const c = getCaseBySlug(String(req.params.slug ?? ''));
    if (!c || c.status !== "published") throw notFound("Không tìm thấy vụ án.");
    if (isCaseSealed(c)) throw badRequest("Vụ án đang niêm phong.");
    const chapterId = String(req.body?.chapterId ?? '');
    const bundleId = String(req.body?.bundleId ?? '');
    const ch: any = (c.chapters ?? []).find((x:any) => x.id === chapterId);
    const bundle = (ch?.fileBundles ?? []).find((b:any) => b.id === bundleId);
    if (!ch || !bundle) throw badRequest("Không tìm thấy tập hồ sơ.");
    const sp = getOrCreateSession(c.id, player.id);
    const prog = serializeProgress(sp.progress);
    const draft = (prog.verdict_draft && typeof prog.verdict_draft === 'object') ? { ...(prog.verdict_draft as any) } : {};
    const unsealed = (draft.unsealedBundles && typeof draft.unsealedBundles === 'object') ? { ...draft.unsealedBundles } : {};
    const arr = Array.isArray(unsealed[chapterId]) ? [...unsealed[chapterId]] : [];
    if (!arr.includes(bundleId)) arr.push(bundleId);
    unsealed[chapterId] = arr;
    draft.unsealedBundles = unsealed;
    saveProgress(sp.session.id, { verdict_draft: draft, phase: "investigation" });
    res.json({ ok: true, chapterId, bundleId, unsealedBundles: unsealed });
  }));

  // Board links
  router.post("/cases/:slug/board-link", asyncHandler((req, res) => {
    ensureSeed();
    const player = needPlayer(req);
    const c = openCaseOrThrow(String(req.params.slug ?? ''));
    const bodyA = req.body?.a;
    const bodyB = req.body?.b;
    const selA = (bodyA && typeof bodyA === 'object') ? { docId: String((bodyA as any).docId ?? ''), text: String((bodyA as any).text ?? (bodyA as any).lineText ?? '') } : null;
    const selB = (bodyB && typeof bodyB === 'object') ? { docId: String((bodyB as any).docId ?? ''), text: String((bodyB as any).text ?? (bodyB as any).lineText ?? '') } : null;
    const a = typeof bodyA === 'string' ? String(bodyA) : (selA ? (resolveEvidenceFromSelection(c as any, selA) || '') : '');
    const b = typeof bodyB === 'string' ? String(bodyB) : (selB ? (resolveEvidenceFromSelection(c as any, selB) || '') : '');

    const sp = getOrCreateSession(c.id, player.id);
    const prog = serializeProgress(sp.progress);
    const collected = new Set<string>(prog.collected_evidence as string[]);

    if (selA || selB) {
      if (!a || !b || a === b) {
        const links = [...(prog.board_links as Array<any>)];
        res.json({ ok: false, link: { a: a || null, b: b || null, ok:false, aSel: selA, bSel: selB }, links });
        return;
      }
      if (!collected.has(a) || !collected.has(b)) {
        const links = [...(prog.board_links as Array<any>)];
        res.json({ ok: false, link: { a, b, ok:false, aSel: selA, bSel: selB, reason: 'not_collected' }, links });
        return;
      }
      const links = [...(prog.board_links as Array<any>)];
      const exists = links.some((l:any) => (l.a===a&&l.b===b)||(l.a===b&&l.b===a));
      if (!exists) {
        const result = checkBoardLink(c, a, b);
        links.push({ a,b, ok: result.ok, ruleId: result.ok ? result.ruleId : undefined, explanation: result.ok ? result.explanation : undefined, aSel: selA, bSel: selB });
        saveProgress(sp.session.id, { board_links: links, phase: "deduction" });
        if (result.ok) {
          res.json({ ok: true, link: { a,b,ok:true,ruleId:result.ruleId,explanation:result.explanation,unlockNote:result.unlockNote, aSel: selA, bSel: selB }, links });
          return;
        }
        res.json({ ok: false, link: { a,b,ok:false, aSel: selA, bSel: selB }, links });
        return;
      }
      res.json({ ok: false, duplicate: true, links });
      return;
    }

    // Legacy id-based flow
    if (!a || !b || a === b) throw badRequest("Liên kết không hợp lệ.");
    if (!collected.has(a) || !collected.has(b)) throw badRequest("Chứng cứ chưa được thu thập.");
    const links = [...(prog.board_links as Array<{a:string;b:string;ok:boolean;ruleId?:string;explanation?:string}>)];
    const exists = links.some((l:any) => (l.a===a&&l.b===b)||(l.a===b&&l.b===a));
    if (!exists) {
      const result = checkBoardLink(c, a, b);
      links.push({ a,b, ok: result.ok, ruleId: result.ok ? result.ruleId : undefined, explanation: result.ok ? result.explanation : undefined });
      saveProgress(sp.session.id, { board_links: links, phase: "deduction" });
      if (result.ok) {
        res.json({ ok: true, link: { a,b,ok:true,ruleId:result.ruleId,explanation:result.explanation,unlockNote:result.unlockNote }, links });
        return;
      }
      res.json({ ok: false, link: { a,b,ok:false }, links });
      return;
    }
    res.json({ ok: false, duplicate: true, links });
  }));

// Board notes (player notes between board pins: free, no rule check, no score)
router.post("/cases/:slug/board-note", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const c = openCaseOrThrow(String(req.params.slug ?? ''));
  const body = req.body ?? {};
  const a = String(body.a ?? '');
  const b = String(body.b ?? '');
  if (!a || !b || a === b) throw badRequest("Liên kết không hợp lệ.");
  const validIds = new Set<string>([
    ...((c.documents ?? []) as any[]).map((d: any) => `doc:${d.id}`),
    ...((c.suspects ?? []) as any[]).map((s: any) => `sus:${s.id}`),
  ]);
  if (!validIds.has(a) || !validIds.has(b)) throw badRequest("Thẻ nguồn không tồn tại.");
  const sp = getOrCreateSession(c.id, player.id);
  const prog = serializeProgress(sp.progress);
  const notes: Array<any> = Array.isArray(prog.board_notes) ? [...prog.board_notes] : [];
  const exists = notes.some((n: any) => (n.a === a && n.b === b) || (n.a === b && n.b === a));
  if (exists) {
    res.json({ ok: true, note: notes.find((n: any) => (n.a === a && n.b === b) || (n.a === b && n.b === a)), notes });
    return;
  }
  const note = { id: `n_${Date.now().toString(36)}`, a, b };
  notes.push(note);
  saveProgress(sp.session.id, { board_notes: notes });
  res.json({ ok: true, note, notes });
}));

router.delete("/cases/:slug/board-note", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const c = openCaseOrThrow(String(req.params.slug ?? ''));
  const body = req.body ?? {};
  const id = String(body.id ?? '');
  if (!id) throw badRequest("Thiếu id của ghi chú.");
  const sp = getOrCreateSession(c.id, player.id);
  const prog = serializeProgress(sp.progress);
  const notes: Array<any> = Array.isArray(prog.board_notes) ? [...prog.board_notes] : [];
  const idx = notes.findIndex((n: any) => n.id === id);
  if (idx < 0) {
    res.json({ ok: true, removed: null, notes });
    return;
  }
  const removed = notes[idx];
  notes.splice(idx, 1);
  saveProgress(sp.session.id, { board_notes: notes });
  res.json({ ok: true, removed, notes });
}));

router.post("/cases/:slug/timeline", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const c = openCaseOrThrow(String(req.params.slug ?? ''));
  const order = Array.isArray(req.body?.order) ? req.body.order.map(String) : [];
  const validIds = new Set(c.timeline.map(t=>t.id));
  const clean = Array.from(new Set<string>(order.filter((id: string) => validIds.has(id))));
  const sp = getOrCreateSession(c.id, player.id);
  saveProgress(sp.session.id, { timeline_order: clean, phase: "deduction" });
  const result = checkTimeline(c, clean);
  res.json({ ...result, timeline_order: clean });
}));

// Resolve collected evidence details (for session restore / board)
router.get("/cases/:slug/evidence", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const c = openCaseOrThrow(String(req.params.slug ?? ''));
  const sp = getSessionByCaseAndPlayer(c.id, player.id);
  const collected = sp ? (parseJson<string[]>(sp.progress.collected_evidence, [])) : [];
  const ids = typeof req.query.ids === "string" ? req.query.ids.split(",").map(s=>s.trim()).filter(Boolean) : collected;
  // only allow collected ids
  const allowed = new Set(collected);
  const safeIds = ids.filter(id => allowed.has(id));
  res.json({ evidence: getPublicEvidenceByIds(c, safeIds) });
}));

// Start over: reset this player's session/progress for the case
router.post("/cases/:slug/reset", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const c = openCaseOrThrow(String(req.params.slug ?? ''));
  const { session, progress } = resetSession(c.id, player.id);
  res.json({ session: serializeSession(session), progress: serializeProgress(progress), ...sessionExtras(c, { session, progress }) });
}));

// Notes / draft save
router.post("/cases/:slug/progress", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const c = openCaseOrThrow(String(req.params.slug ?? ''));
  const sp = getOrCreateSession(c.id, player.id);
  const body = req.body ?? {};
  const patch: any = {};
  if (typeof body.notes === "string") patch.notes = body.notes.slice(0, 20000);
  if (Array.isArray(body.pinned_items)) patch.pinned_items = body.pinned_items.map(String).slice(0, 200);
  if (typeof body.selected_suspect === "string") patch.selected_suspect = body.selected_suspect;
  if (body.verdict_draft && typeof body.verdict_draft === "object") {
    const existingDraft = parseJson<Record<string, any>>(sp.progress.verdict_draft, {});
    const incoming = body.verdict_draft as Record<string, any>;
    // Preserve server-managed gate state
    patch.verdict_draft = { ...existingDraft, ...incoming, gates: existingDraft.gates ?? incoming.gates };
  }
  if (typeof body.phase === "string" && ["briefing","investigation","deduction","verdict"].includes(body.phase)) patch.phase = body.phase;
  if (typeof body.current_chapter === "number" && Number.isInteger(body.current_chapter)) {
    const orders = (c.chapters ?? []).map(ch => ch.order);
    patch.current_chapter = orders.includes(body.current_chapter) ? body.current_chapter : (orders[0] ?? 1);
  }
  saveProgress(sp.session.id, patch);
  const fresh = getSessionByCaseAndPlayer(c.id, player.id)!;
  res.json({ session: serializeSession(fresh.session), progress: serializeProgress(fresh.progress) });
}));

// Chapter gate: check question answer (server-side, does NOT reveal correct option)
router.post("/cases/:slug/check-question", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const c = openCaseOrThrow(String(req.params.slug ?? ''));
  const chapterId = String(req.body?.chapterId ?? "");
  const questionId = String(req.body?.questionId ?? "");
  const optionId = String(req.body?.optionId ?? "");
  const result = checkChapterQuestion(c, chapterId, questionId, optionId);
  if (!result.ok) throw badRequest("Câu hỏi hoặc lựa chọn không hợp lệ.");
  // Persist pass state in progress.verdict_draft.gates (no schema change)
  const sp = getOrCreateSession(c.id, player.id);
  const prog = serializeProgress(sp.progress);
  const draft = (prog.verdict_draft && typeof prog.verdict_draft === 'object') ? { ...(prog.verdict_draft as any) } : {};
  const gates = (draft.gates && typeof draft.gates === 'object') ? { ...draft.gates } : {};
  const cg = (gates[chapterId] && typeof gates[chapterId] === 'object') ? { ...gates[chapterId] } : {};
  const q = (cg.questions && typeof cg.questions === 'object') ? { ...cg.questions } : {};
  q[questionId] = { correct: result.correct, answeredOptionId: optionId, at: Date.now() };
  cg.questions = q;
  gates[chapterId] = cg;
  draft.gates = gates;
  saveProgress(sp.session.id, { verdict_draft: draft });
  res.json({ correct: result.correct, chapterId, questionId });
}));

// Chapter gate: câu hỏi điều tra theo chặng (5 dạng). Chấm server-side, trừ đúng penalty khi sai.
router.post("/cases/:slug/check-task", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const c = openCaseOrThrow(String(req.params.slug ?? ''));
  const chapterId = String(req.body?.chapterId ?? '');
  const taskId = String(req.body?.taskId ?? '');
  const response = req.body?.response ?? {};
  const result = checkChapterTask(c, chapterId, taskId, response);
  if (!result.ok) {
    const msg =
      result.error === 'incomplete' ? 'Hãy hoàn thành tất cả lựa chọn trước khi trình.'
      : result.error === 'duplicate' ? 'Hai lựa chọn không được trùng nhau.'
      : result.error === 'duplicate_person' ? 'Không thể chọn hai lời khai của cùng một người.'
      : result.error === 'bad_option' ? 'Lựa chọn không hợp lệ.'
      : 'Không tìm thấy câu hỏi.';
    throw badRequest(msg);
  }
  const ch: any = (c.chapters ?? []).find((x: any) => x.id === chapterId);
  const task: any = ch?.gate?.task;
  const taskPenalty = Math.max(0, Number(task?.penalty) || 0);
  const sp = getOrCreateSession(c.id, player.id);
  const prog = serializeProgress(sp.progress);
  const draft = (prog.verdict_draft && typeof prog.verdict_draft === 'object') ? { ...(prog.verdict_draft as any) } : {};
  const gates = (draft.gates && typeof draft.gates === 'object') ? { ...draft.gates } : {};
  const cg = (gates[chapterId] && typeof gates[chapterId] === 'object') ? { ...gates[chapterId] } : {};
  const tasks = (cg.tasks && typeof cg.tasks === 'object') ? { ...cg.tasks } : {};
  const prev = (tasks[taskId] && typeof tasks[taskId] === 'object') ? { ...tasks[taskId] } : {};
  const alreadyPassed = !!prev.passed;
  const next = {
    ...prev,
    passed: alreadyPassed || result.correct,
    penalty: Math.max(0, Number(prev.penalty) || 0) + (alreadyPassed || result.correct ? 0 : taskPenalty),
    wrongAttempts: Math.max(0, Number(prev.wrongAttempts) || 0) + (alreadyPassed || result.correct ? 0 : 1),
    hintUsed: !!prev.hintUsed,
    at: Date.now(),
  };
  tasks[taskId] = next;
  cg.tasks = tasks;
  gates[chapterId] = cg;
  draft.gates = gates;
  saveProgress(sp.session.id, { verdict_draft: draft });
  const gatePenalty = sumGatePenalties(gates);
  const resCorrect = alreadyPassed ? true : result.correct;
  res.json({
    correct: resCorrect,
    passed: next.passed,
    alreadyPassed,
    chapterId,
    taskId,
    penalty: resCorrect ? 0 : taskPenalty,
    totalPenalty: next.penalty,
    gatePenalty,
    wrongAttempts: next.wrongAttempts,
  });
}));

// Chapter gate: mở manh mối cho câu hỏi điều tra. Trừ đúng penalty một lần duy nhất.
router.post("/cases/:slug/task-hint", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const c = openCaseOrThrow(String(req.params.slug ?? ''));
  const chapterId = String(req.body?.chapterId ?? '');
  const taskId = String(req.body?.taskId ?? '');
  const ch: any = (c.chapters ?? []).find((x: any) => x.id === chapterId);
  const task: any = ch?.gate?.task;
  if (!ch || !task || task.id !== taskId) throw badRequest('Không tìm thấy câu hỏi.');
  const hintText = typeof task.hint === 'string' ? task.hint.trim() : '';
  if (!hintText) throw badRequest('Câu hỏi này không có manh mối.');
  const taskPenalty = Math.max(0, Number(task.penalty) || 0);
  const sp = getOrCreateSession(c.id, player.id);
  const prog = serializeProgress(sp.progress);
  const draft = (prog.verdict_draft && typeof prog.verdict_draft === 'object') ? { ...(prog.verdict_draft as any) } : {};
  const gates = (draft.gates && typeof draft.gates === 'object') ? { ...draft.gates } : {};
  const cg = (gates[chapterId] && typeof gates[chapterId] === 'object') ? { ...gates[chapterId] } : {};
  const tasks = (cg.tasks && typeof cg.tasks === 'object') ? { ...cg.tasks } : {};
  const prev = (tasks[taskId] && typeof tasks[taskId] === 'object') ? { ...tasks[taskId] } : {};
  const charged = !prev.passed && !prev.hintUsed;
  const next = {
    ...prev,
    passed: !!prev.passed,
    penalty: Math.max(0, Number(prev.penalty) || 0) + (charged ? taskPenalty : 0),
    wrongAttempts: Math.max(0, Number(prev.wrongAttempts) || 0),
    hintUsed: true,
    at: Date.now(),
  };
  tasks[taskId] = next;
  cg.tasks = tasks;
  gates[chapterId] = cg;
  draft.gates = gates;
  saveProgress(sp.session.id, { verdict_draft: draft });
  res.json({
    hint: hintText,
    charged,
    penalty: charged ? taskPenalty : 0,
    totalPenalty: next.penalty,
    gatePenalty: sumGatePenalties(gates),
  });
}));

// Chapter gate status (server-side, based on real progress)
router.get("/cases/:slug/gate-status", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const c = getCaseBySlug(String(req.params.slug ?? ''));
  if (!c || c.status !== "published") throw notFound("Không tìm thấy vụ án.");
  if (isCaseSealed(c)) { res.json({ gates: {}, locked: true }); return; }
  const chapterId = typeof req.query.chapterId === "string" ? req.query.chapterId : "";
  const sp = getSessionByCaseAndPlayer(c.id, player.id);
  const prog = sp ? serializeProgress(sp.progress) : null;
  const draft = prog && prog.verdict_draft && typeof prog.verdict_draft === 'object' ? (prog.verdict_draft as any) : {};
  const gates = draft.gates && typeof draft.gates === 'object' ? draft.gates : {};
  const hintsUsed: string[] = sp ? (Array.isArray(sp.session.hints_used) ? sp.session.hints_used : parseJson<string[]>(sp.session.hints_used, [])) : [];
  const gatePenaltyTotal = sumGatePenalties(gates);
  const liveScore = prog
    ? computeLiveScore(c, {
        collected_evidence: prog.collected_evidence as string[],
        board_links: prog.board_links as any[],
        timeline_order: prog.timeline_order as string[],
      }, hintsUsed, gatePenaltyTotal)
    : { total: 0, breakdown: { evidence: 0, contradictions: 0, deduction: 0, hintPenalty: 0, gatePenalty: 0 } };

  const computeOne = (chId: string) => {
    const base = prog ? getChapterGateStatus(c, chId, { opened_documents: prog.opened_documents as string[], board_links: prog.board_links as any[] }) : { ok: false as const, error: 'not_found' as const };
    if (!base.ok) return { chapterId: chId, found: false, passed: false };
    const ch: any = (c.chapters ?? []).find((x: any) => x.id === chId);
    const qId = ch?.gate?.question?.id;
    const qState = qId ? gates?.[chId]?.questions?.[qId] : null;
    const questionCorrect = qId ? !!qState?.correct : true;
    const questionAnswered = qId ? !!qState : false;
    const aId = ch?.gate?.assessment?.id;
    const aState = aId ? gates?.[chId]?.assessments?.[aId] : null;
    const assessmentCorrect = aId ? !!aState?.correct : true;
    const assessmentAnswered = aId ? !!aState : false;
    const assessmentRequired = !!aId;
    const tId = ch?.gate?.task?.id;
    const tState = tId ? gates?.[chId]?.tasks?.[tId] : null;
    const taskRequired = !!tId;
    const taskPassed = tId ? !!tState?.passed : true;
    const taskPenalty = tId ? Math.max(0, Number(tState?.penalty) || 0) : 0;
    const taskHintUsed = tId ? !!tState?.hintUsed : false;
    const passed = base.passed && (!base.questionRequired || questionCorrect) && (!assessmentRequired || assessmentCorrect) && (!taskRequired || taskPassed);
    return { chapterId: chId, found: true, hasGate: base.hasGate, read: base.read, questionRequired: base.questionRequired, questionAnswered, questionCorrect, assessmentRequired, assessmentAnswered, assessmentCorrect, taskRequired, taskPassed, taskPenalty, taskHintUsed, linkRequired: base.linkRequired, link: base.link, passed };
  };

  if (chapterId) {
    return res.json({ gate: computeOne(chapterId), score: liveScore.total, scoreBreakdown: liveScore.breakdown });
  }
  const all: Record<string, any> = {};
  for (const ch of (c.chapters ?? [])) all[(ch as any).id] = computeOne((ch as any).id);
  res.json({ gates: all, score: liveScore.total, scoreBreakdown: liveScore.breakdown });
}));

// Hint
router.post("/cases/:slug/hint", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const c = openCaseOrThrow(String(req.params.slug ?? ''));
  const hintId = String(req.body?.hintId ?? "");
  const hint = c.hints.find(h => h.id === hintId);
  if (!hint) throw badRequest("Gợi ý không hợp lệ.");
  const sp = getOrCreateSession(c.id, player.id);
  const used = Array.from(new Set([...parseJson<string[]>(sp.session.hints_used, []), hintId]));
  // Lưu hints_used trên session (saveProgress xử lý riêng trường này)
  saveProgress(sp.session.id, { hints_used: used } as any);
  // also need to persist on session.hints_used (saveProgress handles it)
  res.json({ hint: { id: hint.id, level: hint.level, text: hint.text, cost: hint.cost, chapter: hint.chapter ?? null }, hints_used: used, hints: getRevealedHints(c, used) });
}));

// Submit verdict
router.post("/cases/:slug/verdict", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const c = openCaseOrThrow(String(req.params.slug ?? ''));
  const schema = z.object({
    culpritId: z.string().min(1).max(64),
    motive: z.string().max(1000).default(""),
    method: z.string().max(1000).default(""),
    summary: z.string().max(5000).default(""),
    citedEvidenceIds: z.array(z.string().max(64)).max(300).default([]),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) throw badRequest("Dữ liệu kết luận không hợp lệ.");
  const sp = getOrCreateSession(c.id, player.id);
  const prog = serializeProgress(sp.progress);
  const session = sp.session;
  const hintsUsed = parseJson<string[]>(session.hints_used, []);
  // Chỉ tính trích dẫn cho chứng cứ người chơi thực sự đã thu thập.
  const collectedSet = new Set(prog.collected_evidence as string[]);
  const citedCollected = Array.from(new Set(parsed.data.citedEvidenceIds.filter(id => collectedSet.has(id))));
  const input = { ...parsed.data, citedEvidenceIds: citedCollected };
  const gatePenalty = sumGatePenalties((prog.verdict_draft as any)?.gates);
  const result = scoreVerdict(c, input, {
    collected_evidence: prog.collected_evidence as string[],
    board_links: prog.board_links as any[],
    timeline_order: prog.timeline_order as string[],
    hints_used: hintsUsed,
    gatePenalty,
  });
  const verdict = { ...input, submittedAt: Date.now() };
  completeSession(session.id, result.total, result, verdict);
  // Mở khóa thành tích dựa trên trạng thái đã ghi nhận (getPlayerStats đọc sau khi hoàn thành).
  const stats = getPlayerStats(player.id);
  if (stats.cases_completed >= 1) unlockAchievement(player.id, "first_case");
  if (stats.cases_completed >= 3) unlockAchievement(player.id, "three_cases");
  if (result.total >= result.maxTotal) unlockAchievement(player.id, "perfect_case");
  if (hintsUsed.length === 0) unlockAchievement(player.id, "no_hints");
  const critical = c.evidence.filter(e=>e.critical).map(e=>e.id);
  if (critical.length > 0 && critical.every(id => collectedSet.has(id))) unlockAchievement(player.id, "fast_mind");
  const newStats = getPlayerStats(player.id);

  res.json({
    result,
    solution: {
      culpritId: c.solution.culpritId,
      culpritName: c.solution.culpritName,
      motive: c.solution.motive,
      method: c.solution.method,
      summary: c.solution.summary,
      keyContradictions: c.solution.keyContradictions,
      evidenceExplanations: c.solution.evidenceExplanations,
      timelineExplanation: c.solution.timelineExplanation,
      timelineOrder: [...c.timeline].sort((a,b)=>a.order-b.order).map(t=>({ id:t.id, label:t.label, time:t.time })),
      evidenceCatalog: c.evidence.map(e => ({ id: e.id, label: e.label })),
    },
    playerStats: newStats,
  });
}));

// Return solution only if completed
router.get("/cases/:slug/solution", asyncHandler((req, res) => {
  ensureSeed();
  const player = needPlayer(req);
  const c = openCaseOrThrow(String(req.params.slug ?? ''));
  const sp = getSessionByCaseAndPlayer(c.id, player.id);
  if (!sp || sp.session.status !== "completed") throw badRequest("Bạn cần hoàn thành vụ án trước khi xem lời giải.");
  res.json({ solution: {
    culpritId: c.solution.culpritId, culpritName: c.solution.culpritName, motive: c.solution.motive, method: c.solution.method,
    summary: c.solution.summary, keyContradictions: c.solution.keyContradictions, evidenceExplanations: c.solution.evidenceExplanations,
    timelineExplanation: c.solution.timelineExplanation,
    timelineOrder: [...c.timeline].sort((a,b)=>a.order-b.order).map(t=>({ id:t.id, label:t.label, time:t.time })),
    evidenceCatalog: c.evidence.map(e => ({ id: e.id, label: e.label })),
  }, result: parseJson(sp.session.score_breakdown, {}), verdict: parseJson(sp.session.verdict, {}) });
}));

/** Dữ liệu ẩn chỉ trả cho những gì người chơi đã mở/hỏi trong phiên của chính họ. */
function sessionExtras(c: DetectiveCaseRecord, sp: { session: any; progress: any }) {
  const prog = serializeProgress(sp.progress);
  const hintsUsed = parseJson<string[]>(sp.session.hints_used, []);
  return {
    replies: getRevealedDialogueReplies(c, prog.asked_questions),
    documents: getOpenedDocumentContents(c, prog.opened_documents),
    hints: getRevealedHints(c, hintsUsed),
  };
}

function serializeSession(s: any) {
  return { ...s, score_breakdown: parseJson(s.score_breakdown, {}), verdict: parseJson(s.verdict, {}), hints_used: parseJson(s.hints_used, []) };
}
function serializeProgress(p: any) {
  return {
    ...p,
    collected_evidence: parseJson(p.collected_evidence, []),
    opened_documents: parseJson(p.opened_documents, []),
    asked_questions: parseJson(p.asked_questions, {}),
    board_links: parseJson(p.board_links, []),
    timeline_order: parseJson(p.timeline_order, []),
    board_notes: parseJson(p.board_notes, []),
    pinned_items: parseJson(p.pinned_items, []),
    verdict_draft: parseJson(p.verdict_draft, {}),
  };
}
function findOption(options: any[], id: string): any {
  for (const o of options) { if (o.id === id) return o; if (o.nextOptions) { const f = findOption(o.nextOptions, id); if (f) return f; } }
  return null;
}

export const detectiveRouter = router;

