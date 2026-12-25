import type { DetectiveCaseRecord } from "./types.js";
import { getCaseBySlug, getOrCreateSession, getSessionByCaseAndPlayer, saveProgress, completeSession, unlockAchievement, getPlayerStats } from "./store.js";
import { parseJson } from "../../db/index.js";

export interface PublicCaseListItem {
  id: string; slug: string; code: string; title: string; subtitle: string; description: string;
  cover_image: string; thumb_image: string; location: string; time_label: string;
  difficulty: string; duration_minutes: number; tags: string[]; status: string;
  is_daily: number; is_featured: number; sort_order: number;
  suspectCount: number; documentCount: number; chapterCount: number;
  unlock_at: number | null; sealed: boolean; playCount: number; completionCount: number;
}

export interface PublicEngagement { plays?: number; completions?: number }

/** Hồ sơ "niêm phong": đã xuất bản nhưng chưa tới giờ mở. */
export const isCaseSealed = (c: Pick<DetectiveCaseRecord, "unlock_at">, now = Date.now()): boolean =>
  typeof c.unlock_at === "number" && Number.isFinite(c.unlock_at) && c.unlock_at > now;

export const toPublicListItem = (c: DetectiveCaseRecord, stats?: PublicEngagement, now = Date.now()): PublicCaseListItem => ({
  id: c.id, slug: c.slug, code: c.code, title: c.title, subtitle: c.subtitle, description: c.description,
  cover_image: c.cover_image, thumb_image: c.thumb_image, location: c.location, time_label: c.time_label,
  difficulty: c.difficulty, duration_minutes: c.duration_minutes, tags: c.tags, status: c.status,
  is_daily: c.is_daily, is_featured: c.is_featured, sort_order: c.sort_order,
  suspectCount: c.suspects.length, documentCount: c.documents.length, chapterCount: c.chapters.length,
  unlock_at: c.unlock_at ?? null, sealed: isCaseSealed(c, now),
  playCount: stats?.plays ?? 0, completionCount: stats?.completions ?? 0,
});

