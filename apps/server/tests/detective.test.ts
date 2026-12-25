import test, { after } from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import express from "express";

// Mỗi tệp test chạy trong tiến trình riêng: trỏ DB sang tệp tạm trước khi import app/DB.
process.env.DATABASE_PATH = path.join(os.tmpdir(), `vlg-detective-test-${process.pid}-${Date.now()}.db`);

const { migrate } = await import("../src/db/migrate.js");
migrate();

const { ensureDetectiveSeed, listCases, upsertCase, deleteCase } = await import("../src/services/detective/store.js");
const { validateCaseForPublish, findIdentityConflicts } = await import("../src/services/detective/validation.js");
const { ApiError } = await import("../src/lib/http.js");
const { detectiveRouter } = await import("../src/routes/detective.js");
const { detectiveAdminRouter } = await import("../src/routes/detectiveAdmin.js");

ensureDetectiveSeed();

// App tối giản gắn detective routers (CSRF được xử lý ở app chính; test gọi trực tiếp).
const app = express();
app.use(express.json());
app.use("/api/detective/admin", detectiveAdminRouter);
app.use("/api/detective", detectiveRouter);
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof ApiError) { res.status(err.status).json({ error: err.message }); return; }
  console.error("[detective-test] unexpected error", err);
  res.status(500).json({ error: "internal" });
});
const server = app.listen(0);
await new Promise<void>((resolve) => server.once("listening", () => resolve()));
const port = (server.address() as AddressInfo).port;
const base = `http://127.0.0.1:${port}/api/detective`;
after(() => { server.close(); });

const PLAYER_A = "player_test_alpha_01";
const PLAYER_B = "player_test_bravo_02";
const SLUG = "can-phong-khoa-kin";

