import type { DetectiveCaseRecord, DetectiveDialogueOption } from "./types.js";

export interface CaseValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

const DOC_TYPES = new Set([
  "report", "photo", "message", "email", "diary", "receipt", "map", "transcript", "statement", "note",
  "chat", "camera", "cctv", "testimony", "interrogation", "newspaper", "handwriting", "audio",
]);
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const isText = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const isPosInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v > 0;
const isNonNegNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;

/**
 * Kiểm tra toàn bộ nội dung vụ án trước khi xuất bản.
 * Trả về danh sách lỗi chặn xuất bản và cảnh báo (không chặn).
 */
export const validateCaseForPublish = (c: DetectiveCaseRecord): CaseValidationResult => {
  const errors: string[] = [];
  const warnings: string[] = [];

  // ---- Thông tin chung ----
  if (!SLUG_RE.test(c.slug ?? "")) errors.push("Slug chỉ gồm chữ thường, số và dấu gạch ngang (ví dụ: can-phong-khoa-kin).");
  if (!isText(c.code)) errors.push("Thiếu mã vụ án (code).");
  if (!isText(c.title)) errors.push("Thiếu tiêu đề vụ án.");
  if (!isText(c.description)) errors.push("Thiếu mô tả ngắn.");
  if (!isText(c.briefing?.summary)) errors.push("Thiếu tóm tắt briefing.");
  if (!isText(c.briefing?.mission)) errors.push("Thiếu nhiệm vụ điều tra.");
  if (!isText(c.victim?.name)) errors.push("Thiếu tên nạn nhân.");
  if (!isPosInt(c.duration_minutes)) errors.push("Thời lượng ước tính phải là số phút dương.");
  if (c.unlock_at !== null && !isPosInt(c.unlock_at)) errors.push("Giờ mở hồ sơ (unlock_at) phải là số nguyên dương hoặc null.");

  // ---- Chương ----
  if (!Array.isArray(c.chapters) || c.chapters.length === 0) errors.push("Cần ít nhất một chương điều tra.");
  const chapterIds = new Set<string>();
  const chapterOrders = new Set<number>();
  for (const ch of c.chapters ?? []) {
    if (!isText(ch.id)) errors.push("Có chương thiếu id.");
    else if (chapterIds.has(ch.id)) errors.push(`Trùng id chương: ${ch.id}.`);
    else chapterIds.add(ch.id);
    if (!isPosInt(ch.order)) errors.push(`Chương ${ch.id ?? "?"} thiếu thứ tự (order).`);
    else if (chapterOrders.has(ch.order)) errors.push(`Trùng thứ tự chương: ${ch.order}.`);
    else chapterOrders.add(ch.order);
    if (!isText(ch.title)) errors.push(`Chương ${ch.id ?? "?"} thiếu tiêu đề.`);
    if (!isText(ch.objective)) errors.push(`Chương ${ch.id ?? "?"} thiếu mục tiêu.`);
  }

  // ---- Nghi phạm ----
  if (!Array.isArray(c.suspects) || c.suspects.length === 0) errors.push("Cần ít nhất một nghi phạm.");
  const suspectIds = new Set<string>();
  for (const s of c.suspects ?? []) {
    if (!isText(s.id)) errors.push("Có nghi phạm thiếu id.");
    else if (suspectIds.has(s.id)) errors.push(`Trùng id nghi phạm: ${s.id}.`);
    else suspectIds.add(s.id);
    if (!isText(s.name)) errors.push(`Nghi phạm ${s.id ?? "?"} thiếu tên.`);
    if (!isText(s.role)) errors.push(`Nghi phạm ${s.id ?? "?"} thiếu vai trò.`);
    if (!isText(s.alibi)) warnings.push(`Nghi phạm ${s.name || s.id || "?"} chưa có lời khai ngoại phạm.`);
  }

  // ---- Hồ sơ tài liệu ----
  if (!Array.isArray(c.documents) || c.documents.length === 0) errors.push("Cần ít nhất một tài liệu.");
  const docIds = new Set<string>();
  for (const d of c.documents ?? []) {
    const label = d.id || d.title || "?";
    if (!isText(d.id)) errors.push("Có tài liệu thiếu id.");
    else if (docIds.has(d.id)) errors.push(`Trùng id tài liệu: ${d.id}.`);
    else docIds.add(d.id);
    if (!isText(d.title)) errors.push(`Tài liệu ${label} thiếu tiêu đề.`);
    if (!DOC_TYPES.has(d.type)) errors.push(`Tài liệu ${label} có loại không hợp lệ: ${String(d.type)}.`);
    if (!isText(d.content)) errors.push(`Tài liệu ${label} chưa có nội dung.`);
    if (!isPosInt(d.chapter) || (chapterIds.size > 0 && !chapterOrders.has(d.chapter))) errors.push(`Tài liệu ${label} trỏ tới chương không tồn tại: ${String(d.chapter)}.`);
    for (const evId of d.evidenceIds ?? []) {
      if (!(c.evidence ?? []).some(e => e.id === evId)) errors.push(`Tài liệu ${label} tham chiếu chứng cứ không tồn tại: ${evId}.`);
    }
    if (!(d.evidenceIds ?? []).length) warnings.push(`Tài liệu ${d.title || label} không tiết lộ chứng cứ nào.`);
  }

  // ---- Chứng cứ ----
  if (!Array.isArray(c.evidence) || c.evidence.length === 0) errors.push("Cần ít nhất một chứng cứ.");
  const evidenceIds = new Set<string>();
  for (const e of c.evidence ?? []) {
    const label = e.id || e.label || "?";
    if (!isText(e.id)) errors.push("Có chứng cứ thiếu id.");
    else if (evidenceIds.has(e.id)) errors.push(`Trùng id chứng cứ: ${e.id}.`);
    else evidenceIds.add(e.id);
    if (!isText(e.label)) errors.push(`Chứng cứ ${label} thiếu tên hiển thị.`);
    if (!isText(e.description)) errors.push(`Chứng cứ ${label} thiếu mô tả.`);
    if (!isPosInt(e.chapter) || (chapterIds.size > 0 && !chapterOrders.has(e.chapter))) errors.push(`Chứng cứ ${label} trỏ tới chương không tồn tại: ${String(e.chapter)}.`);
    if (e.sourceDocId && !docIds.has(e.sourceDocId)) errors.push(`Chứng cứ ${label} có sourceDocId không tồn tại: ${e.sourceDocId}.`);
  }

  // ---- Thẩm vấn ----
  const revealedByDialogue = new Set<string>();
  for (const [key, node] of Object.entries(c.dialogues ?? {})) {
    if (!suspectIds.has(key)) errors.push(`Hội thoại gắn với nghi phạm không tồn tại: ${key}.`);
    if (!node || typeof node !== "object") { errors.push(`Hội thoại ${key} không hợp lệ.`); continue; }
    if (node.suspectId !== key) errors.push(`Hội thoại ${key} có suspectId không khớp (${String(node.suspectId)}).`);
    if (!Array.isArray(node.options) || node.options.length === 0) { errors.push(`Nghi phạm ${key} chưa có câu hỏi thẩm vấn.`); continue; }
    const seenOptionIds = new Set<string>();
    const walk = (options: DetectiveDialogueOption[], depth: number) => {
      for (const o of options) {
        if (!isText(o.id)) errors.push(`Hội thoại ${key} có câu hỏi thiếu id.`);
        else if (seenOptionIds.has(o.id)) errors.push(`Trùng id câu hỏi trong hội thoại ${key}: ${o.id}.`);
        else seenOptionIds.add(o.id);
        if (!isText(o.label)) errors.push(`Câu hỏi ${o.id ?? "?"} của ${key} thiếu nội dung.`);
        if (!isText(o.response)) errors.push(`Câu hỏi ${o.id ?? "?"} của ${key} thiếu câu trả lời.`);
        for (const evId of o.revealEvidenceIds ?? []) {
          if (!evidenceIds.has(evId)) errors.push(`Câu hỏi ${o.id ?? "?"} của ${key} tiết lộ chứng cứ không tồn tại: ${evId}.`);
          else revealedByDialogue.add(evId);
        }
        if (o.nextOptions?.length) {
          if (depth >= 3) warnings.push(`Hội thoại ${key} phân nhánh quá sâu, hãy kiểm tra lại.`);
          else walk(o.nextOptions, depth + 1);
        }
      }
    };
    walk(node.options, 0);
  }
  for (const s of c.suspects ?? []) {
    if (!c.dialogues?.[s.id]?.options?.length) warnings.push(`Nghi phạm ${s.name || s.id} chưa có hội thoại thẩm vấn.`);
  }
  for (const e of c.evidence ?? []) {
    const referenced = (c.documents ?? []).some(d => (d.evidenceIds ?? []).includes(e.id)) || revealedByDialogue.has(e.id);
    if (!referenced && !(c.documents ?? []).some(d => d.id === e.sourceDocId && (d.evidenceIds ?? []).includes(e.id))) {
      warnings.push(`Chứng cứ ${e.label || e.id} không được tài liệu hay câu hỏi nào tiết lộ.`);
    }
  }

  // ---- Luật bảng liên kết ----
  const rules = c.board_rules ?? [];
  if ((c.scoring?.contradictions ?? 0) > 0 && rules.length === 0) errors.push("Điểm mâu thuẫn > 0 nhưng chưa có luật liên kết bảng chứng cứ.");
  const ruleIds = new Set<string>();
  const pairs = new Set<string>();
  for (const r of rules) {
    const label = r.id || "?";
    if (!isText(r.id)) errors.push("Có luật liên kết thiếu id.");
    else if (ruleIds.has(r.id)) errors.push(`Trùng id luật liên kết: ${r.id}.`);
    else ruleIds.add(r.id);
    if (!evidenceIds.has(r.a)) errors.push(`Luật ${label} tham chiếu chứng cứ A không tồn tại: ${r.a}.`);
    if (!evidenceIds.has(r.b)) errors.push(`Luật ${label} tham chiếu chứng cứ B không tồn tại: ${r.b}.`);
    if (r.a === r.b) errors.push(`Luật ${label} nối một chứng cứ với chính nó.`);
    const pairKey = [r.a, r.b].sort().join("|");
    if (pairs.has(pairKey)) errors.push(`Trùng cặp liên kết: ${r.a} ↔ ${r.b}.`);
    else pairs.add(pairKey);
    if (!isText(r.explanation)) errors.push(`Luật ${label} thiếu lời giải thích.`);
  }

  // ---- Dòng thời gian ----
  const timeline = c.timeline ?? [];
  if (timeline.length < 2) errors.push("Cần ít nhất hai mốc sự kiện cho dòng thời gian.");
  const timelineIds = new Set<string>();
  const timelineOrders = new Set<number>();
  for (const t of timeline) {
    const label = t.id || t.label || "?";
    if (!isText(t.id)) errors.push("Có sự kiện dòng thời gian thiếu id.");
    else if (timelineIds.has(t.id)) errors.push(`Trùng id sự kiện: ${t.id}.`);
    else timelineIds.add(t.id);
    if (!isText(t.label)) errors.push(`Sự kiện ${label} thiếu nhãn.`);
    if (!isText(t.time)) errors.push(`Sự kiện ${label} thiếu mốc thời gian.`);
    if (!isPosInt(t.order)) errors.push(`Sự kiện ${label} thiếu thứ tự (order).`);
    else if (timelineOrders.has(t.order)) errors.push(`Trùng thứ tự sự kiện: ${t.order}.`);
    else timelineOrders.add(t.order);
  }

  // ---- Gợi ý ----
  const hintIds = new Set<string>();
  for (const h of c.hints ?? []) {
    const label = h.id || "?";
    if (!isText(h.id)) errors.push("Có gợi ý thiếu id.");
    else if (hintIds.has(h.id)) errors.push(`Trùng id gợi ý: ${h.id}.`);
    else hintIds.add(h.id);
    if (![1, 2, 3, 4, 5].includes(h.level)) errors.push(`Gợi ý ${label} phải có cấp 1-5.`);
    if (!isText(h.text)) errors.push(`Gợi ý ${label} thiếu nội dung.`);
    if (!isNonNegNum(h.cost)) errors.push(`Gợi ý ${label} có chi phí không hợp lệ.`);
  }

  // ---- Luật chấm kết luận + lời giải ----
  const vr = c.verdict_rules;
  if (!vr || !isText(vr.culpritId)) errors.push("Thiếu thủ phạm đúng trong luật chấm điểm.");
  else if (!suspectIds.has(vr.culpritId)) errors.push(`Thủ phạm đúng không tồn tại trong danh sách nghi phạm: ${vr.culpritId}.`);
  for (const alt of vr?.acceptedCulpritIds ?? []) {
    if (!suspectIds.has(alt)) errors.push(`Thủ phạm thay thế không tồn tại: ${alt}.`);
  }
  if (!(vr?.motiveKeywords ?? []).length) errors.push("Thiếu từ khóa động cơ trong luật chấm điểm.");
  if (!(vr?.methodKeywords ?? []).length) errors.push("Thiếu từ khóa cách thức trong luật chấm điểm.");
  if (!(vr?.requiredEvidenceIds ?? []).length) errors.push("Thiếu danh sách chứng cứ bắt buộc trong luật chấm điểm.");
  for (const evId of vr?.requiredEvidenceIds ?? []) {
    if (!evidenceIds.has(evId)) errors.push(`Chứng cứ bắt buộc không tồn tại: ${evId}.`);
  }
  if ((vr?.requiredEvidenceIds ?? []).length && (vr?.minEvidenceToPass ?? 0) < 1) warnings.push("minEvidenceToPass nhỏ hơn 1.");

  const sol = c.solution;
  const accepted = new Set([vr?.culpritId, ...(vr?.acceptedCulpritIds ?? [])].filter(Boolean));
  if (!sol || !isText(sol.culpritId)) errors.push("Thiếu thủ phạm trong lời giải.");
  else if (vr?.culpritId && sol.culpritId !== vr.culpritId && !(vr.acceptedCulpritIds ?? []).includes(sol.culpritId)) {
    errors.push("Thủ phạm trong lời giải không khớp luật chấm điểm.");
  } else if (!accepted.has(sol.culpritId)) {
    errors.push("Thủ phạm trong lời giải không có trong danh sách nghi phạm.");
  }
  const culprit = (c.suspects ?? []).find(s => s.id === sol?.culpritId);
  if (culprit && isText(sol.culpritName) && sol.culpritName.trim() !== culprit.name.trim()) {
    errors.push(`Tên thủ phạm trong lời giải ("${sol.culpritName}") không khớp nghi phạm ("${culprit.name}").`);
  }
  if (!isText(sol?.motive)) errors.push("Lời giải thiếu động cơ.");
  if (!isText(sol?.method)) errors.push("Lời giải thiếu cách thức.");
  if (!isText(sol?.summary)) errors.push("Lời giải thiếu tóm tắt.");
  if (!(sol?.keyContradictions ?? []).length) errors.push("Lời giải thiếu mâu thuẫn then chốt.");
  if (!isText(sol?.timelineExplanation)) warnings.push("Lời giải chưa có giải thích dòng thời gian.");
  const explained = new Set<string>();
  for (const ex of sol?.evidenceExplanations ?? []) {
    if (!evidenceIds.has(ex.evidenceId)) errors.push(`Lời giải thích chứng cứ không tồn tại: ${ex.evidenceId}.`);
    else explained.add(ex.evidenceId);
    if (!isText(ex.explanation)) errors.push(`Giải thích cho chứng cứ ${ex.evidenceId} đang trống.`);
  }
  for (const evId of vr?.requiredEvidenceIds ?? []) {
    if (evidenceIds.has(evId) && !explained.has(evId)) warnings.push(`Chứng cứ bắt buộc ${evId} chưa có giải thích trong lời giải.`);
  }

  // ---- Điểm số ----
  const sc = c.scoring;
  if (!sc || !isPosInt(sc.total)) {
    errors.push("Thiếu tổng điểm (scoring.total).");
  } else {
    const parts: Array<[string, number]> = [
      ["evidence", sc.evidence], ["contradictions", sc.contradictions], ["deduction", sc.deduction],
      ["verdict", sc.verdict], ["method", sc.method],
    ];
    let sum = 0;
    for (const [name, value] of parts) {
      if (!isNonNegNum(value)) errors.push(`Điểm thành phần ${name} không hợp lệ.`);
      else sum += value;
    }
    if (sum > sc.total) errors.push(`Tổng các thành phần điểm (${sum}) vượt quá tổng điểm (${sc.total}).`);
    else if (sum < sc.total) warnings.push(`Tổng các thành phần điểm (${sum}) nhỏ hơn tổng điểm (${sc.total}); người chơi khó đạt điểm tối đa.`);
    if (sc.total !== 1000) warnings.push(`Tổng điểm đang là ${sc.total}, mặc định của hệ thống là 1000.`);
    if (sc.hintPenaltyPerUse !== undefined && !isNonNegNum(sc.hintPenaltyPerUse)) errors.push("hintPenaltyPerUse không hợp lệ.");
  }

  return { ok: errors.length === 0, errors, warnings };
};

/** Kiểm tra id/slug/code trùng với vụ án khác (kể cả bản nháp/lưu trữ). */
export const findIdentityConflicts = (cases: DetectiveCaseRecord[], candidate: { id?: string; slug?: string; code?: string }) => {
  const conflicts: string[] = [];
  for (const other of cases) {
    if (candidate.id && other.id === candidate.id) continue;
    if (candidate.slug && other.slug === candidate.slug) conflicts.push(`Slug "${candidate.slug}" đã được dùng bởi ${other.code} (${other.title}).`);
    if (candidate.code && other.code === candidate.code) conflicts.push(`Mã vụ án "${candidate.code}" đã tồn tại.`);
  }
  return conflicts;
};