/** Public case bundle: NO solution, NO verdict_rules, NO board rule explanations, NO timeline correct order, NO hidden hint text. */
export const toPublicCase = (c: DetectiveCaseRecord, opts: { stats?: PublicEngagement; now?: number; includeSealedContent?: boolean } = {}) => {
  const now = opts.now ?? Date.now();
  const sealed = isCaseSealed(c, now);
  const base = {
    id: c.id, slug: c.slug, code: c.code, title: c.title, subtitle: c.subtitle, description: c.description,
    cover_image: c.cover_image, thumb_image: c.thumb_image, location: c.location, time_label: c.time_label,
    difficulty: c.difficulty, duration_minutes: c.duration_minutes, tags: c.tags, status: c.status,
    is_daily: c.is_daily, is_featured: c.is_featured,
    unlock_at: c.unlock_at ?? null, sealed, playCount: opts.stats?.plays ?? 0, completionCount: opts.stats?.completions ?? 0,
  };
  // Hồ sơ đang niêm phong chỉ trả metadata công khai, không lộ briefing, nạn nhân, nghi phạm hay tài liệu.
  if (sealed && !opts.includeSealedContent) return { ...base, locked: true };
  return {
    ...base,
    locked: false,
    briefing: c.briefing, victim: c.victim,
    flowVersion: (c as any).flowVersion === 2 || c.chapters?.some((ch: any) => !!ch.unlocks) ? 2 : 1,
    // Flow v2: đoạn mở đầu + menu vụ án (nội dung công khai, khai theo từng vụ; thiếu thì null).
    intro: c.intro ? {
      sceneLabel: c.intro.sceneLabel ?? null,
      backgroundImage: c.intro.backgroundImage ?? null,
      audioUrl: c.intro.audioUrl ?? null,
      audioDurationSeconds: c.intro.audioDurationSeconds ?? null,
      skipLabel: c.intro.skipLabel ?? null,
      startLabel: c.intro.startLabel ?? null,
      lineDurationSeconds: c.intro.lineDurationSeconds ?? null,
      lines: (c.intro.lines ?? []).map((l) => ({
        speaker: l.speaker,
        role: l.role ?? null,
        avatar: l.avatar ?? null,
        text: l.text,
        durationSeconds: l.durationSeconds ?? null,
      })),
    } : null,
    menu: c.menu ? {
      coverImage: c.menu.coverImage ?? null,
      title: c.menu.title ?? null,
      tagline: c.menu.tagline ?? null,
      startLabel: c.menu.startLabel ?? null,
      continueLabel: c.menu.continueLabel ?? null,
      restartLabel: c.menu.restartLabel ?? null,
      replayIntroLabel: c.menu.replayIntroLabel ?? null,
      exitLabel: c.menu.exitLabel ?? null,
      restartConfirm: c.menu.restartConfirm ?? null,
      guide: c.menu.guide ? { title: c.menu.guide.title ?? null, steps: c.menu.guide.steps ?? [] } : null,
    } : null,
    chapters: c.chapters.map((ch: any) => ({
      id: ch.id,
      order: ch.order,
      title: ch.title,
      objective: ch.objective,
      unlockNote: ch.unlockNote ?? null,
      unlocks: ch.unlocks ?? null,
      fileBundles: (ch.fileBundles ?? []).map((b: any) => ({ id: b.id, code: b.code ?? null, label: b.label, docIds: b.docIds ?? [] })),
      briefingLine: ch.briefingLine ? { speaker: ch.briefingLine.speaker, role: ch.briefingLine.role ?? null, avatar: ch.briefingLine.avatar ?? null, text: ch.briefingLine.text } : null,
      transition: ch.transition ? {
        title: ch.transition.title ?? null,
        narrative: ch.transition.narrative ?? null,
        backgroundImage: ch.transition.backgroundImage ?? null,
        buttonLabel: ch.transition.buttonLabel ?? null,
      } : null,
      gate: ch.gate ? {
        readDocIds: ch.gate.readDocIds ?? ch.unlocks?.docIds ?? [],
        hasQuestion: !!ch.gate.question,
        question: ch.gate.question ? { id: ch.gate.question.id, prompt: ch.gate.question.prompt, options: (ch.gate.question.options ?? []).map((o: any) => ({ id: o.id, label: o.label })) } : null,
        requiredLinkRuleIds: ch.gate.requiredLinkRuleIds ?? [],
        hasAssessment: !!ch.gate.assessment,
        assessment: ch.gate.assessment ? { id: ch.gate.assessment.id, prompt: ch.gate.assessment.prompt ?? null, items: (ch.gate.assessment.items ?? []).map((it: any) => ({ id: it.id, statement: it.statement })) } : null,
        hasTask: !!ch.gate.task,
        task: publicGateTask(ch.gate.task),
      } : null,
    })),
    suspects: c.suspects.map(s => ({ id:s.id, name:s.name, age:s.age, role:s.role, avatar:s.avatar, bio:s.bio, alibi:s.alibi, motive:s.motive ?? "", traits:s.traits ?? [] })),
    // Chỉ trả metadata tài liệu; nội dung (content/pages) chỉ được trả khi người chơi mở tài liệu.
    documents: c.documents.map(d => ({
      id: d.id, title: d.title, type: d.type, chapter: d.chapter, description: d.description ?? "", image: d.image ?? "", images: d.images ?? undefined, tags: d.tags ?? [],
      code: d.code ?? null,
      template: d.template ?? null,
      declarantId: d.declarantId ?? null,
      audioUrl: d.audioUrl ?? null,
      audioDurationSeconds: d.audioDurationSeconds ?? null,
      newspaper: d.newspaper ?? null,
    })),
    // evidence definitions are NOT listed publicly; they are revealed when opening docs / asking questions
    // but we do need evidence metadata for collected ones. We'll provide endpoint to resolve collected ids.
    dialogues: Object.fromEntries(Object.entries(c.dialogues).map(([k, node]) => [k, {
      suspectId: node.suspectId,
      intro: node.intro,
      options: mapOptionsPublic(node.options),
    }])),
    timeline: seededShuffle(c.timeline.map(t => ({ id: t.id, label: t.label, time: t.time, detail: t.detail ?? "" })), c.id), // no "order", shuffled
    hintCatalog: c.hints.map(h => ({ id: h.id, level: h.level, cost: h.cost, chapter: h.chapter ?? null })),
    scoring: c.scoring,
    totals: { evidence: c.evidence.length, documents: c.documents.length, suspects: c.suspects.length, chapters: c.chapters.length },
  };
};