type ApiResult = { status: number; json: any };
const api = async (method: string, p: string, opts: { player?: string; body?: unknown } = {}): Promise<ApiResult> => {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  if (opts.player) headers["x-detective-player"] = opts.player;
  const res = await fetch(`${base}${p}`, {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null };
};

const seedCase = (slug: string) => {
  const c = listCases({ includeAll: true }).find((x) => x.slug === slug);
  assert.ok(c, `seed case ${slug} phải tồn tại`);
  return c;
};

const flattenOptions = (opts: any[]): any[] => opts.flatMap((o) => [o, ...(o.nextOptions?.length ? flattenOptions(o.nextOptions) : [])]);

/** Chơi trọn vẹn một vụ án qua HTTP theo kịch bản định trước; trả về kết quả chấm kết luận. */
const playCase = async (player: string, slug: string, opts: { culpritId?: string; hintIds?: string[]; skipEverything?: boolean } = {}) => {
  const c = seedCase(slug);
  const start = await api("POST", `/cases/${slug}/start`, { player, body: {} });
  assert.equal(start.status, 200);
  if (!opts.skipEverything) {
    const isFlow2 = (c as any).flowVersion === 2 || (c.chapters ?? []).some((ch: any) => !!ch.unlocks);
    if (isFlow2) {
      for (const ch of (c.chapters ?? []) as any[]) {
        for (const b of ch.fileBundles ?? []) {
          const r = await api("POST", `/cases/${slug}/unseal-bundle`, { player, body: { chapterId: ch.id, bundleId: b.id } });
          assert.equal(r.status, 200, `bóc phong bì ${b.id}`);
        }
      }
    }
    for (const d of c.documents) {
      const r = await api("POST", `/cases/${slug}/open-document`, { player, body: { documentId: d.id } });
      assert.equal(r.status, 200, `mở tài liệu ${d.id}`);
    }
    for (const [suspectId, node] of Object.entries(c.dialogues)) {
      for (const o of flattenOptions(node.options)) {
        const r = await api("POST", `/cases/${slug}/ask`, { player, body: { suspectId, optionId: o.id } });
        assert.equal(r.status, 200, `hỏi ${suspectId}/${o.id}`);
      }
    }
    for (const rule of c.board_rules) {
      const r = await api("POST", `/cases/${slug}/board-link`, { player, body: { a: rule.a, b: rule.b } });
      assert.equal(r.status, 200);
      assert.equal(r.json.ok, true, `luật ${rule.id} phải đúng`);
    }
    const order = [...c.timeline].sort((a, b) => a.order - b.order).map((t) => t.id);
    const tl = await api("POST", `/cases/${slug}/timeline`, { player, body: { order } });
    assert.equal(tl.status, 200);
    assert.equal(tl.json.solved, true, "dòng thời gian đúng phải solved");
    for (const hintId of opts.hintIds ?? []) {
      const h = await api("POST", `/cases/${slug}/hint`, { player, body: { hintId } });
      assert.equal(h.status, 200);
    }
  }
  const verdict = await api("POST", `/cases/${slug}/verdict`, {
    player,
    body: {
      culpritId: opts.culpritId ?? c.solution.culpritId,
      motive: c.verdict_rules.motiveKeywords.join(" "),
      method: c.verdict_rules.methodKeywords.join(" "),
      summary: "Lập luận dựa trên các chứng cứ đã thu thập, mâu thuẫn trong lời khai và trình tự sự kiện đã dựng lại.",
      citedEvidenceIds: c.verdict_rules.requiredEvidenceIds,
    },
  });
  return { verdict, c };
};

test("Seed: có đủ 7 vụ án và tất cả vượt qua kiểm tra xuất bản", () => {
  ensureDetectiveSeed();
  const cases = listCases({ includeAll: true });
  assert.equal(cases.length, 7);
  assert.deepEqual(cases.map((c) => c.code).sort(), ["CASE-001", "CASE-002", "CASE-003", "CASE-004", "CASE-005", "CASE-006", "CASE-007"]);
  for (const c of cases) {
    const v = validateCaseForPublish(c);
    assert.deepEqual(v.errors, [], `${c.code} phải hợp lệ: ${v.errors.join("; ")}`);
  }
});

test("API công khai không lộ lời giải, luật ẩn, nội dung tài liệu, câu trả lời hay gợi ý", async () => {
  const list = await api("GET", "/cases");
  assert.equal(list.status, 200);
  assert.equal(list.json.cases.length, 7);

  const res = await api("GET", `/cases/${SLUG}`);
  assert.equal(res.status, 200);
  const c = res.json.case;
  const raw = JSON.stringify(c);
  assert.equal(c.solution, undefined);
  assert.equal(c.verdict_rules, undefined);
  assert.equal(c.board_rules, undefined);
  assert.equal(c.evidence, undefined);
  assert.equal(c.boardSlots, undefined, "không được lộ danh sách nhãn chứng cứ chưa thu thập");
  assert.ok(!("solution" in c) && !("verdict_rules" in c) && !("board_rules" in c));
  for (const t of c.timeline) assert.equal(t.order, undefined, "timeline không được lộ order");
  for (const d of c.documents) {
    assert.equal(d.content, undefined, "nội dung tài liệu chưa mở không được trả về");
  }
  const options = Object.values(c.dialogues).flatMap((node: any) => flattenOptions(node.options));
  assert.ok(options.length > 0);
  for (const o of options) {
    assert.equal(o.response, undefined);
    assert.equal(o.revealNote, undefined);
    assert.equal(o.revealEvidenceIds, undefined);
  }
  for (const h of c.hintCatalog) assert.equal(h.text, undefined);
  // Không được chứa văn bản lời giải/gợi ý/giải thích luật
  const seed = seedCase(SLUG);
  assert.ok(!raw.includes(seed.solution.summary));
  assert.ok(!raw.includes(seed.hints[0]!.text));
  assert.ok(!raw.includes(seed.board_rules[0]!.explanation));
  assert.ok(!raw.includes(seed.documents[0]!.content.slice(0, 40)));
});

test("Vòng chơi và lưu tiến độ: mở tài liệu, thẩm vấn, gợi ý, khôi phục phiên, tách biệt người chơi", async () => {
  const start = await api("POST", `/cases/${SLUG}/start`, { player: PLAYER_A, body: {} });
  assert.equal(start.status, 200);
  assert.deepEqual(start.json.documents, []);
  assert.deepEqual(start.json.replies, {});
  assert.deepEqual(start.json.hints, []);

  // Chưa thu thập thì không xem được chi tiết chứng cứ
  const before = await api("GET", `/cases/${SLUG}/evidence?ids=e1,e3`, { player: PLAYER_A });
  assert.equal(before.status, 200);
  assert.deepEqual(before.json.evidence, []);

  // Flow 2: bóc phong bì niêm phong của chương 1 trước khi mở tài liệu d1
  const unseal = await api("POST", `/cases/${SLUG}/unseal-bundle`, { player: PLAYER_A, body: { chapterId: "c1", bundleId: "b1" } });
  assert.equal(unseal.status, 200);

  // Mở tài liệu d1 -> nhận nội dung + chứng cứ
  const open = await api("POST", `/cases/${SLUG}/open-document`, { player: PLAYER_A, body: { documentId: "d1" } });
  assert.equal(open.status, 200);
  assert.equal(open.json.document.id, "d1");
  assert.ok(open.json.document.content.length > 20);
  assert.deepEqual(open.json.revealedEvidence.map((e: any) => e.id).sort(), ["e1", "e2", "e3"]);
  assert.ok(open.json.opened_documents.includes("d1"));

  // Chỉ trả chứng cứ đã thu thập, kể cả khi client hỏi id khác
  const ev = await api("GET", `/cases/${SLUG}/evidence?ids=e1,e4,e5`, { player: PLAYER_A });
  assert.equal(ev.status, 200);
  assert.deepEqual(ev.json.evidence.map((e: any) => e.id).sort(), ["e1"]);

  // Hỏi nghi phạm -> nhận câu trả lời sau khi hỏi
  const ask = await api("POST", `/cases/${SLUG}/ask`, { player: PLAYER_A, body: { suspectId: "s1", optionId: "s1q1" } });
  assert.equal(ask.status, 200);
  assert.match(ask.json.reply.response, /TV/);
  assert.ok(ask.json.asked_questions.s1.includes("s1q1"));
  const badAsk = await api("POST", `/cases/${SLUG}/ask`, { player: PLAYER_A, body: { suspectId: "s1", optionId: "khong-ton-tai" } });
  assert.equal(badAsk.status, 400);

  // Hỏi câu có tiết lộ chứng cứ -> thu thập e10
  const ask2 = await api("POST", `/cases/${SLUG}/ask`, { player: PLAYER_A, body: { suspectId: "s3", optionId: "s3q2" } });
  assert.equal(ask2.status, 200);
  assert.deepEqual(ask2.json.revealedEvidence.map((e: any) => e.id), ["e10"]);
  assert.ok(ask2.json.collected_evidence.includes("e10"));

  // Gợi ý: chỉ trả nội dung sau khi mở
  const hint = await api("POST", `/cases/${SLUG}/hint`, { player: PLAYER_A, body: { hintId: "h1" } });
  assert.equal(hint.status, 200);
  assert.equal(hint.json.hint.id, "h1");
  assert.ok(hint.json.hint.text.length > 10);
  assert.deepEqual(hint.json.hints.map((h: any) => h.id), ["h1"]);
  const badHint = await api("POST", `/cases/${SLUG}/hint`, { player: PLAYER_A, body: { hintId: "khong-co" } });
  assert.equal(badHint.status, 400);

  // Khôi phục phiên: nội dung đã mở, câu trả lời đã hỏi, gợi ý đã mở được trả lại cho đúng chủ phiên
  const resumed = await api("GET", `/cases/${SLUG}/session`, { player: PLAYER_A });
  assert.equal(resumed.status, 200);
  assert.equal(resumed.json.session.status, "active");
  assert.equal(resumed.json.documents.find((d: any) => d.id === "d1")?.content, open.json.document.content);
  assert.match(resumed.json.replies.s1.s1q1.response, /TV/);
  assert.deepEqual(resumed.json.hints.map((h: any) => h.id), ["h1"]);
  assert.ok(resumed.json.progress.opened_documents.includes("d1"));

  // Ghi chú, chương hiện tại và trạng thái được lưu
  const prog = await api("POST", `/cases/${SLUG}/progress`, { player: PLAYER_A, body: { notes: "Khôi đáng ngờ", current_chapter: 2, phase: "deduction" } });
  assert.equal(prog.status, 200);
  assert.equal(prog.json.progress.notes, "Khôi đáng ngờ");
  assert.equal(prog.json.session.current_chapter, 2);
  // Giá trị chương/phase không hợp lệ bị chuẩn hoá
  const badProg = await api("POST", `/cases/${SLUG}/progress`, { player: PLAYER_A, body: { current_chapter: 99, phase: "hack" } });
  assert.equal(badProg.status, 200);
  assert.equal(badProg.json.session.current_chapter, 1);
  assert.equal(badProg.json.progress.phase, "deduction");

  // Người chơi khác không thấy gì của phiên A
  const other = await api("GET", `/cases/${SLUG}/session`, { player: PLAYER_B });
  assert.equal(other.status, 200);
  assert.equal(other.json.session, null);
  assert.deepEqual(other.json.replies, {});
  assert.deepEqual(other.json.documents, []);
  const otherEv = await api("GET", `/cases/${SLUG}/evidence`, { player: PLAYER_B });
  assert.deepEqual(otherEv.json.evidence, []);

  // Thiếu mã người chơi hoặc case không tồn tại
  const noPlayer = await api("POST", `/cases/${SLUG}/start`, { body: {} });
  assert.equal(noPlayer.status, 400);
  const noCase = await api("GET", "/cases/khong-ton-tai");
  assert.equal(noCase.status, 404);
});

test("Bảng liên kết & dòng thời gian: xác thực phía server và lưu tiến độ", async () => {
  const player = "player_board_01";
  await api("POST", `/cases/${SLUG}/start`, { player, body: {} });
  // Cần mở d1, d2, d3, d6 để có e1,e3,e4,e5,e10 -> bóc phong bì chương 1 và 2 trước
  await api("POST", `/cases/${SLUG}/unseal-bundle`, { player, body: { chapterId: "c1", bundleId: "b1" } });
  await api("POST", `/cases/${SLUG}/unseal-bundle`, { player, body: { chapterId: "c2", bundleId: "b2" } });
  for (const docId of ["d1", "d2", "d3", "d6"]) {
    await api("POST", `/cases/${SLUG}/open-document`, { player, body: { documentId: docId } });
  }
  const ok = await api("POST", `/cases/${SLUG}/board-link`, { player, body: { a: "e1", b: "e3" } });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.ok, true);
  assert.ok(ok.json.link.explanation.length > 10);
  assert.equal(ok.json.links.length, 1);
  const dup = await api("POST", `/cases/${SLUG}/board-link`, { player, body: { a: "e3", b: "e1" } });
  assert.equal(dup.json.duplicate, true);
  assert.equal(dup.json.ok, false);
  const wrong = await api("POST", `/cases/${SLUG}/board-link`, { player, body: { a: "e1", b: "e2" } });
  assert.equal(wrong.json.ok, false);
  assert.equal(wrong.json.link.explanation, undefined, "liên kết sai không được lộ giải thích");
  const same = await api("POST", `/cases/${SLUG}/board-link`, { player, body: { a: "e1", b: "e1" } });
  assert.equal(same.status, 400);
  // Chứng cứ chưa thu thập (e9 nằm ở tài liệu d5 chưa mở) không được thử nối
  const uncollected = await api("POST", `/cases/${SLUG}/board-link`, { player, body: { a: "e1", b: "e9" } });
  assert.equal(uncollected.status, 400);
  assert.match(uncollected.json.error, /thu thập/);

  const c = seedCase(SLUG);
  const correct = [...c.timeline].sort((a, b) => a.order - b.order).map((t) => t.id);
  const wrongOrder = [...correct].reverse();
  const tlWrong = await api("POST", `/cases/${SLUG}/timeline`, { player, body: { order: wrongOrder } });
  assert.equal(tlWrong.status, 200);
  assert.equal(tlWrong.json.solved, false);
  assert.ok(tlWrong.json.correctCount < correct.length);
  const tlOk = await api("POST", `/cases/${SLUG}/timeline`, { player, body: { order: correct } });
  assert.equal(tlOk.json.solved, true);
  assert.equal(tlOk.json.correctCount, correct.length);
  const partial = await api("POST", `/cases/${SLUG}/timeline`, { player, body: { order: correct.slice(0, 2) } });
  assert.equal(partial.json.solved, false);
  assert.equal(partial.json.ok, false);
  // id rác bị lọc bỏ và không làm bẩn tiến độ
  const dirty = await api("POST", `/cases/${SLUG}/timeline`, { player, body: { order: [...correct, "id-rac"] } });
  assert.equal(dirty.json.timeline_order.length, correct.length);
  // khôi phục lại đúng để không ảnh hưởng các test sau
  await api("POST", `/cases/${SLUG}/timeline`, { player, body: { order: correct } });
});

