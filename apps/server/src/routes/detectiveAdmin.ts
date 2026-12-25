import { Router } from "express";
import { z } from "zod";
import { requireAdmin, requireRole } from "../lib/auth.js";
import { asyncHandler, badRequest, notFound } from "../lib/http.js";
import { audit } from "../lib/audit.js";
import { ensureDetectiveSeed, listCases, getCaseById, upsertCase, deleteCase } from "../services/detective/store.js";
import { validateCaseForPublish, findIdentityConflicts } from "../services/detective/validation.js";
import { toPublicCase } from "../services/detective/engine.js";
import type { DetectiveCaseRecord } from "../services/detective/types.js";

const router = Router();
const operatorOnly = [requireAdmin, requireRole("owner", "operator")] as const;

router.get("/cases", ...operatorOnly, asyncHandler((_req, res) => {
  ensureDetectiveSeed();
  const cases = listCases({ includeAll: true });
  res.json({ cases });
}));

router.get("/cases/:id", ...operatorOnly, asyncHandler((req, res) => {
  ensureDetectiveSeed();
  const c = getCaseById(String(req.params.id ?? ''));
  if (!c) throw notFound("Không tìm thấy vụ án.");
  res.json({ case: c });
}));

router.get("/cases/:id/validation", ...operatorOnly, asyncHandler((req, res) => {
  ensureDetectiveSeed();
  const c = getCaseById(String(req.params.id ?? ''));
  if (!c) throw notFound("Không tìm thấy vụ án.");
  res.json({ validation: validateCaseForPublish(c) });
}));

/** Bản xem trước công khai (đã lược lời giải/luật ẩn) — dùng cho cả bản nháp. */
router.get("/cases/:id/preview", ...operatorOnly, asyncHandler((req, res) => {
  ensureDetectiveSeed();
  const c = getCaseById(String(req.params.id ?? ''));
  if (!c) throw notFound("Không tìm thấy vụ án.");
  res.json({ case: toPublicCase(c, { includeSealedContent: true }), validation: validateCaseForPublish(c) });
}));

const caseSchema = z.object({
  id: z.string().optional(),
  slug: z.string().min(1).max(120),
  code: z.string().min(1).max(40),
  title: z.string().min(1).max(200),
  subtitle: z.string().max(300).optional(),
  description: z.string().max(5000).optional(),
  cover_image: z.string().max(1000).optional(),
  thumb_image: z.string().max(1000).optional(),
  location: z.string().max(200).optional(),
  time_label: z.string().max(200).optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
  duration_minutes: z.number().int().min(5).max(300).optional(),
  tags: z.array(z.string()).optional(),
  status: z.enum(["draft", "in_review", "published", "archived"]).optional(),
  is_daily: z.union([z.number().int(), z.boolean()]).optional(),
  is_featured: z.union([z.number().int(), z.boolean()]).optional(),
  sort_order: z.number().int().optional(),
  unlock_at: z.union([z.number().int().nonnegative(), z.null()]).optional(),
  briefing: z.any().optional(),
  victim: z.any().optional(),
  chapters: z.array(z.any()).optional(),
  suspects: z.array(z.any()).optional(),
  documents: z.array(z.any()).optional(),
  evidence: z.array(z.any()).optional(),
  dialogues: z.any().optional(),
  board_rules: z.array(z.any()).optional(),
  timeline: z.array(z.any()).optional(),
  hints: z.array(z.any()).optional(),
  verdict_rules: z.any().optional(),
  solution: z.any().optional(),
  scoring: z.any().optional(),
});

const assertIdentityFree = (candidate: { id?: string; slug: string; code: string }) => {
  const conflicts = findIdentityConflicts(listCases({ includeAll: true }), candidate);
  if (conflicts.length) throw badRequest(conflicts.join(" "));
};

const uniqueFrom = (base: string, taken: Set<string>, maxLen = 40) => {
  let candidate = base.slice(0, maxLen);
  let i = 2;
  while (taken.has(candidate)) {
    const suffix = `-${i++}`;
    candidate = `${base.slice(0, maxLen - suffix.length)}${suffix}`;
  }
  return candidate;
};

const isPublishedStatus = (status: string | undefined) => status === "published";

