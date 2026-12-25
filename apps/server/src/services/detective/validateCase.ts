import type { DetectiveCaseRecord } from "./types.js";

export class DetectiveCaseValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Detective case validation failed:\n- ${issues.join("\n- ")}`);
    this.name = "DetectiveCaseValidationError";
  }
}

const isNonEmpty = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

const DOC_TEMPLATES = new Set(["a4", "a4-statement", "photo", "chat", "receipt", "newspaper", "handwriting", "audio"]);

export function validateDetectiveCase(c: DetectiveCaseRecord): string[] {
  const issues: string[] = [];
  const ctx = `${c.code || c.id || "case"}`;

  const docIds = new Set((c.documents ?? []).map((d) => d.id));
  const suspectIds = new Set((c.suspects ?? []).map((s) => s.id));
  const evidenceIds = new Set((c.evidence ?? []).map((e) => e.id));
  const ruleIds = new Set((c.board_rules ?? []).map((r) => r.id));
  const chapterIds = new Set((c.chapters ?? []).map((ch) => ch.id));

  if (!isNonEmpty(c.id)) issues.push(`${ctx}: missing id`);
  if (!isNonEmpty(c.slug)) issues.push(`${ctx}: missing slug`);
  if (!isNonEmpty(c.title)) issues.push(`${ctx}: missing title`);
  if (!Array.isArray(c.chapters) || c.chapters.length === 0) issues.push(`${ctx}: chapters is required`);
  if (!Array.isArray(c.documents)) issues.push(`${ctx}: documents is required`);
  if (!Array.isArray(c.suspects)) issues.push(`${ctx}: suspects is required`);
  if (!Array.isArray(c.evidence)) issues.push(`${ctx}: evidence is required`);

  for (const d of c.documents ?? []) {
    if (!isNonEmpty(d.id)) issues.push(`${ctx}: document missing id`);
    if (!isNonEmpty(d.title)) issues.push(`${ctx}: document ${d.id} missing title`);
    if (!isNonEmpty(d.type)) issues.push(`${ctx}: document ${d.id} missing type`);
    if (!isNonEmpty(d.content)) issues.push(`${ctx}: document ${d.id} missing content`);
    if (typeof d.chapter !== "number" || d.chapter < 1) issues.push(`${ctx}: document ${d.id} has invalid chapter`);
    for (const eid of d.evidenceIds ?? []) {
      if (!evidenceIds.has(eid)) issues.push(`${ctx}: document ${d.id} references missing evidence ${eid}`);
    }
    if (d.code !== undefined && typeof d.code !== "string") issues.push(`${ctx}: document ${d.id} code must be a string`);
    if (d.template !== undefined && !DOC_TEMPLATES.has(d.template)) issues.push(`${ctx}: document ${d.id} has unknown template ${String(d.template)}`);
    if (d.declarantId !== undefined && d.declarantId !== null) {
      if (!isNonEmpty(d.declarantId)) issues.push(`${ctx}: document ${d.id} declarantId must be a non-empty string`);
      else if (!suspectIds.has(d.declarantId)) issues.push(`${ctx}: document ${d.id} references missing declarant ${d.declarantId}`);
    }
    if (d.audioUrl !== undefined && typeof d.audioUrl !== "string") issues.push(`${ctx}: document ${d.id} audioUrl must be a string`);
    if (d.audioDurationSeconds !== undefined && (typeof d.audioDurationSeconds !== "number" || !Number.isFinite(d.audioDurationSeconds) || d.audioDurationSeconds <= 0)) {
      issues.push(`${ctx}: document ${d.id} audioDurationSeconds must be a positive number`);
    }
    if (d.pages !== undefined) {
      if (!Array.isArray(d.pages) || d.pages.some((p) => typeof p !== "string")) issues.push(`${ctx}: document ${d.id} pages must be an array of strings`);
    }
    if (d.newspaper !== undefined) {
      if (!d.newspaper || typeof d.newspaper !== "object" || Array.isArray(d.newspaper)) issues.push(`${ctx}: document ${d.id} newspaper must be an object`);
      else {
        for (const k of ["masthead", "issue", "headline", "subhead", "byline", "dateline"] as const) {
          const v = (d.newspaper as any)[k];
          if (v !== undefined && typeof v !== "string") issues.push(`${ctx}: document ${d.id} newspaper.${k} must be a string`);
        }
      }
    }
  }

  // Flow v2: đoạn mở đầu (intro) + menu vụ án (menu) — tùy chọn, khai theo từng vụ.
  if (c.intro !== undefined && c.intro !== null) {
    const intro = c.intro as any;
    if (!intro || typeof intro !== "object" || Array.isArray(intro)) issues.push(`${ctx}: intro must be an object`);
    else {
      for (const k of ["sceneLabel", "backgroundImage", "audioUrl", "skipLabel", "startLabel"] as const) {
        if (intro[k] !== undefined && intro[k] !== null && typeof intro[k] !== "string") issues.push(`${ctx}: intro.${k} must be a string`);
      }
      if (intro.audioDurationSeconds !== undefined && intro.audioDurationSeconds !== null && (typeof intro.audioDurationSeconds !== "number" || !Number.isFinite(intro.audioDurationSeconds) || intro.audioDurationSeconds <= 0)) {
        issues.push(`${ctx}: intro.audioDurationSeconds must be a positive number`);
      }
      if (intro.lineDurationSeconds !== undefined && intro.lineDurationSeconds !== null && (typeof intro.lineDurationSeconds !== "number" || !Number.isFinite(intro.lineDurationSeconds) || intro.lineDurationSeconds <= 0)) {
        issues.push(`${ctx}: intro.lineDurationSeconds must be a positive number`);
      }
      if (!Array.isArray(intro.lines) || intro.lines.length === 0) issues.push(`${ctx}: intro.lines must be a non-empty array`);
      else {
        intro.lines.forEach((l: any, i: number) => {
          const lp = `${ctx}: intro.lines[${i}]`;
          if (!l || typeof l !== "object" || Array.isArray(l)) { issues.push(`${lp} must be an object`); return; }
          if (!isNonEmpty(l.speaker)) issues.push(`${lp} missing speaker`);
          if (!isNonEmpty(l.text)) issues.push(`${lp} missing text`);
          for (const k of ["role", "avatar"] as const) {
            if (l[k] !== undefined && l[k] !== null && typeof l[k] !== "string") issues.push(`${lp}.${k} must be a string`);
          }
          if (l.durationSeconds !== undefined && l.durationSeconds !== null && (typeof l.durationSeconds !== "number" || !Number.isFinite(l.durationSeconds) || l.durationSeconds <= 0)) {
            issues.push(`${lp}.durationSeconds must be a positive number`);
          }
        });
      }
    }
  }
  if (c.menu !== undefined && c.menu !== null) {
    const menu = c.menu as any;
    if (!menu || typeof menu !== "object" || Array.isArray(menu)) issues.push(`${ctx}: menu must be an object`);
    else {
      for (const k of ["coverImage", "title", "tagline", "startLabel", "continueLabel", "restartLabel", "replayIntroLabel", "exitLabel", "restartConfirm"] as const) {
        if (menu[k] !== undefined && menu[k] !== null && typeof menu[k] !== "string") issues.push(`${ctx}: menu.${k} must be a string`);
      }
      if (menu.guide !== undefined) {
        const guide = menu.guide as any;
        if (!guide || typeof guide !== "object" || Array.isArray(guide)) issues.push(`${ctx}: menu.guide must be an object`);
        else {
          if (guide.title !== undefined && guide.title !== null && typeof guide.title !== "string") issues.push(`${ctx}: menu.guide.title must be a string`);
          if (!Array.isArray(guide.steps) || guide.steps.some((s: any) => typeof s !== "string" || !s.trim())) issues.push(`${ctx}: menu.guide.steps must be an array of non-empty strings`);
        }
      }
    }
  }

  for (const e of c.evidence ?? []) {
    if (!isNonEmpty(e.id)) issues.push(`${ctx}: evidence missing id`);
    if (!isNonEmpty(e.label)) issues.push(`${ctx}: evidence ${e.id} missing label`);
    if (e.sourceDocId && !docIds.has(e.sourceDocId)) issues.push(`${ctx}: evidence ${e.id} references missing sourceDocId ${e.sourceDocId}`);
    if (c.flowVersion === 2) {
      const ex = (e as any).sourceExcerpt;
      if (!isNonEmpty(ex)) {
        issues.push(`${ctx}: evidence ${e.id} missing sourceExcerpt (flowVersion 2)`);
      } else {
        const doc = (c.documents ?? []).find((d) => d.id === e.sourceDocId) || (c.documents ?? []).find((d) => (d.evidenceIds ?? []).includes(e.id));
        if (!doc) issues.push(`${ctx}: evidence ${e.id} has sourceExcerpt but no source doc`);
        else if (!String(doc.content || '').includes(ex.trim())) issues.push(`${ctx}: evidence ${e.id} sourceExcerpt not found in doc ${doc.id} content`);
      }
    }
  }

  for (const r of c.board_rules ?? []) {
    if (!isNonEmpty(r.id)) issues.push(`${ctx}: board_rule missing id`);
    if (!evidenceIds.has(r.a) || !evidenceIds.has(r.b)) issues.push(`${ctx}: board_rule ${r.id} references missing evidence (${r.a}, ${r.b})`);
    if (r.a === r.b) issues.push(`${ctx}: board_rule ${r.id} must link two different evidence`);
  }

  // Flow v2 checks
  if (c.flowVersion === 2) {
    if ((c.chapters ?? []).length < 1) issues.push(`${ctx}: flowVersion 2 requires chapters`);
    const seenOrders = new Set<number>();
    let boardShown = false;

    // evidence discoverable from docs unlocked up to chapter N
    const unlockedDocIds = new Set<string>();
    const unlockedSuspectIds = new Set<string>();

    const sorted = [...(c.chapters ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    sorted.forEach((ch, idx) => {
      const label = `${ctx}.chapter[${ch.id || idx + 1}]`;
      if (!isNonEmpty(ch.id)) issues.push(`${label}: missing id`);
      if (chapterIds.has(ch.id) && [...(c.chapters ?? [])].filter(x => x.id === ch.id).length > 1) issues.push(`${label}: duplicate chapter id ${ch.id}`);
      if (typeof ch.order !== "number") issues.push(`${label}: missing order`);
      if (seenOrders.has(ch.order)) issues.push(`${label}: duplicate order ${ch.order}`);
      seenOrders.add(ch.order);
      if (!isNonEmpty(ch.title)) issues.push(`${label}: missing title`);
      if (!isNonEmpty(ch.objective)) issues.push(`${label}: missing objective`);
      if (ch.transition !== undefined) {
        if (!ch.transition || typeof ch.transition !== "object" || Array.isArray(ch.transition)) issues.push(`${label}: transition must be an object`);
        else {
          for (const k of ["title", "narrative", "backgroundImage", "buttonLabel"] as const) {
            const v = (ch.transition as any)[k];
            if (v !== undefined && v !== null && typeof v !== "string") issues.push(`${label}: transition.${k} must be a string`);
          }
        }
      }
      if (!ch.unlocks) {
        issues.push(`${label}: flowVersion 2 requires unlocks`);
        return;
      }
      if (!Array.isArray(ch.unlocks.docIds)) issues.push(`${label}: unlocks.docIds is required`);
      for (const id of ch.unlocks.docIds ?? []) {
        if (!docIds.has(id)) issues.push(`${label}: unlocks.docIds references missing doc ${id}`);
        unlockedDocIds.add(id);
      }
      for (const id of ch.unlocks.suspectIds ?? []) {
        if (!suspectIds.has(id)) issues.push(`${label}: unlocks.suspectIds references missing suspect ${id}`);
        unlockedSuspectIds.add(id);
      }
      if (ch.unlocks.board) boardShown = true;
      if (idx === 0 && !ch.unlocks.board) issues.push(`${label}: chapter 1 must unlock board (bảng ghim là màn chính)`);

      const bundleIds = new Set<string>();
      for (const b of ch.fileBundles ?? []) {
        if (!isNonEmpty(b.id)) issues.push(`${label}: fileBundle missing id`);
        else if (bundleIds.has(b.id)) issues.push(`${label}: duplicate fileBundle id ${b.id}`);
        else bundleIds.add(b.id);
        if (!isNonEmpty(b.label)) issues.push(`${label}: fileBundle ${b.id || "?"} missing label`);
        if (b.code !== undefined && typeof b.code !== "string") issues.push(`${label}: fileBundle ${b.id || "?"} code must be a string`);
        if (!Array.isArray(b.docIds) || b.docIds.length === 0) issues.push(`${label}: fileBundle ${b.id || "?"} must have docIds`);
        for (const id of b.docIds ?? []) {
          if (!docIds.has(id)) issues.push(`${label}: fileBundle ${b.id || "?"} references missing doc ${id}`);
          else if (!unlockedDocIds.has(id)) issues.push(`${label}: fileBundle ${b.id || "?"} doc ${id} is not unlocked by this chapter or earlier`);
        }
      }

      const gate = ch.gate;
      if (gate) {
        const readIds = gate.readDocIds ?? ch.unlocks.docIds ?? [];
        if (gate.readDocIds) {
          for (const id of gate.readDocIds) if (!docIds.has(id)) issues.push(`${label}: gate.readDocIds references missing doc ${id}`);
        }
        if (readIds.length === 0 && (gate.question || gate.requiredLinkRuleIds?.length || gate.task)) {
          issues.push(`${label}: gate requires readDocIds (or unlocks.docIds)`);
        }

        if (gate.task) {
          const t: any = gate.task;
          const TASK_TYPES = new Set(['audit_stamps', 'suspect_lineup', 'mcq', 'two_testimonies', 'contradiction_pair']);
          if (!isNonEmpty(t.id)) issues.push(`${label}: gate.task.id is required`);
          if (!TASK_TYPES.has(t.type)) issues.push(`${label}: gate.task.type must be one of ${Array.from(TASK_TYPES).join(', ')}`);
          if (!isNonEmpty(t.title)) issues.push(`${label}: gate.task.title is required`);
          if (t.penalty !== undefined && (!Number.isFinite(Number(t.penalty)) || Number(t.penalty) < 0)) issues.push(`${label}: gate.task.penalty must be >= 0`);
          if (t.hint !== undefined && typeof t.hint !== 'string') issues.push(`${label}: gate.task.hint must be a string`);
          const opts: any[] = Array.isArray(t.options) ? t.options : [];
          if (opts.length < 2) issues.push(`${label}: gate.task.options must have >= 2 options`);
          const optIds = new Set<string>();
          for (const o of opts) {
            if (!isNonEmpty(o?.id)) { issues.push(`${label}: gate.task.options must have id`); continue; }
            if (optIds.has(o.id)) issues.push(`${label}: gate.task duplicate option id ${o.id}`);
            optIds.add(o.id);
            if (!isNonEmpty(o.label)) issues.push(`${label}: gate.task option ${o.id} missing label`);
            if (t.type === 'two_testimonies' && !isNonEmpty(o.personId) && !isNonEmpty(o.personName)) {
              issues.push(`${label}: gate.task option ${o.id} must have personId or personName`);
            }
            if (t.type === 'contradiction_pair' && o.docId && !docIds.has(o.docId)) {
              issues.push(`${label}: gate.task option ${o.id} references missing doc ${o.docId}`);
            }
          }
          const answerIds = (v: unknown): string[] => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.map(String) : []);
          if (t.type === 'audit_stamps') {
            if (!t.answer || typeof t.answer !== 'object' || Array.isArray(t.answer)) issues.push(`${label}: gate.task.answer must be an object for audit_stamps`);
            else {
              for (const id of optIds) {
                if (!['proven', 'refuted', 'unknown'].includes(t.answer[id])) issues.push(`${label}: gate.task.answer.${id} must be proven|refuted|unknown`);
              }
              for (const k of Object.keys(t.answer)) if (!optIds.has(k)) issues.push(`${label}: gate.task.answer references unknown option ${k}`);
            }
          } else if (t.type === 'suspect_lineup' || t.type === 'mcq') {
            const ids = answerIds(t.answer);
            if (ids.length === 0) issues.push(`${label}: gate.task.answer is required`);
            for (const id of ids) if (!optIds.has(id)) issues.push(`${label}: gate.task.answer references unknown option ${id}`);
          } else if (t.type === 'two_testimonies' || t.type === 'contradiction_pair') {
            const raw = Array.isArray(t.answer) ? t.answer : [];
            const pairs: unknown[] = Array.isArray(raw[0]) ? raw : [raw];
            if (pairs.length === 0) issues.push(`${label}: gate.task.answer is required`);
            for (const p of pairs) {
              if (!Array.isArray(p) || p.length !== 2) { issues.push(`${label}: gate.task.answer must be a pair [idA, idB]`); continue; }
              const [a, b] = p;
              if (!optIds.has(a) || !optIds.has(b)) issues.push(`${label}: gate.task.answer pair references unknown option`);
              if (a === b) issues.push(`${label}: gate.task.answer pair must use two different options`);
            }
          }
        }

        if (gate.question) {
          const q = gate.question;
          if (!isNonEmpty(q.id)) issues.push(`${label}: gate.question.id is required`);
          if (!isNonEmpty(q.prompt)) issues.push(`${label}: gate.question.prompt is required`);
          if (!Array.isArray(q.options) || q.options.length < 2) issues.push(`${label}: gate.question.options must have >= 2 options`);
          const optIds = new Set((q.options ?? []).map((o) => o.id));
          if ((q.options ?? []).some((o) => !isNonEmpty(o.id) || !isNonEmpty(o.label))) issues.push(`${label}: gate.question.options must have id+label`);
          if (!isNonEmpty(q.correctOptionId)) issues.push(`${label}: gate.question.correctOptionId is required`);
          if (q.correctOptionId && !optIds.has(q.correctOptionId)) issues.push(`${label}: gate.question.correctOptionId not found in options`);
          // Structural guard: chapter 1 question should be answerable from read docs' content presence (content exists)
          for (const id of readIds) {
            const doc = (c.documents ?? []).find((d) => d.id === id);
            if (!doc || !isNonEmpty(doc.content)) issues.push(`${label}: gate question depends on doc ${id} but doc content is missing`);
          }
        }

        if (gate.requiredLinkRuleIds) {
          if (!Array.isArray(gate.requiredLinkRuleIds) || gate.requiredLinkRuleIds.length === 0) {
            issues.push(`${label}: gate.requiredLinkRuleIds must be a non-empty array`);
          }
          const validRules = (gate.requiredLinkRuleIds ?? []).filter((rid) => {
            if (!ruleIds.has(rid)) { issues.push(`${label}: gate.requiredLinkRuleIds references missing rule ${rid}`); return false; }
            return true;
          });

          // Evidence available from docs unlocked so far (source of cards on board)
          const availableEvidence = new Set<string>();
          for (const d of c.documents ?? []) {
            if (!unlockedDocIds.has(d.id)) continue;
            for (const eid of d.evidenceIds ?? []) if (evidenceIds.has(eid)) availableEvidence.add(eid);
          }
          // Also allow evidence whose sourceDocId is unlocked (defensive)
          for (const e of c.evidence ?? []) {
            if (e.sourceDocId && unlockedDocIds.has(e.sourceDocId)) availableEvidence.add(e.id);
          }

          const satisfiable = validRules.some((rid) => {
            const r = (c.board_rules ?? []).find((x) => x.id === rid);
            return !!r && availableEvidence.has(r.a) && availableEvidence.has(r.b);
          });
          if (validRules.length > 0 && !satisfiable) {
            issues.push(`${label}: no requiredLinkRuleIds rule is satisfiable with evidence unlocked by this chapter (player would not have enough cards)`);
          }
        }
      }
    });

    if (!boardShown) issues.push(`${ctx}: flowVersion 2 requires board to be unlocked (chapter 1)`);
  }

  return issues;
}

export function assertValidDetectiveCase(c: DetectiveCaseRecord): DetectiveCaseRecord {
  const issues = validateDetectiveCase(c);
  if (issues.length) throw new DetectiveCaseValidationError(issues);
  return c;
}