test("Flow v2: điểm hiện tại, bóc phong bì, mở tài liệu và biên bản rà soát không lộ đáp án", async () => {
  const slug = "tieng-dan-luc-nua-dem";
  const player = "flow2_tester_01";
  const pub = await api("GET", `/cases/${slug}`);
  assert.equal(pub.status, 200);
  assert.equal(pub.json.case.flowVersion, 2);
  for (const d of pub.json.case.documents) {
    assert.equal(d.content, undefined, "nội dung chưa mở không được lộ");
    assert.equal(d.pages, undefined);
    assert.ok(d.code, "tài liệu flow 2 phải có mã hồ sơ");
  }
  const start = await api("POST", `/cases/${slug}/start`, { player, body: { playerName: "Flow 2" } });
  assert.equal(start.status, 200);

  const g0 = await api("GET", `/cases/${slug}/gate-status`, { player });
  assert.equal(g0.status, 200);
  assert.equal(g0.json.score, 0);
  assert.deepEqual(g0.json.scoreBreakdown, { evidence: 0, contradictions: 0, deduction: 0, hintPenalty: 0, gatePenalty: 0 });

  // Chưa bóc phong bì thì không mở được tài liệu trong tập niêm phong
  const blocked = await api("POST", `/cases/${slug}/open-document`, { player, body: { documentId: "d1" } });
  assert.equal(blocked.status, 400);
  assert.match(blocked.json.error, /niêm phong/);
  const unseal = await api("POST", `/cases/${slug}/unseal-bundle`, { player, body: { chapterId: "c1", bundleId: "b1" } });
  assert.equal(unseal.status, 200);
  const opened = await api("POST", `/cases/${slug}/open-document`, { player, body: { documentId: "d1" } });
  assert.equal(opened.status, 200);
  assert.ok(opened.json.document.content.length > 20);
  assert.ok("pages" in opened.json.document);

  const g1 = await api("GET", `/cases/${slug}/gate-status`, { player });
  assert.ok(g1.json.score > 0 && g1.json.scoreBreakdown.evidence > 0);
  const b1 = g1.json.scoreBreakdown;
  assert.equal(g1.json.score, Math.max(0, b1.evidence + b1.contradictions + b1.deduction - b1.hintPenalty));

  // Gợi ý bị trừ vào điểm hiện tại (server-side)
  const hint = pub.json.case.hintCatalog[0];
  assert.ok(hint);
  const h = await api("POST", `/cases/${slug}/hint`, { player, body: { hintId: hint.id } });
  assert.equal(h.status, 200);
  const g2 = await api("GET", `/cases/${slug}/gate-status`, { player });
  assert.equal(g2.json.scoreBreakdown.hintPenalty, hint.cost);

  // Biên bản rà soát: nộp sai chỉ trả cờ correct chung, không chỉ ra nhận định sai
  const ch1 = pub.json.case.chapters[0];
  const a = ch1.gate.assessment;
  assert.ok(a && a.items.length > 0);
  let wrongPayload = a.items.map((it: any) => ({ itemId: it.id, value: "unknown" }));
  let wrong = await api("POST", `/cases/${slug}/check-assessment`, { player, body: { chapterId: ch1.id, assessmentId: a.id, answers: wrongPayload } });
  if (wrong.json.correct) {
    wrongPayload = a.items.map((it: any) => ({ itemId: it.id, value: "true" }));
    wrong = await api("POST", `/cases/${slug}/check-assessment`, { player, body: { chapterId: ch1.id, assessmentId: a.id, answers: wrongPayload } });
  }
  assert.equal(wrong.status, 200);
  assert.equal(wrong.json.correct, false);
  assert.deepEqual(Object.keys(wrong.json).sort(), ["assessmentId", "chapterId", "correct"]);

  // Phiên khôi phục chỉ trả nội dung tài liệu đã mở, kèm pages
  const sess = await api("GET", `/cases/${slug}/session`, { player });
  const d1 = sess.json.documents.find((d: any) => d.id === "d1");
  assert.ok(d1 && typeof d1.content === "string" && "pages" in d1);
});