/**
 * Bản public của gate.task: tuyệt đối không gồm `hint` và `answer`.
 * `hasHint` cho client biết có nút mở manh mối hay không.
 */
function publicGateTask(task: any) {
  if (!task || typeof task !== 'object') return null;
  return {
    id: task.id,
    type: task.type,
    stage: task.stage ?? null,
    speaker: task.speaker ?? null,
    speakerRole: task.speakerRole ?? null,
    title: task.title,
    subtitle: task.subtitle ?? null,
    penalty: Number.isFinite(Number(task.penalty)) ? Math.max(0, Number(task.penalty)) : 0,
    hasHint: typeof task.hint === 'string' && task.hint.trim().length > 0,
    badge: task.badge ?? null,
    options: (Array.isArray(task.options) ? task.options : []).map((o: any) => ({
      id: o.id,
      label: o.label ?? '',
      image: o.image ?? null,
      description: o.description ?? null,
      personId: o.personId ?? null,
      personName: o.personName ?? null,
      role: o.role ?? null,
      avatar: o.avatar ?? null,
      docId: o.docId ?? null,
      code: o.code ?? null,
    })),
  };
}

function mapOptionsPublic(options: any[]): any[] {
  return options.map(o => ({
    id: o.id, label: o.label,
    // response / revealNote / revealEvidenceIds là nội dung ẩn: chỉ trả về sau khi người chơi hỏi.
    nextOptions: o.nextOptions ? mapOptionsPublic(o.nextOptions) : undefined,
  }));
}

/** Nội dung các tài liệu người chơi đã mở (không lộ tài liệu chưa mở). */
export const getOpenedDocumentContents = (c: DetectiveCaseRecord, openedIds: string[]) => {
  const set = new Set(openedIds);
  return c.documents.filter(d => set.has(d.id)).map(d => ({ id: d.id, title: d.title, content: d.content, pages: d.pages ?? null }));
};

/** Điểm hiện tại (server-side): bằng chứng + liên kết đúng + dòng thời gian − chi phí gợi ý. Không gồm phần kết luận cuối. */
export const computeLiveScore = (
  c: DetectiveCaseRecord,
  progress: { collected_evidence: string[]; board_links: Array<{ a: string; b: string; ok: boolean; ruleId?: string }>; timeline_order: string[] },
  hintsUsed: string[],
  gatePenalty = 0,
) => {
  const scoring = c.scoring;
  const totalEvidence = c.evidence.length || 1;
  const critical = c.evidence.filter(e => e.critical).map(e => e.id);
  const collected = new Set(progress.collected_evidence ?? []);
  const collectedCount = (progress.collected_evidence ?? []).filter(id => c.evidence.some(e => e.id === id)).length;
  const criticalFound = critical.filter(id => collected.has(id)).length;
  const criticalRatio = critical.length ? criticalFound / critical.length : 1;
  const evidenceScore = Math.round(scoring.evidence * (0.6 * (collectedCount / totalEvidence) + 0.4 * criticalRatio));

  const validLinks = (progress.board_links ?? []).filter(l => l.ok);
  const boardRulesTotal = c.board_rules.length || 1;
  const foundRuleIds = new Set(validLinks.map(l => l.ruleId).filter(Boolean));
  const contradictionScore = Math.round(scoring.contradictions * clamp(foundRuleIds.size / boardRulesTotal, 0, 1));

  const timelineCheck = checkTimeline(c, progress.timeline_order ?? []);
  const deductionScore = Math.round(scoring.deduction * (timelineCheck.total ? timelineCheck.correctCount / timelineCheck.total : 0));

  const hintPenalty = (hintsUsed ?? []).reduce((sum, hid) => {
    const h = c.hints.find(x => x.id === hid);
    return sum + (h?.cost ?? scoring.hintPenaltyPerUse ?? 20);
  }, 0);

  const taskPenalty = Math.max(0, Number(gatePenalty) || 0);
  const total = clamp(evidenceScore + contradictionScore + deductionScore - hintPenalty - taskPenalty, 0, scoring.total);
  return {
    total,
    breakdown: { evidence: evidenceScore, contradictions: contradictionScore, deduction: deductionScore, hintPenalty, gatePenalty: taskPenalty },
  };
};