router.post("/cases", ...operatorOnly, asyncHandler((req, res) => {
  ensureDetectiveSeed();
  const parsed = caseSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw badRequest("Dữ liệu vụ án không hợp lệ.");
  assertIdentityFree({ id: parsed.data.id, slug: parsed.data.slug, code: parsed.data.code });
  // Không cho xuất bản trực tiếp qua nút Lưu nếu nội dung chưa vượt qua kiểm tra.
  if (isPublishedStatus(parsed.data.status)) {
    const existing = parsed.data.id ? getCaseById(parsed.data.id) : null;
    const merged = { ...(existing ?? {}), ...parsed.data } as DetectiveCaseRecord;
    const v = validateCaseForPublish(merged);
    if (!v.ok) throw badRequest(`Không thể xuất bản: ${v.errors.join(" ")}`);
  }
  const saved = upsertCase({
    ...parsed.data,
    is_daily: parsed.data.is_daily === undefined ? undefined : (parsed.data.is_daily ? 1 : 0),
    is_featured: parsed.data.is_featured === undefined ? undefined : (parsed.data.is_featured ? 1 : 0),
  } as any);
  audit(req.user!.id, "detective.case.upsert", { caseId: saved.id, slug: saved.slug, status: saved.status });
  res.json({ case: saved });
}));

router.put("/cases/:id", ...operatorOnly, asyncHandler((req, res) => {
  ensureDetectiveSeed();
  const existing = getCaseById(String(req.params.id ?? ''));
  if (!existing) throw notFound("Không tìm thấy vụ án.");
  const parsed = caseSchema.safeParse({ ...req.body, id: String(req.params.id ?? '') });
  if (!parsed.success) throw badRequest("Dữ liệu vụ án không hợp lệ.");
  assertIdentityFree({ id: existing.id, slug: parsed.data.slug, code: parsed.data.code });
  if (isPublishedStatus(parsed.data.status)) {
    const merged = { ...existing, ...parsed.data } as DetectiveCaseRecord;
    const v = validateCaseForPublish(merged);
    if (!v.ok) throw badRequest(`Không thể xuất bản: ${v.errors.join(" ")}`);
  }
  const saved = upsertCase({
    ...parsed.data,
    id: existing.id,
    is_daily: parsed.data.is_daily === undefined ? undefined : (parsed.data.is_daily ? 1 : 0),
    is_featured: parsed.data.is_featured === undefined ? undefined : (parsed.data.is_featured ? 1 : 0),
  } as any);
  audit(req.user!.id, "detective.case.upsert", { caseId: saved.id, slug: saved.slug, status: saved.status });
  res.json({ case: saved });
}));

router.post("/cases/:id/duplicate", ...operatorOnly, asyncHandler((req, res) => {
  ensureDetectiveSeed();
  const existing = getCaseById(String(req.params.id ?? ''));
  if (!existing) throw notFound("Không tìm thấy vụ án.");
  const all = listCases({ includeAll: true });
  const slugs = new Set(all.map(c => c.slug));
  const codes = new Set(all.map(c => c.code));
  const slug = uniqueFrom(`${existing.slug}-ban-sao`, slugs, 120);
  const code = uniqueFrom(`${existing.code}-COPY`, codes, 40);
  const saved = upsertCase({
    ...existing,
    id: undefined,
    slug,
    code,
    title: `${existing.title} (bản sao)`,
    status: "draft",
    is_daily: 0,
    is_featured: 0,
    unlock_at: null,
    published_at: null,
  } as any);
  audit(req.user!.id, "detective.case.duplicate", { from: existing.id, caseId: saved.id });
  res.json({ case: saved });
}));

router.post("/cases/:id/publish", ...operatorOnly, asyncHandler((req, res) => {
  ensureDetectiveSeed();
  const existing = getCaseById(String(req.params.id ?? ''));
  if (!existing) throw notFound("Không tìm thấy vụ án.");
  const v = validateCaseForPublish(existing);
  if (!v.ok) throw badRequest(`Không thể xuất bản: ${v.errors.join(" ")}`);
  const saved = upsertCase({ ...existing, status: "published" } as any);
  audit(req.user!.id, "detective.case.publish", { caseId: saved.id, warnings: v.warnings.length });
  res.json({ case: saved, validation: v });
}));

router.post("/cases/:id/archive", ...operatorOnly, asyncHandler((req, res) => {
  ensureDetectiveSeed();
  const existing = getCaseById(String(req.params.id ?? ''));
  if (!existing) throw notFound("Không tìm thấy vụ án.");
  const saved = upsertCase({ ...existing, status: "archived" } as any);
  audit(req.user!.id, "detective.case.archive", { caseId: saved.id });
  res.json({ case: saved });
}));

router.delete("/cases/:id", ...operatorOnly, asyncHandler((req, res) => {
  ensureDetectiveSeed();
  const existing = getCaseById(String(req.params.id ?? ''));
  if (!existing) throw notFound("Không tìm thấy vụ án.");
  deleteCase(String(req.params.id ?? ''));
  audit(req.user!.id, "detective.case.delete", { caseId: String(req.params.id ?? '') });
  res.json({ ok: true });
}));

export const detectiveAdminRouter = router;