test("Chấm điểm backend: mỗi seed case đạt điểm tối đa khi chơi đầy đủ", async () => {
  for (const c of listCases({ includeAll: true })) {
    const player = `perfect_${c.id.replace(/[^a-z0-9]/gi, "")}`;
    const { verdict } = await playCase(player, c.slug);
    assert.equal(verdict.status, 200, `${c.code}: ${JSON.stringify(verdict.json)}`);
    const r = verdict.json.result;
    assert.equal(r.culpritCorrect, true, c.code);
    assert.equal(r.breakdown.evidence.score, c.scoring.evidence, `${c.code} điểm chứng cứ: ${JSON.stringify(r.breakdown.evidence)}`);
    assert.equal(r.breakdown.contradictions.score, c.scoring.contradictions, `${c.code} điểm mâu thuẫn`);
    assert.equal(r.breakdown.deduction.score, c.scoring.deduction, `${c.code} điểm dòng thời gian`);
    assert.equal(r.breakdown.verdict.score, c.scoring.verdict, `${c.code} điểm kết luận`);
    assert.equal(r.breakdown.method.score, c.scoring.method, `${c.code} điểm phương thức`);
    assert.equal(r.breakdown.hintPenalty, 0);
    assert.equal(r.maxTotal, c.scoring.total);
    assert.equal(r.total, c.scoring.total, `${c.code} tổng điểm: ${JSON.stringify(r.breakdown)}`);
    assert.equal(r.rank, "S");
    // Lời giải chỉ trả sau khi hoàn thành, và đúng thủ phạm
    assert.equal(verdict.json.solution.culpritId, c.solution.culpritId);
    const sol = await api("GET", `/cases/${c.slug}/solution`, { player });
    assert.equal(sol.status, 200);
    assert.equal(sol.json.solution.culpritName, c.solution.culpritName);
    assert.equal(sol.json.result.total, c.scoring.total);
  }
});

test("Chấm điểm backend: gợi ý bị trừ điểm, sai thủ phạm bị phạt, trích dẫn chứng cứ chưa thu thập không được tính", async () => {
  // Gợi ý h1 giá 30
  const hinted = await playCase("hint_player_01", SLUG, { hintIds: ["h1"] });
  assert.equal(hinted.verdict.status, 200);
  assert.equal(hinted.verdict.json.result.breakdown.hintPenalty, 30);
  assert.equal(hinted.verdict.json.result.total, 970);
  assert.equal(hinted.verdict.json.result.rank, "S");

  // Sai thủ phạm
  const wrong = await playCase("wrong_culprit_01", SLUG, { culpritId: "s1" });
  const r = wrong.verdict.json.result;
  assert.equal(r.culpritCorrect, false);
  assert.equal(r.breakdown.verdict.score, Math.round(200 * 0.1), "sai thủ phạm chỉ nhận 10% điểm kết luận");
  assert.ok(r.total < 1000);
  assert.notEqual(r.rank, "S");

  // Không thu thập gì nhưng trích dẫn thẳng chứng cứ bắt buộc -> 0 điểm trích dẫn
  const cheat = await playCase("cheat_cite_01", SLUG, { skipEverything: true });
  assert.equal(cheat.verdict.status, 200);
  const cr = cheat.verdict.json.result;
  assert.equal(cr.breakdown.evidence.score, 0);
  assert.equal(cr.breakdown.contradictions.score, 0);
  assert.equal(cr.breakdown.deduction.score, 0);
  assert.equal(cr.breakdown.verdict.requiredCited, 0);
  assert.equal(cr.breakdown.verdict.score, Math.round(200 * 0.5));
  assert.equal(cr.total, 200);
  // Chứng cứ trích dẫn không hợp lệ cũng không được lưu vào verdict
  const solved = await api("GET", `/cases/${SLUG}/solution`, { player: "cheat_cite_01" });
  assert.equal(solved.status, 200);
  assert.deepEqual(solved.json.verdict.citedEvidenceIds, []);

  // Chưa hoàn thành thì không xem được lời giải
  const fresh = await api("GET", `/cases/${SLUG}/solution`, { player: "fresh_player_01" });
  assert.equal(fresh.status, 400);
});

test("Hồ sơ, thành tích và bảng xếp hạng: three_cases chỉ mở sau đúng 3 vụ", async () => {
  const player = "perfect_case001";
  const cases = listCases({ includeAll: true }).sort((a, b) => a.code.localeCompare(b.code));
  // Player này đã hoàn thành CASE-001 trong test trước (1000 điểm, không gợi ý)
  const one = await api("GET", "/me", { player });
  assert.equal(one.status, 200);
  assert.equal(one.json.stats.cases_completed, 1);
  assert.equal(one.json.stats.total_score, 1000);
  let ach = one.json.stats.achievements.map((a: any) => a.id);
  assert.ok(ach.includes("first_case"));
  assert.ok(ach.includes("perfect_case"));
  assert.ok(ach.includes("no_hints"));
  assert.ok(!ach.includes("three_cases"), "1 vụ chưa được mở three_cases");

  // Vụ thứ hai
  const second = await playCase(player, cases[1]!.slug);
  assert.equal(second.verdict.json.result.total, 1000);
  const two = await api("GET", "/me", { player });
  assert.equal(two.json.stats.cases_completed, 2);
  ach = two.json.stats.achievements.map((a: any) => a.id);
  assert.ok(!ach.includes("three_cases"), "2 vụ chưa được mở three_cases (lỗi đếm cũ +1)");

  // Vụ thứ ba
  const third = await playCase(player, cases[2]!.slug);
  assert.equal(third.verdict.json.result.total, 1000);
  const three = await api("GET", "/me", { player });
  assert.equal(three.json.stats.cases_completed, 3);
  assert.equal(three.json.stats.total_score, 3000);
  assert.equal(three.json.stats.best_score, 1000);
  ach = three.json.stats.achievements.map((a: any) => a.id);
  assert.ok(ach.includes("three_cases"), "3 vụ phải mở three_cases");

  // Bảng xếp hạng công khai
  const lb = await api("GET", "/leaderboard");
  assert.equal(lb.status, 200);
  const top = lb.json.entries.find((e: any) => e.player_id === player);
  assert.ok(top, "player phải có mặt trên bảng xếp hạng");
  assert.equal(top.cases_completed, 3);
  assert.equal(top.total_score, 3000);
  assert.equal(lb.json.entries[0].player_id, player);
});