/** Tổng điểm phạt của các câu hỏi điều tra đã ghi nhận trong verdict_draft.gates. */
export const sumGatePenalties = (gates: Record<string, any> | null | undefined): number => {
  let total = 0;
  for (const cg of Object.values(gates ?? {})) {
    const tasks = (cg as any)?.tasks;
    if (!tasks || typeof tasks !== 'object') continue;
    for (const st of Object.values(tasks)) total += Math.max(0, Number((st as any)?.penalty) || 0);
  }
  return total;
};

/** Câu trả lời thẩm vấn của các câu hỏi đã hỏi (không lộ câu trả lời chưa hỏi). */
export const getRevealedDialogueReplies = (c: DetectiveCaseRecord, asked: Record<string, string[]>) => {
  const out: Record<string, Record<string, { response: string; revealNote: string | null }>> = {};
  for (const [suspectId, optionIds] of Object.entries(asked ?? {})) {
    const node = c.dialogues[suspectId];
    if (!node || !Array.isArray(optionIds)) continue;
    const wanted = new Set(optionIds);
    const replies: Record<string, { response: string; revealNote: string | null }> = {};
    const walk = (options: any[]) => {
      for (const o of options ?? []) {
        if (wanted.has(o.id)) replies[o.id] = { response: o.response, revealNote: o.revealNote ?? null };
        if (o.nextOptions) walk(o.nextOptions);
      }
    };
    walk(node.options ?? []);
    if (Object.keys(replies).length) out[suspectId] = replies;
  }
  return out;
};

/** Nội dung các gợi ý đã mở (gợi ý chưa mở chỉ lộ id/cấp/giá). */
export const getRevealedHints = (c: DetectiveCaseRecord, hintIds: string[]) => {
  const set = new Set(hintIds ?? []);
  return c.hints.filter(h => set.has(h.id)).map(h => ({ id: h.id, level: h.level, text: h.text, cost: h.cost, chapter: h.chapter ?? null }));
};

export const getPublicEvidenceForDoc = (c: DetectiveCaseRecord, docId: string) => {
  const doc = c.documents.find(d => d.id === docId);
  if (!doc) return [];
  const ids = new Set(doc.evidenceIds ?? []);
  return c.evidence.filter(e => ids.has(e.id)).map(e => ({ id: e.id, label: e.label, description: e.description, icon: e.icon ?? "file", sourceDocId: e.sourceDocId ?? docId, chapter: e.chapter }));
};

export const getPublicEvidenceByIds = (c: DetectiveCaseRecord, ids: string[]) => {
  const set = new Set(ids);
  return c.evidence.filter(e => set.has(e.id)).map(e => ({ id: e.id, label: e.label, description: e.description, icon: e.icon ?? "file", sourceDocId: e.sourceDocId ?? "", chapter: e.chapter }));
};