test("Bản nháp không xuất hiện công khai và API admin bắt buộc đăng nhập", async () => {
  const seed = seedCase(SLUG);
  const draft = upsertCase({
    ...seed,
    id: "case_test_draft",
    slug: "ban-nhap-thu-nghiem",
    code: "CASE-TEST-DRAFT",
    title: "Bản nháp thử nghiệm",
    status: "draft",
    published_at: null,
  } as any);
  assert.equal(draft.status, "draft");
  assert.equal(draft.published_at, null);

  // Không rò rỉ qua API công khai
  const list = await api("GET", "/cases");
  assert.ok(!list.json.cases.some((c: any) => c.slug === "ban-nhap-thu-nghiem"));
  const detail = await api("GET", "/cases/ban-nhap-thu-nghiem");
  assert.equal(detail.status, 404);
  const start = await api("POST", "/cases/ban-nhap-thu-nghiem/start", { player: PLAYER_A, body: {} });
  assert.equal(start.status, 404);
  const adminPreviewAsPlayer = await api("GET", "/admin/cases/case_test_draft/preview", { player: PLAYER_A });
  assert.equal(adminPreviewAsPlayer.status, 401, "mã người chơi không được cấp quyền admin");

  // API admin: thiếu phiên / cookie giả đều bị từ chối
  const noAuth = await api("GET", "/admin/cases");
  assert.equal(noAuth.status, 401);
  const fakeCookie = await fetch(`${base}/admin/cases/case_test_draft/validation`, { headers: { cookie: "vlg_session=gia-mao" } });
  assert.equal(fakeCookie.status, 401);
  const publishNoAuth = await api("POST", "/admin/cases/case_test_draft/publish", { body: {} });
  assert.equal(publishNoAuth.status, 401);

  // Dữ liệu admin (kể cả bản nháp) chỉ có qua service nội bộ
  const all = listCases({ includeAll: true });
  assert.ok(all.some((c) => c.id === "case_test_draft"));
  deleteCase("case_test_draft");
  assert.ok(!listCases({ includeAll: true }).some((c) => c.id === "case_test_draft"));
});

test("Kiểm tra xuất bản: bắt lỗi nội dung thiếu và trùng slug/code", () => {
  const c = seedCase(SLUG);
  const broken = JSON.parse(JSON.stringify(c));
  broken.slug = "Slug Không Hợp Lệ";
  broken.documents = [];
  broken.suspects = [];
  broken.evidence = [];
  broken.board_rules = [];
  broken.timeline = [];
  broken.verdict_rules.culpritId = "s99";
  broken.verdict_rules.requiredEvidenceIds = ["e99"];
  broken.solution.culpritId = "s99";
  broken.verdict_rules.motiveKeywords = [];
  broken.scoring.evidence = 900;
  const v = validateCaseForPublish(broken as any);
  assert.equal(v.ok, false);
  assert.ok(v.errors.length >= 8, `phải có nhiều lỗi: ${JSON.stringify(v.errors)}`);
  assert.ok(v.errors.some((e) => e.includes("Slug")));
  assert.ok(v.errors.some((e) => e.includes("tài liệu")));
  assert.ok(v.errors.some((e) => e.includes("nghi phạm")));
  assert.ok(v.errors.some((e) => e.includes("chiếm")) || v.errors.some((e) => e.includes("vượt quá")));

  // Lời giải thủ phạm lệch với luật chấm
  const mismatch = JSON.parse(JSON.stringify(c));
  mismatch.solution.culpritName = "Người Khác";
  mismatch.solution.culpritId = "s1";
  const mv = validateCaseForPublish(mismatch as any);
  assert.equal(mv.ok, false);
  assert.ok(mv.errors.some((e) => e.includes("Thủ phạm trong lời giải")));

  // Trùng định danh
  const all = listCases({ includeAll: true });
  const conflicts = findIdentityConflicts(all, { id: "new-id", slug: c.slug, code: c.code });
  assert.equal(conflicts.length, 2);
  assert.deepEqual(findIdentityConflicts(all, { id: c.id, slug: c.slug, code: c.code }), []);
});

test("Hồ sơ niêm phong: ẩn nội dung, chặn chơi trước giờ mở và tự mở khi tới hạn", async () => {
  const seed = seedCase(SLUG);
  const future = Date.now() + 3_600_000;
  const scheduled = upsertCase({
    ...seed,
    id: "case_test_scheduled",
    slug: "ho-so-hen-gio",
    code: "CASE-TEST-SCHED",
    title: "Hồ sơ hẹn giờ",
    status: "published",
    unlock_at: future,
    published_at: null,
  } as any);
  assert.equal(scheduled.unlock_at, future);

  // Danh sách công khai: có metadata + sealed, không lộ nội dung
  const list = await api("GET", "/cases");
  const item = list.json.cases.find((x: any) => x.slug === "ho-so-hen-gio");
  assert.ok(item, "hồ sơ hẹn giờ vẫn xuất hiện trong thư viện");
  assert.equal(item.sealed, true);
  assert.equal(item.unlock_at, future);
  assert.equal(typeof item.playCount, "number");
  assert.ok(list.json.stats.cases >= 5);

  // Chi tiết công khai chỉ trả metadata, không lộ briefing/nghi phạm/tài liệu
  const detail = await api("GET", "/cases/ho-so-hen-gio");
  assert.equal(detail.status, 200);
  assert.equal(detail.json.case.sealed, true);
  assert.equal(detail.json.case.locked, true);
  assert.equal(detail.json.case.briefing, undefined);
  assert.equal(detail.json.case.victim, undefined);
  assert.equal(detail.json.case.suspects, undefined);
  assert.equal(detail.json.case.documents, undefined);
  assert.equal(detail.json.case.dialogues, undefined);

  // Chưa tới giờ mở: không thể bắt đầu, mở tài liệu hay xem phiên
  const start = await api("POST", "/cases/ho-so-hen-gio/start", { player: PLAYER_A, body: {} });
  assert.equal(start.status, 403);
  assert.match(start.json.error, /niêm phong/);
  const open = await api("POST", "/cases/ho-so-hen-gio/open-document", { player: PLAYER_A, body: { documentId: seed.documents[0]!.id } });
  assert.equal(open.status, 403);
  const session = await api("GET", "/cases/ho-so-hen-gio/session", { player: PLAYER_A });
  assert.equal(session.status, 200);
  assert.equal(session.json.locked, true);
  assert.equal(session.json.session, null);

  // Tới giờ mở: tự động chơi được
  upsertCase({ ...scheduled, unlock_at: Date.now() - 1000 } as any);
  const listOpen = await api("GET", "/cases");
  assert.equal(listOpen.json.cases.find((x: any) => x.slug === "ho-so-hen-gio").sealed, false);
  const started = await api("POST", "/cases/ho-so-hen-gio/start", { player: PLAYER_A, body: {} });
  assert.equal(started.status, 200);

  deleteCase("case_test_scheduled");
  assert.ok(!listCases({ includeAll: true }).some((x) => x.id === "case_test_scheduled"));
});

test("Thống kê lượt chơi theo vụ án và cập nhật tên hiển thị không tạo phiên mới", async () => {
  const list = await api("GET", "/cases");
  const item = list.json.cases.find((x: any) => x.slug === SLUG);
  assert.ok(item.playCount >= 1, "phải ghi nhận lượt chơi từ các test trước");
  assert.ok(item.completionCount >= 1, "phải ghi nhận lượt hoàn thành");
  assert.ok(list.json.stats.plays >= item.playCount);
  assert.ok(list.json.stats.players >= 1);

  const player = "rename_player_01";
  const before = await api("GET", "/me", { player });
  assert.equal(before.status, 200);
  assert.equal(before.json.sessions.length, 0);
  const rename = await api("PATCH", "/me", { player, body: { displayName: "  Thám tử Bóng Đêm  " } });
  assert.equal(rename.status, 200);
  assert.equal(rename.json.player.display_name, "Thám tử Bóng Đêm");
  const after = await api("GET", "/me", { player });
  assert.equal(after.json.player.display_name, "Thám tử Bóng Đêm");
  assert.equal(after.json.sessions.length, 0, "đổi tên không được tạo phiên chơi");
  const invalid = await api("PATCH", "/me", { player, body: { displayName: "   " } });
  assert.equal(invalid.status, 400);
  const noPlayer = await api("PATCH", "/me", { body: { displayName: "Ai đó" } });
  assert.equal(noPlayer.status, 400);
});

test("Flow v2: đoạn mở đầu + menu công khai theo dữ liệu từng vụ (CASE-002 đúng nội dung đã duyệt)", async () => {
  const res = await api("GET", "/cases/tin-nhan-luc-02-17");
  assert.equal(res.status, 200);
  const c = res.json.case;
  assert.equal(c.flowVersion, 2);
  assert.equal(c.intro.sceneLabel, "Tổng đài 113 · 03/03, sáng sớm");
  assert.equal(c.intro.backgroundImage, "/img/case2/intro.png");
  assert.equal(c.intro.audioUrl, "/img/case2/intro.mp3");
  assert.deepEqual(
    c.intro.lines.map((l: any) => [l.speaker, l.text]),
    [
      ["Tổng đài 113", "113 xin nghe. Anh cần báo tin gì?"],
      ["Khoa", "Alo... tôi muốn báo một trường hợp khẩn cấp. Bạn tôi mất liên lạc, tôi vừa phát hiện anh ấy nằm bất tỉnh trong căn hộ."],
      ["Trực ban", "Anh bình tĩnh. Anh cho tôi biết tên và địa chỉ nơi xảy ra sự việc."],
      ["Khoa", "Tôi là Khoa. Tôi đang ở chung cư The Vista, khu căn hộ... Bạn tôi tên Bảo."],
      ["Trực ban", "Anh đang ở trong căn hộ hay bên ngoài? Có ai khác ở đó không?"],
      ["Khoa", "Tôi đang ở trong căn hộ. Bảo vệ đang lên cùng tôi."],
      ["Trực ban", "Anh phát hiện tình trạng của bạn mình như thế nào?"],
      ["Khoa", "Tôi gọi Bảo mãi không được. Lần cuối tôi liên lạc với nó là lúc 02:17. Nó nhắn là đang mệt, bảo tôi đừng qua."],
      ["Trực ban", "Sau tin nhắn đó, anh có liên lạc lại được lần nào không?"],
      ["Khoa", "Không. Tôi gọi liên tục nhưng không ai nghe máy. Tôi thấy có gì đó không ổn nên mới đến đây."],
      ["Trực ban", "Anh đã vào trong căn hộ chưa? Người đó hiện có tỉnh táo không?"],
      ["Khoa", "Anh ấy nằm dưới sàn. Tôi gọi nhưng không thấy phản ứng."],
      ["Trực ban", "Tôi đã ghi nhận thông tin. Anh giữ nguyên hiện trường, đừng tự ý di chuyển đồ vật. Tôi sẽ điều phối lực lượng đến."],
      ["Bảo vệ", "Anh Khoa... anh ơi..."],
      ["Khoa", "Sao vậy?"],
      ["Bảo vệ", "Anh ấy... hình như không còn thở."],
      ["Khoa", "Alo! Anh nghe thấy không? Gọi cấp cứu đi! Làm ơn!"],
      ["Trực ban", "Anh Khoa, giữ máy. Tôi sẽ phối hợp thông báo cấp cứu y tế. Anh đừng ngắt cuộc gọi."],
      ["Khoa", "Anh ấy vừa còn nhắn tin với tôi... mới mấy tiếng trước thôi..."],
    ],
  );
  assert.equal(c.menu, null);

  const other = await api("GET", "/cases/tieng-dan-luc-nua-dem");
  assert.equal(other.status, 200);
  assert.equal(other.json.case.flowVersion, 2);
  assert.equal(other.json.case.intro, null, "vụ không khai đoạn mở đầu thì không có intro");
  assert.equal(other.json.case.menu, null, "menu dùng mặc định phía UI");

  const bad = JSON.parse(JSON.stringify(seedCase("tin-nhan-luc-02-17")));
  bad.intro = { lines: [{ speaker: "", text: "" }] };
  const { assertValidDetectiveCase } = await import("../src/services/detective/validateCase.js");
  assert.throws(() => assertValidDetectiveCase(bad), /intro\.lines\[0\]/);
});