export const getDialogueRevealEvidence = (c: DetectiveCaseRecord, suspectId: string, optionId: string) => {
  const node = c.dialogues[suspectId];
  if (!node) return [];
  const find = (opts: any[]): any => {
    for (const o of opts) { if (o.id === optionId) return o; if (o.nextOptions) { const f = find(o.nextOptions); if (f) return f; } }
    return null;
  };
  const opt = find(node.options ?? []);
  const ids: string[] = opt?.revealEvidenceIds ?? [];
  return getPublicEvidenceByIds(c, ids);
};

const normLoose = (v: string) => String(v || '').replace(/\r\n/g,'\n').replace(/\s+/g,' ').trim().toLowerCase();
export const resolveEvidenceFromSelection = (c: DetectiveCaseRecord, sel: { docId?: string; text?: string; lineText?: string }) => {
  const text = String(sel.text ?? sel.lineText ?? '').trim();
  const docId = String(sel.docId ?? '').trim();
  if (!text) return null;
  const nText = normLoose(text);
  for (const e of c.evidence ?? []) {
    const ex = String((e as any).sourceExcerpt ?? '').trim();
    if (!ex) continue;
    if (docId && e.sourceDocId && docId !== e.sourceDocId) continue;
    const nEx = normLoose(ex);
    if (!nEx) continue;
    if (nText === nEx || nText.includes(nEx) || nEx.includes(nText)) return e.id;
  }
  // fallback: if no excerpt matched, try exact line presence in doc but no evidence mapping
  return null;
};

export const checkBoardLink = (c: DetectiveCaseRecord, a: string, b: string) => {
  const rule = c.board_rules.find(r => (r.a === a && r.b === b) || (r.a === b && r.b === a));
  if (!rule) return { ok: false as const };
  return { ok: true as const, ruleId: rule.id, explanation: rule.explanation, unlockNote: rule.unlockNote ?? null, points: rule.points ?? 0 };
};

export const checkTimeline = (c: DetectiveCaseRecord, order: string[]) => {
  const correct = [...c.timeline].sort((x,y)=>x.order-y.order).map(t=>t.id);
  if (order.length !== correct.length) return { ok: false, correctCount: 0, total: correct.length, solved: false };
  let correctCount = 0;
  for (let i=0;i<correct.length;i++) if (order[i] === correct[i]) correctCount++;
  return { ok: true, correctCount, total: correct.length, solved: correctCount === correct.length, correctOrder: correctCount === correct.length ? correct : undefined };
};

const norm = (v: string) => v.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu,"").replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim();
const containsAny = (text: string, keywords: string[]) => {
  const n = norm(text);
  return keywords.some(k => n.includes(norm(k)));
};
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

const seededShuffle = <T,>(arr: T[], seed: string): T[] => {
  const out = [...arr];
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const rand = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = out[i]!;
    out[i] = out[j]!;
    out[j] = tmp;
  }
  return out;
};

export const checkChapterAssessment = (
  c: DetectiveCaseRecord,
  chapterId: string,
  assessmentId: string,
  answers: Array<{ itemId: string; value: string }>,
) => {
  const ch: any = (c.chapters ?? []).find((x: any) => x.id === chapterId);
  const a = ch?.gate?.assessment;
  if (!ch || !a || a.id !== assessmentId) return { ok: false as const, error: 'not_found' as const };
  const items = Array.isArray(a.items) ? a.items : [];
  if (items.length === 0) return { ok: false as const, error: 'not_found' as const };
  const map = new Map<string, string>();
  for (const ans of answers || []) {
    if (ans && typeof ans.itemId === 'string' && typeof ans.value === 'string') map.set(ans.itemId, ans.value);
  }
  for (const it of items) {
    const v = map.get(it.id);
    if (v !== 'true' && v !== 'false' && v !== 'unknown') return { ok: false as const, error: 'incomplete' as const };
    if (v !== it.correct) return { ok: true as const, correct: false as const };
  }
  return { ok: true as const, correct: true as const };
};