test("Flow v2: bắt đầu lại (reset) xóa tiến độ thật, khóa lại phong bì và đưa điểm về 0", async () => {
  const slug = "tin-nhan-luc-02-17";
  const player = "reset_tester_01";
  const start = await api("POST", `/cases/${slug}/start`, { player, body: {} });
  assert.equal(start.status, 200);
  const sessionId = start.json.session.id;

  const unseal = await api("POST", `/cases/${slug}/unseal-bundle`, { player, body: { chapterId: "c1", bundleId: "b1" } });
  assert.equal(unseal.status, 200);
  const opened = await api("POST", `/cases/${slug}/open-document`, { player, body: { documentId: "d1" } });
  assert.equal(opened.status, 200);
  const hint = await api("POST", `/cases/${slug}/hint`, { player, body: { hintId: "h1" } });
  assert.equal(hint.status, 200);
  const notes = await api("POST", `/cases/${slug}/progress`, { player, body: { notes: "ghi chú trước khi bắt đầu lại", phase: "investigation" } });
  assert.equal(notes.status, 200);

  const before = await api("GET", `/cases/${slug}/session`, { player });
  assert.ok(before.json.progress.opened_documents.includes("d1"));
  const gBefore = await api("GET", `/cases/${slug}/gate-status`, { player });
  assert.ok(gBefore.json.score > 0);

  const noPlayer = await api("POST", `/cases/${slug}/reset`, { body: {} });
  assert.equal(noPlayer.status, 400);

  const reset = await api("POST", `/cases/${slug}/reset`, { player, body: {} });
  assert.equal(reset.status, 200);
  assert.equal(reset.json.session.id, sessionId, "reset giữ nguyên bản ghi phiên của người chơi");
  assert.equal(reset.json.session.status, "active");
  assert.equal(reset.json.session.current_chapter, 1);
  assert.equal(reset.json.session.score_total, 0);
  assert.deepEqual(reset.json.session.hints_used, []);
  assert.deepEqual(reset.json.progress.opened_documents, []);
  assert.deepEqual(reset.json.progress.collected_evidence, []);
  assert.deepEqual(reset.json.progress.board_links, []);
  assert.deepEqual(reset.json.progress.asked_questions, {});
  assert.deepEqual(reset.json.progress.timeline_order, []);
  assert.deepEqual(reset.json.progress.verdict_draft, {});
  assert.equal(reset.json.progress.phase, "briefing");
  assert.equal(reset.json.progress.notes, "");
  assert.deepEqual(reset.json.documents, []);
  assert.deepEqual(reset.json.replies, {});
  assert.deepEqual(reset.json.hints, []);

  const after = await api("GET", `/cases/${slug}/session`, { player });
  assert.deepEqual(after.json.progress, reset.json.progress);
  const gAfter = await api("GET", `/cases/${slug}/gate-status`, { player });
  assert.equal(gAfter.json.score, 0);
  assert.deepEqual(gAfter.json.scoreBreakdown, { evidence: 0, contradictions: 0, deduction: 0, hintPenalty: 0, gatePenalty: 0 });

  // Phong bì niêm phong phải bị khóa lại sau khi bắt đầu lại.
  const blocked = await api("POST", `/cases/${slug}/open-document`, { player, body: { documentId: "d1" } });
  assert.equal(blocked.status, 400);
  assert.match(blocked.json.error, /niêm phong/);
});

test("Ghi chú tự do trên bảng (board notes): nối đinh, lặp lại bị trùng, xóa, reset xóa", async () => {
  const slug = "can-phong-khoa-kin";
  const c = seedCase(slug);
  const player = "boardnote_tester";
  const start = await api("POST", `/cases/${slug}/start`, { player, body: {} });
  assert.equal(start.status, 200);

  const docId = `doc:${c.documents[0].id}`;
  const susId = `sus:${c.suspects[0].id}`;
  assert.ok(docId && susId && docId !== susId);

  const badSelf = await api("POST", `/cases/${slug}/board-note`, { player, body: { a: docId, b: docId } });
  assert.equal(badSelf.status, 400);
  const badCard = await api("POST", `/cases/${slug}/board-note`, { player, body: { a: docId, b: "doc:khong-tồn-tại" } });
  assert.equal(badCard.status, 400);

  const add = await api("POST", `/cases/${slug}/board-note`, { player, body: { a: docId, b: susId } });
  assert.equal(add.status, 200);
  assert.equal(add.json.ok, true);
  assert.equal(add.json.notes.length, 1);
  const note = add.json.note;
  assert.equal(note.a, docId);
  assert.equal(note.b, susId);

  // Thêm lại cùng cặp: không tạo trùng.
  const dup = await api("POST", `/cases/${slug}/board-note`, { player, body: { a: docId, b: susId } });
  assert.equal(dup.status, 200);
  assert.equal(dup.json.notes.length, 1);

  // Ghi chú không ảnh hưởng điểm (không trừ điểm).
  const g = await api("GET", `/cases/${slug}/gate-status`, { player });
  assert.equal(g.json.score, 0);

  // Xóa bằng id.
  const del = await api("DELETE", `/cases/${slug}/board-note`, { player, body: { id: note.id } });
  assert.equal(del.status, 200);
  assert.deepEqual(del.json.notes, []);
  assert.equal(del.json.removed.a, docId);

  // Vẫn có thể thêm rồi reset xóa hết board notes.
  const add2 = await api("POST", `/cases/${slug}/board-note`, { player, body: { a: docId, b: susId } });
  assert.equal(add2.json.notes.length, 1);
  const reset = await api("POST", `/cases/${slug}/reset`, { player, body: {} });
  assert.equal(reset.status, 200);
  assert.deepEqual(reset.json.progress.board_notes, []);
});


test("Câu hỏi điều tra theo chặng (gate.task): chấm 5 dạng, ẩn đáp án, trừ đúng penalty, lưu tiến độ", async () => {
  const { checkChapterTask } = await import("../src/services/detective/engine.js");
  const { assertValidDetectiveCase } = await import("../src/services/detective/validateCase.js");
  const seed = seedCase(SLUG);
  const chapterId = "c1";
  const docId = "d1";
  const task = {
    id: "task_test_1", type: "audit_stamps", stage: 1, speaker: "Trung tá", title: "Rà soát", subtitle: "Đối chiếu hồ sơ",
    hint: "Manh mối bí mật chỉ server biết", penalty: 30,
    options: [{ id: "o1", label: "Nhận định 1" }, { id: "o2", label: "Nhận định 2" }],
    answer: { o1: "proven", o2: "refuted" },
  };
  const clone: any = JSON.parse(JSON.stringify(seed));
  clone.id = "case_test_task"; clone.slug = "thu-nghiem-cau-hoi"; clone.code = "CASE-TEST-TASK"; clone.title = "Thử nghiệm câu hỏi"; clone.status = "published";
  clone.chapters = clone.chapters.map((ch: any) => ch.id === chapterId ? { ...ch, gate: { ...(ch.gate ?? {}), readDocIds: [docId], task } } : ch);
  assertValidDetectiveCase(clone);
  upsertCase(clone);

  const mk = (t: any) => ({ ...clone, chapters: [{ ...clone.chapters[0], gate: { readDocIds: [docId], task: t } }] }) as any;
  assert.equal(checkChapterTask(mk({ id: "t2", type: "suspect_lineup", title: "Chọn người", options: [{ id: "s1", label: "A" }, { id: "s2", label: "B" }], answer: "s2" }), chapterId, "t2", { optionId: "s2" }).correct, true);
  assert.equal(checkChapterTask(mk({ id: "t3", type: "mcq", title: "Chọn đáp án", options: [{ id: "a", label: "A" }, { id: "b", label: "B" }], answer: "b" }), chapterId, "t3", { optionId: "b" }).correct, true);
  const twoTask = { id: "t4", type: "two_testimonies", title: "Hai lời khai", options: [{ id: "x1", label: "L1", personId: "p1" }, { id: "x2", label: "L2", personId: "p1" }, { id: "x3", label: "L3", personId: "p2" }], answer: [["x1", "x3"]] };
  assert.equal(checkChapterTask(mk(twoTask), chapterId, "t4", { optionIds: ["x3", "x1"] }).correct, true);
  assert.equal(checkChapterTask(mk(twoTask), chapterId, "t4", { optionIds: ["x1", "x2"] }).ok, false);
  assert.equal(checkChapterTask(mk({ id: "t5", type: "contradiction_pair", title: "Đối chiếu", options: [{ id: "d1", label: "D1", docId: "d1" }, { id: "d2", label: "D2", docId: "d2" }], answer: ["d1", "d2"] }), chapterId, "t5", { optionIds: ["d2", "d1"] }).correct, true);

  const pub = await api("GET", `/cases/${clone.slug}`);
  assert.equal(pub.status, 200);
  const raw = JSON.stringify(pub.json.case);
  assert.ok(!raw.includes("Manh mối bí mật"), "không lộ hint");
  assert.ok(!raw.includes('"answer"'), "không lộ answer");
  assert.equal(pub.json.case.chapters.find((ch: any) => ch.id === chapterId).gate.task.hasHint, true);

  const player = "task_tester_01";
  await api("POST", `/cases/${clone.slug}/start`, { player, body: {} });
  await api("POST", `/cases/${clone.slug}/unseal-bundle`, { player, body: { chapterId, bundleId: "b1" } });
  const opened = await api("POST", `/cases/${clone.slug}/open-document`, { player, body: { documentId: docId } });
  assert.equal(opened.status, 200);

  const g0 = await api("GET", `/cases/${clone.slug}/gate-status`, { player });
  assert.equal(g0.json.gates[chapterId].taskRequired, true);
  assert.equal(g0.json.gates[chapterId].taskPassed, false);

  const wrong = await api("POST", `/cases/${clone.slug}/check-task`, { player, body: { chapterId, taskId: task.id, response: { verdicts: { o1: "refuted", o2: "refuted" } } } });
  assert.equal(wrong.status, 200);
  assert.equal(wrong.json.correct, false);
  assert.equal(wrong.json.penalty, 30);
  assert.equal(wrong.json.totalPenalty, 30);

  const hint = await api("POST", `/cases/${clone.slug}/task-hint`, { player, body: { chapterId, taskId: task.id } });
  assert.equal(hint.status, 200);
  assert.equal(hint.json.hint, "Manh mối bí mật chỉ server biết");
  assert.equal(hint.json.charged, true);
  assert.equal(hint.json.totalPenalty, 60);
  const hintAgain = await api("POST", `/cases/${clone.slug}/task-hint`, { player, body: { chapterId, taskId: task.id } });
  assert.equal(hintAgain.json.charged, false);
  assert.equal(hintAgain.json.totalPenalty, 60);

  const right = await api("POST", `/cases/${clone.slug}/check-task`, { player, body: { chapterId, taskId: task.id, response: { verdicts: { o1: "proven", o2: "refuted" } } } });
  assert.equal(right.status, 200);
  assert.equal(right.json.correct, true);
  assert.equal(right.json.totalPenalty, 60);
  const again = await api("POST", `/cases/${clone.slug}/check-task`, { player, body: { chapterId, taskId: task.id, response: { verdicts: { o1: "refuted", o2: "refuted" } } } });
  assert.equal(again.json.alreadyPassed, true);
  assert.equal(again.json.totalPenalty, 60, "đã qua thì không trừ thêm");

  const g1 = await api("GET", `/cases/${clone.slug}/gate-status`, { player });
  assert.equal(g1.json.gates[chapterId].taskPassed, true);
  assert.equal(g1.json.gates[chapterId].taskPenalty, 60);
  assert.equal(g1.json.gates[chapterId].taskHintUsed, true);
  assert.equal(g1.json.scoreBreakdown.gatePenalty, 60);
  const b = g1.json.scoreBreakdown;
  assert.equal(g1.json.score, Math.max(0, b.evidence + b.contradictions + b.deduction - b.hintPenalty - b.gatePenalty));

  deleteCase("case_test_task");
});

test("Seed: mọi chặng có gate.task đều chấm đúng đáp án theo dạng và không lộ hint/answer", async () => {
  const { checkChapterTask } = await import("../src/services/detective/engine.js");
  const cases = listCases({ includeAll: true });
  let taskCount = 0;
  for (const c of cases) {
    for (const ch of (c.chapters ?? []) as any[]) {
      const t = ch.gate?.task;
      if (!t) continue;
      taskCount++;
      const answer = t.answer;
      const options: any[] = t.options ?? [];
      let response: any;
      if (t.type === "audit_stamps") response = { verdicts: answer };
      else if (t.type === "suspect_lineup" || t.type === "mcq") response = { optionId: Array.isArray(answer) ? answer[0] : answer };
      else {
        const pair = Array.isArray(answer[0]) ? answer[0] : answer;
        response = { optionIds: [pair[1], pair[0]] };
      }
      const graded = checkChapterTask(c, ch.id, t.id, response);
      assert.equal(graded.ok, true, `${c.code}/${ch.id} phải chấm được`);
      assert.equal((graded as any).correct, true, `${c.code}/${ch.id} đáp án mẫu phải đúng`);
      if (t.type === "two_testimonies") {
        const ids: [string, string] = response.optionIds;
        const picked = options.filter((o) => ids.includes(o.id));
        const who = (o: any) => o?.personId ?? o?.personName;
        assert.equal(picked.length, 2);
        assert.notEqual(who(picked[0]), who(picked[1]), `${c.code}/${ch.id} hai lời khai phải khác người`);
      }
      const pub = await api("GET", `/cases/${c.slug}`);
      assert.equal(pub.status, 200);
      const pc = pub.json.case.chapters.find((x: any) => x.id === ch.id);
      assert.equal(pc.gate.task.id, t.id);
      assert.equal(pc.gate.task.answer, undefined, "không lộ answer");
      assert.equal(pc.gate.task.hint, undefined, "không lộ hint");
    }
  }
  assert.ok(taskCount >= 20, `phải có câu hỏi cho hầu hết các chặng (hiện có ${taskCount})`);
});