export const checkChapterQuestion = (c: DetectiveCaseRecord, chapterId: string, questionId: string, optionId: string) => {
  const ch = (c.chapters ?? []).find((x: any) => x.id === chapterId) as any;
  if (!ch || !ch.gate?.question) return { ok: false as const, error: 'not_found' as const };
  const q = ch.gate.question;
  if (q.id !== questionId) return { ok: false as const, error: 'not_found' as const };
  const exists = (q.options ?? []).some((o: any) => o.id === optionId);
  if (!exists) return { ok: false as const, error: 'bad_option' as const };
  const correct = q.correctOptionId === optionId;
  return { ok: true as const, correct };
};

const TASK_STAMP_VERDICTS = new Set(['proven', 'refuted', 'unknown']);

const normalizePair = (ids: unknown): [string, string] | null => {
  if (!Array.isArray(ids) || ids.length !== 2) return null;
  if (typeof ids[0] !== 'string' || typeof ids[1] !== 'string') return null;
  return ids[0] < ids[1] ? [ids[0], ids[1]] : [ids[1], ids[0]];
};

const pairMatchesAnswer = (answer: unknown, ids: unknown): boolean => {
  const got = normalizePair(ids);
  if (!got) return false;
  const raw = Array.isArray(answer) ? answer : [];
  const acceptedPairs: unknown[] = Array.isArray(raw[0]) ? raw : [raw];
  return acceptedPairs.some((pair) => {
    const want = normalizePair(pair);
    return !!want && want[0] === got[0] && want[1] === got[1];
  });
};

/**
 * Chấm câu hỏi điều tra theo chặng (5 dạng). Chỉ trả về đúng/sai, không lộ đáp án.
 * `response`:
 * - audit_stamps: { verdicts: Record<optionId, 'proven'|'refuted'|'unknown'> }
 * - suspect_lineup | mcq: { optionId: string }
 * - two_testimonies | contradiction_pair: { optionIds: [string, string] }
 */
export const checkChapterTask = (c: DetectiveCaseRecord, chapterId: string, taskId: string, response: any) => {
  const ch = (c.chapters ?? []).find((x: any) => x.id === chapterId) as any;
  const task = ch?.gate?.task;
  if (!ch || !task || task.id !== taskId) return { ok: false as const, error: 'not_found' as const };
  const options: any[] = Array.isArray(task.options) ? task.options : [];
  const resp = response && typeof response === 'object' ? response : {};

  if (task.type === 'audit_stamps') {
    const verdicts = resp.verdicts;
    if (!verdicts || typeof verdicts !== 'object' || Array.isArray(verdicts)) return { ok: false as const, error: 'incomplete' as const };
    const answers = task.answer && typeof task.answer === 'object' ? task.answer : {};
    for (const opt of options) {
      const v = verdicts[opt.id];
      if (typeof v !== 'string' || !TASK_STAMP_VERDICTS.has(v)) return { ok: false as const, error: 'incomplete' as const };
    }
    for (const key of Object.keys(verdicts)) {
      if (!options.some((o) => o.id === key)) return { ok: false as const, error: 'bad_option' as const };
    }
    const correct = options.every((o) => verdicts[o.id] === answers[o.id]);
    return { ok: true as const, correct };
  }

  if (task.type === 'suspect_lineup' || task.type === 'mcq') {
    const optionId = typeof resp.optionId === 'string' ? resp.optionId : '';
    if (!options.some((o) => o.id === optionId)) return { ok: false as const, error: 'bad_option' as const };
    const accepted = Array.isArray(task.answer) ? task.answer : [task.answer];
    return { ok: true as const, correct: accepted.includes(optionId) };
  }

  if (task.type === 'two_testimonies' || task.type === 'contradiction_pair') {
    const ids = resp.optionIds;
    if (!Array.isArray(ids) || ids.length !== 2 || ids.some((x: any) => typeof x !== 'string')) {
      return { ok: false as const, error: 'incomplete' as const };
    }
    const [a, b] = ids as [string, string];
    if (a === b) return { ok: false as const, error: 'duplicate' as const };
    for (const id of [a, b]) {
      if (!options.some((o) => o.id === id)) return { ok: false as const, error: 'bad_option' as const };
    }
    if (task.type === 'two_testimonies') {
      const picked = options.filter((o) => o.id === a || o.id === b);
      const personOf = (o: any) => String(o.personId ?? o.personName ?? o.id);
      if (picked.length === 2 && personOf(picked[0]) === personOf(picked[1])) {
        return { ok: false as const, error: 'duplicate_person' as const };
      }
    }
    return { ok: true as const, correct: pairMatchesAnswer(task.answer, ids) };
  }

  return { ok: false as const, error: 'not_found' as const };
};

export const getChapterGateStatus = (c: DetectiveCaseRecord, chapterId: string, progress: { opened_documents: string[]; board_links: Array<{a:string;b:string;ok:boolean;ruleId?:string}> }) => {
  const ch = (c.chapters ?? []).find((x: any) => x.id === chapterId) as any;
  if (!ch) return { ok: false as const, error: 'not_found' as const };
  const gate = ch.gate;
  if (!gate) return { ok: true as const, passed: true, hasGate: false, read: true, question: true, link: true };
  const readIds: string[] = gate.readDocIds ?? ch.unlocks?.docIds ?? [];
  const opened = new Set(progress.opened_documents ?? []);
  const read = readIds.every((id) => opened.has(id));
  const questionRequired = !!gate.question;
  const assessmentRequired = !!gate.assessment;
  const taskRequired = !!gate.task;
  // question/assessment/task correctness checked by endpoints; status only reports requirement
  const requiredRuleIds: string[] = gate.requiredLinkRuleIds ?? [];
  const okRuleIds = new Set((progress.board_links ?? []).filter((l) => l.ok && l.ruleId).map((l) => l.ruleId as string));
  const link = requiredRuleIds.length === 0 ? true : requiredRuleIds.some((rid) => okRuleIds.has(rid));
  return { ok: true as const, hasGate: true, read, questionRequired, assessmentRequired, taskRequired, linkRequired: requiredRuleIds.length > 0, link, passed: read && (!requiredRuleIds.length ? true : link) /* question/assessment/task handled separately */ };
};

export interface VerdictInput {
  culpritId: string;
  motive: string;
  method: string;
  summary: string;
  citedEvidenceIds: string[];
  confidence?: number;
}

export const scoreVerdict = (c: DetectiveCaseRecord, input: VerdictInput, progress: { collected_evidence: string[]; board_links: Array<{a:string;b:string;ok:boolean;ruleId?:string}>; timeline_order: string[]; hints_used: string[]; gatePenalty?: number }) => {
  const rules = c.verdict_rules;
  const scoring = c.scoring;
  const totalEvidence = c.evidence.length || 1;
  const critical = c.evidence.filter(e => e.critical).map(e=>e.id);
  const collected = new Set(progress.collected_evidence);

  // Evidence score
  const collectedCount = progress.collected_evidence.filter(id => c.evidence.some(e=>e.id===id)).length;
  const evidenceRatio = collectedCount / totalEvidence;
  const criticalFound = critical.filter(id => collected.has(id)).length;
  const criticalRatio = critical.length ? criticalFound / critical.length : 1;
  const evidenceScore = Math.round(scoring.evidence * (0.6 * evidenceRatio + 0.4 * criticalRatio));

  // Contradictions / board
  const validLinks = progress.board_links.filter(l => l.ok);
  const boardRulesTotal = c.board_rules.length || 1;
  const foundRuleIds = new Set(validLinks.map(l => l.ruleId).filter(Boolean));
  const contradictionScore = Math.round(scoring.contradictions * clamp(foundRuleIds.size / boardRulesTotal, 0, 1));

  // Deduction (timeline)
  const timelineCheck = checkTimeline(c, progress.timeline_order);
  const deductionScore = Math.round(scoring.deduction * (timelineCheck.total ? timelineCheck.correctCount / timelineCheck.total : 0));

  // Verdict
  const culpritCorrect = input.culpritId === rules.culpritId || (rules.acceptedCulpritIds ?? []).includes(input.culpritId);
  const cited = new Set(input.citedEvidenceIds || []);
  const requiredCited = rules.requiredEvidenceIds.filter(id => cited.has(id)).length;
  const requiredRatio = rules.requiredEvidenceIds.length ? requiredCited / rules.requiredEvidenceIds.length : 1;
  const verdictScore = culpritCorrect ? Math.round(scoring.verdict * (0.5 + 0.5 * requiredRatio)) : Math.round(scoring.verdict * 0.1 * requiredRatio);

  // Method/motive explanation
  const motiveOk = containsAny(input.motive || "", rules.motiveKeywords || []);
  const methodOk = containsAny(input.method || "", rules.methodKeywords || []);
  const summaryLen = (input.summary || "").trim().length;
  let methodScore = 0;
  if (culpritCorrect) {
    methodScore += motiveOk ? scoring.method * 0.45 : 0;
    methodScore += methodOk ? scoring.method * 0.45 : 0;
    methodScore += summaryLen >= 40 ? scoring.method * 0.1 : summaryLen >= 15 ? scoring.method * 0.05 : 0;
  } else {
    methodScore += motiveOk ? scoring.method * 0.1 : 0;
    methodScore += methodOk ? scoring.method * 0.1 : 0;
  }
  methodScore = Math.round(methodScore);

  // Hints penalty
  const hintPenalty = progress.hints_used.reduce((sum, hid) => {
    const h = c.hints.find(x => x.id === hid);
    return sum + (h?.cost ?? scoring.hintPenaltyPerUse ?? 20);
  }, 0);

  const gatePenalty = Math.max(0, Number(progress.gatePenalty) || 0);
  const raw = evidenceScore + contradictionScore + deductionScore + verdictScore + methodScore;
  const total = clamp(raw - hintPenalty - gatePenalty, 0, scoring.total);

  // Xếp hạng theo tỉ lệ điểm tối đa của từng vụ (có vụ thang 1000, có vụ thang 100).
  const ratio = scoring.total > 0 ? total / scoring.total : 0;
  const rank = ratio >= 0.9 ? "S" : ratio >= 0.75 ? "A" : ratio >= 0.6 ? "B" : ratio >= 0.4 ? "C" : "D";
  const rankLabel = ratio >= 0.9 ? "Bậc thầy phá án" : ratio >= 0.75 ? "Thám tử sắc bén" : ratio >= 0.6 ? "Điều tra viên vững vàng" : ratio >= 0.4 ? "Tân binh tiềm năng" : "Cần rà soát lại hồ sơ";

  return {
    total,
    maxTotal: scoring.total,
    rank,
    rankLabel,
    culpritCorrect,
    breakdown: {
      evidence: { score: evidenceScore, max: scoring.evidence, collected: collectedCount, total: c.evidence.length, criticalFound, criticalTotal: critical.length },
      contradictions: { score: contradictionScore, max: scoring.contradictions, found: foundRuleIds.size, total: c.board_rules.length },
      deduction: { score: deductionScore, max: scoring.deduction, correct: timelineCheck.correctCount, total: timelineCheck.total },
      verdict: { score: verdictScore, max: scoring.verdict, culpritCorrect, requiredCited, requiredTotal: rules.requiredEvidenceIds.length },
      method: { score: methodScore, max: scoring.method, motiveOk, methodOk },
      hintPenalty,
      gatePenalty,
    },
  };
};

export const applyAchievements = (playerId: string, caseId: string) => {
  const stats = getPlayerStats(playerId);
  const unlocked: string[] = [];
  const maybe = (id: string, cond: boolean) => { if (cond) { unlockAchievement(playerId, id); unlocked.push(id); } };
  maybe("first_case", stats.cases_completed >= 1);
  maybe("three_cases", stats.cases_completed >= 3);
  return unlocked;
};
