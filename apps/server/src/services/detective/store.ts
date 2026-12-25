import { randomUUID } from "node:crypto";
import { all, one, parseJson, run, toJson, transaction } from "../../db/index.js";
import type { DetectiveCaseRecord, DetectiveCaseStatus } from "./types.js";
import { DETECTIVE_SEED_CASES } from "./seedCases.js";
import { assertValidDetectiveCase } from "./validateCase.js";

const now = () => Date.now();
const uid = (p: string) => `${p}_${randomUUID().slice(0, 8)}${Date.now().toString(36).slice(-4)}`;

type CaseRow = {
  id: string; slug: string; code: string; title: string; subtitle: string; description: string;
  cover_image: string; thumb_image: string; location: string; time_label: string;
  difficulty: string; duration_minutes: number; tags: string; status: string;
  is_daily: number; is_featured: number; sort_order: number;
  briefing: string; victim: string; chapters: string; suspects: string; documents: string;
  evidence: string; dialogues: string; board_rules: string; timeline: string; hints: string;
  verdict_rules: string; solution: string; scoring: string; unlock_at: number | null;
  intro: string | null; menu: string | null;
  published_at: number | null; created_at: number; updated_at: number;
};

const parseCase = (row: CaseRow): DetectiveCaseRecord => ({
  ...row,
  difficulty: row.difficulty as DetectiveCaseRecord["difficulty"],
  status: row.status as DetectiveCaseStatus,
  tags: parseJson(row.tags, [] as string[]),
  intro: parseJson(row.intro, null) ?? undefined,
  menu: parseJson(row.menu, null) ?? undefined,
  briefing: parseJson(row.briefing, { summary: "", mission: "", location: "", timeLabel: "", hook: "" }),
  victim: parseJson(row.victim, { name: "", role: "", bio: "" }),
  chapters: parseJson(row.chapters, []),
  suspects: parseJson(row.suspects, []),
  documents: parseJson(row.documents, []),
  evidence: parseJson(row.evidence, []),
  dialogues: parseJson(row.dialogues, {}),
  board_rules: parseJson(row.board_rules, []),
  timeline: parseJson(row.timeline, []),
  hints: parseJson(row.hints, []),
  verdict_rules: parseJson(row.verdict_rules, { culpritId: "", motiveKeywords: [] as string[], methodKeywords: [] as string[], requiredEvidenceIds: [] as string[], minEvidenceToPass: 1 }),
  solution: parseJson(row.solution, { culpritId: "", culpritName: "", motive: "", method: "", summary: "", keyContradictions: [] as string[], evidenceExplanations: [] as Array<{ evidenceId: string; explanation: string }>, timelineExplanation: "" }),
  scoring: parseJson(row.scoring, { total: 1000, evidence: 250, contradictions: 200, deduction: 250, verdict: 200, method: 100 }),
});

export const ensureDetectiveSeed = (): void => {
  const existing = one<{ c: number }>("SELECT COUNT(*) as c FROM detective_cases");
  const ts = now();
  if ((existing?.c ?? 0) === 0) {
    transaction(() => {
      for (const c of DETECTIVE_SEED_CASES) {
        assertValidDetectiveCase(c);
        run(
          `INSERT INTO detective_cases (id,slug,code,title,subtitle,description,cover_image,thumb_image,location,time_label,difficulty,duration_minutes,tags,status,is_daily,is_featured,sort_order,briefing,victim,chapters,suspects,documents,evidence,dialogues,board_rules,timeline,hints,verdict_rules,solution,scoring,published_at,created_at,updated_at,unlock_at,intro,menu)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          c.id, c.slug, c.code, c.title, c.subtitle, c.description, c.cover_image, c.thumb_image, c.location, c.time_label, c.difficulty, c.duration_minutes,
          toJson(c.tags), c.status, c.is_daily, c.is_featured, c.sort_order, toJson(c.briefing), toJson(c.victim), toJson(c.chapters), toJson(c.suspects),
          toJson(c.documents), toJson(c.evidence), toJson(c.dialogues), toJson(c.board_rules), toJson(c.timeline), toJson(c.hints), toJson(c.verdict_rules), toJson(c.solution), toJson(c.scoring),
          c.published_at ?? ts, ts, ts, c.unlock_at ?? null, c.intro ? toJson(c.intro) : null, c.menu ? toJson(c.menu) : null,
        );
      }
      // default achievements
      const achievements = [
        ["first_case","Vụ đầu tiên","Hoàn thành vụ án đầu tiên.","badge"],
        ["perfect_case","Phá án hoàn hảo","Đạt 1000 điểm trong một vụ án.","star"],
        ["no_hints","Thám tử bản lĩnh","Hoàn thành vụ án không dùng gợi ý.","shield"],
        ["three_cases","Thám tử chuyên nghiệp","Hoàn thành 3 vụ án.","trophy"],
        ["fast_mind","Tư duy sắc bén","Tìm đủ tất cả chứng cứ quan trọng trong một vụ.","brain"],
      ] as const;
      for (const [id,title,description,icon] of achievements) {
        run("INSERT OR IGNORE INTO detective_achievements (id,title,description,icon) VALUES (?,?,?,?)", id,title,description,icon);
      }
    });
    return;
  }

  // Dev/migration: keep CASE-002 seed in sync and reset its old progress when flowVersion 2 is introduced.
  const v2Seeds = DETECTIVE_SEED_CASES.filter((c) => (c as any).flowVersion === 2);
  if (v2Seeds.length === 0) return;
  transaction(() => {
    for (const c of v2Seeds) {
      assertValidDetectiveCase(c);
      const row = one<{ chapters: string }>("SELECT chapters FROM detective_cases WHERE id = ?", c.id);
      const alreadyV2 = row ? (() => { try { const ch = JSON.parse(row.chapters || "[]"); return Array.isArray(ch) && !!ch[0]?.unlocks; } catch { return false; } })() : false;
      if (alreadyV2) continue;
      upsertCase(c);
      run("DELETE FROM detective_progress WHERE session_id IN (SELECT id FROM detective_sessions WHERE case_id = ?)", c.id);
      run("DELETE FROM detective_sessions WHERE case_id = ?", c.id);
    }
  });
};

export const listCases = (opts?: { status?: string; includeAll?: boolean }): DetectiveCaseRecord[] => {
  const rows = opts?.includeAll
    ? all<CaseRow>("SELECT * FROM detective_cases ORDER BY sort_order DESC, updated_at DESC")
    : all<CaseRow>("SELECT * FROM detective_cases WHERE status = ? ORDER BY sort_order DESC, updated_at DESC", opts?.status ?? "published");
  return rows.map(parseCase);
};

export const getCaseBySlug = (slug: string): DetectiveCaseRecord | null => {
  const row = one<CaseRow>("SELECT * FROM detective_cases WHERE slug = ?", slug);
  return row ? parseCase(row) : null;
};
export const getCaseById = (id: string): DetectiveCaseRecord | null => {
  const row = one<CaseRow>("SELECT * FROM detective_cases WHERE id = ?", id);
  return row ? parseCase(row) : null;
};

export const upsertCase = (input: Partial<DetectiveCaseRecord> & { id?: string; slug: string; code: string; title: string }): DetectiveCaseRecord => {
  const ts = now();
  const id = input.id && getCaseById(input.id) ? input.id : (input.id ?? uid("case"));
  const existing = getCaseById(id);
  const c = {
    id,
    slug: input.slug,
    code: input.code,
    title: input.title,
    subtitle: input.subtitle ?? existing?.subtitle ?? "",
    description: input.description ?? existing?.description ?? "",
    cover_image: input.cover_image ?? existing?.cover_image ?? "",
    thumb_image: input.thumb_image ?? existing?.thumb_image ?? "",
    location: input.location ?? existing?.location ?? "",
    time_label: input.time_label ?? existing?.time_label ?? "",
    difficulty: input.difficulty ?? existing?.difficulty ?? "medium",
    duration_minutes: input.duration_minutes ?? existing?.duration_minutes ?? 30,
    tags: input.tags ?? existing?.tags ?? [],
    status: input.status ?? existing?.status ?? "draft",
    is_daily: input.is_daily ?? existing?.is_daily ?? 0,
    is_featured: input.is_featured ?? existing?.is_featured ?? 0,
    sort_order: input.sort_order ?? existing?.sort_order ?? 0,
    briefing: input.briefing ?? existing?.briefing ?? { summary:"",mission:"",location:"",timeLabel:"",hook:"" },
    victim: input.victim ?? existing?.victim ?? { name:"",role:"",bio:"" },
    chapters: input.chapters ?? existing?.chapters ?? [],
    suspects: input.suspects ?? existing?.suspects ?? [],
    documents: input.documents ?? existing?.documents ?? [],
    evidence: input.evidence ?? existing?.evidence ?? [],
    dialogues: input.dialogues ?? existing?.dialogues ?? {},
    board_rules: input.board_rules ?? existing?.board_rules ?? [],
    timeline: input.timeline ?? existing?.timeline ?? [],
    hints: input.hints ?? existing?.hints ?? [],
    verdict_rules: input.verdict_rules ?? existing?.verdict_rules ?? { culpritId:"", motiveKeywords:[], methodKeywords:[], requiredEvidenceIds:[], minEvidenceToPass:1 },
    solution: input.solution ?? existing?.solution ?? { culpritId:"", culpritName:"", motive:"", method:"", summary:"", keyContradictions:[], evidenceExplanations:[], timelineExplanation:"" },
    scoring: input.scoring ?? existing?.scoring ?? { total:1000,evidence:250,contradictions:200,deduction:250,verdict:200,method:100 },
    unlock_at: input.unlock_at !== undefined ? input.unlock_at : (existing?.unlock_at ?? null),
    published_at: input.status === "published" ? (existing?.published_at ?? ts) : (existing?.published_at ?? null),
    created_at: existing?.created_at ?? ts,
    updated_at: ts,
    flowVersion: (input as any).flowVersion ?? (existing as any)?.flowVersion,
    intro: input.intro !== undefined ? input.intro : existing?.intro,
    menu: input.menu !== undefined ? input.menu : existing?.menu,
  };
  if ((c as any).flowVersion === 2) assertValidDetectiveCase(c as any);
  run(`INSERT INTO detective_cases (id,slug,code,title,subtitle,description,cover_image,thumb_image,location,time_label,difficulty,duration_minutes,tags,status,is_daily,is_featured,sort_order,briefing,victim,chapters,suspects,documents,evidence,dialogues,board_rules,timeline,hints,verdict_rules,solution,scoring,published_at,created_at,updated_at,unlock_at,intro,menu)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET slug=excluded.slug,code=excluded.code,title=excluded.title,subtitle=excluded.subtitle,description=excluded.description,cover_image=excluded.cover_image,thumb_image=excluded.thumb_image,location=excluded.location,time_label=excluded.time_label,difficulty=excluded.difficulty,duration_minutes=excluded.duration_minutes,tags=excluded.tags,status=excluded.status,is_daily=excluded.is_daily,is_featured=excluded.is_featured,sort_order=excluded.sort_order,briefing=excluded.briefing,victim=excluded.victim,chapters=excluded.chapters,suspects=excluded.suspects,documents=excluded.documents,evidence=excluded.evidence,dialogues=excluded.dialogues,board_rules=excluded.board_rules,timeline=excluded.timeline,hints=excluded.hints,verdict_rules=excluded.verdict_rules,solution=excluded.solution,scoring=excluded.scoring,published_at=excluded.published_at,updated_at=excluded.updated_at,unlock_at=excluded.unlock_at,intro=excluded.intro,menu=excluded.menu`,
    c.id,c.slug,c.code,c.title,c.subtitle,c.description,c.cover_image,c.thumb_image,c.location,c.time_label,c.difficulty,c.duration_minutes,
    toJson(c.tags),c.status,c.is_daily?1:0,c.is_featured?1:0,c.sort_order,toJson(c.briefing),toJson(c.victim),toJson(c.chapters),toJson(c.suspects),toJson(c.documents),toJson(c.evidence),toJson(c.dialogues),toJson(c.board_rules),toJson(c.timeline),toJson(c.hints),toJson(c.verdict_rules),toJson(c.solution),toJson(c.scoring),c.published_at,c.created_at,c.updated_at,c.unlock_at ?? null,c.intro ? toJson(c.intro) : null,c.menu ? toJson(c.menu) : null);
  return getCaseById(id)!;
};

export const deleteCase = (id: string): void => { run("DELETE FROM detective_cases WHERE id = ?", id); };

export interface DetectivePlayer { id: string; display_name: string; avatar_key: string; created_at: number; last_seen_at: number; }
export const ensurePlayer = (id: string, name?: string): DetectivePlayer => {
  const ts = now();
  const existing = one<DetectivePlayer>("SELECT * FROM detective_players WHERE id = ?", id);
  if (existing) {
    run("UPDATE detective_players SET last_seen_at = ?, display_name = COALESCE(?, display_name) WHERE id = ?", ts, name ?? null, id);
    return { ...existing, last_seen_at: ts, display_name: name ?? existing.display_name };
  }
  const display = name?.trim() || `Thám tử ${id.slice(0, 4).toUpperCase()}`;
  run("INSERT INTO detective_players (id,display_name,avatar_key,created_at,last_seen_at) VALUES (?,?,?,?,?)", id, display, "rookie", ts, ts);
  return { id, display_name: display, avatar_key: "rookie", created_at: ts, last_seen_at: ts };
};
export const getPlayer = (id: string): DetectivePlayer | null => one<DetectivePlayer>("SELECT * FROM detective_players WHERE id = ?", id) ?? null;

/** Đổi tên hiển thị công khai của người chơi (không tạo phiên chơi mới). */
export const updatePlayerName = (id: string, name: string): DetectivePlayer | null => {
  const trimmed = name.trim().slice(0, 40);
  if (!trimmed) return null;
  run("UPDATE detective_players SET display_name = ?, last_seen_at = ? WHERE id = ?", trimmed, now(), id);
  return getPlayer(id);
};

export interface CaseEngagement { plays: number; completions: number; avgScore: number }
/** Thống kê lượt chơi theo vụ án — chỉ số tổng hợp, không lộ danh tính người chơi. */
export const getCaseEngagement = (): Record<string, CaseEngagement> => {
  const rows = all<{ case_id: string; plays: number; completions: number; avg_score: number | null }>(
    `SELECT case_id, COUNT(*) as plays,
            SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completions,
            AVG(CASE WHEN status = 'completed' THEN score_total END) as avg_score
     FROM detective_sessions GROUP BY case_id`);
  const out: Record<string, CaseEngagement> = {};
  for (const r of rows) out[r.case_id] = { plays: Number(r.plays) || 0, completions: Number(r.completions) || 0, avgScore: Math.round(Number(r.avg_score) || 0) };
  return out;
};

export interface PlatformStats { cases: number; plays: number; completions: number; players: number }
export const getPlatformStats = (): PlatformStats => {
  const cases = one<{ c: number }>("SELECT COUNT(*) as c FROM detective_cases WHERE status = 'published'");
  const plays = one<{ p: number; c: number }>(
    `SELECT COUNT(*) as p, COALESCE(SUM(CASE WHEN s.status = 'completed' THEN 1 ELSE 0 END), 0) as c
     FROM detective_sessions s JOIN detective_cases c ON c.id = s.case_id WHERE c.status = 'published'`);
  const players = one<{ c: number }>("SELECT COUNT(*) as c FROM detective_players");
  return { cases: Number(cases?.c) || 0, plays: Number(plays?.p) || 0, completions: Number(plays?.c) || 0, players: Number(players?.c) || 0 };
};

export interface DetectiveSessionRow {
  id: string; case_id: string; player_id: string; status: string; current_chapter: number;
  score_total: number; score_breakdown: string; verdict: string; hints_used: string;
  started_at: number; completed_at: number | null; updated_at: number;
}
export interface DetectiveProgressRow {
  session_id: string; collected_evidence: string; opened_documents: string; asked_questions: string;
  board_links: string; timeline_order: string; board_notes: string; notes: string; pinned_items: string;
  selected_suspect: string; verdict_draft: string; phase: string; updated_at: number;
}

export const getOrCreateSession = (caseId: string, playerId: string) => {
  const ts = now();
  let session = one<DetectiveSessionRow>("SELECT * FROM detective_sessions WHERE case_id = ? AND player_id = ?", caseId, playerId);
  if (!session) {
    const id = uid("ds");
    run("INSERT INTO detective_sessions (id,case_id,player_id,status,current_chapter,score_total,score_breakdown,verdict,hints_used,started_at,completed_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
      id, caseId, playerId, "active", 1, 0, "{}", "{}", "[]", ts, null, ts);
    run("INSERT INTO detective_progress (session_id,collected_evidence,opened_documents,asked_questions,board_links,timeline_order,board_notes,notes,pinned_items,selected_suspect,verdict_draft,phase,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
      id, "[]", "[]", "{}", "[]", "[]", "[]", "", "[]", "", "{}", "briefing", ts);
    session = one<DetectiveSessionRow>("SELECT * FROM detective_sessions WHERE id = ?", id)!;
  }
  const progress = one<DetectiveProgressRow>("SELECT * FROM detective_progress WHERE session_id = ?", session.id)!;
  return { session, progress };
};

export const getSessionByCaseAndPlayer = (caseId: string, playerId: string) => {
  const session = one<DetectiveSessionRow>("SELECT * FROM detective_sessions WHERE case_id = ? AND player_id = ?", caseId, playerId);
  if (!session) return null;
  const progress = one<DetectiveProgressRow>("SELECT * FROM detective_progress WHERE session_id = ?", session.id);
  if (!progress) return null;
  return { session, progress };
};

/** Bắt đầu lại vụ án: đưa phiên của người chơi về trạng thái ban đầu (giữ nguyên bản ghi phiên). */
export const resetSession = (caseId: string, playerId: string) => {
  const existing = one<DetectiveSessionRow>("SELECT * FROM detective_sessions WHERE case_id = ? AND player_id = ?", caseId, playerId);
  if (!existing) return getOrCreateSession(caseId, playerId);
  const ts = now();
  run("UPDATE detective_sessions SET status='active', current_chapter=1, score_total=0, score_breakdown='{}', verdict='{}', hints_used='[]', started_at=?, completed_at=NULL, updated_at=? WHERE id=?", ts, ts, existing.id);
  run("UPDATE detective_progress SET collected_evidence='[]', opened_documents='[]', asked_questions='{}', board_links='[]', timeline_order='[]', board_notes='[]', notes='', pinned_items='[]', selected_suspect='', verdict_draft='{}', phase='briefing', updated_at=? WHERE session_id=?", ts, existing.id);
  const session = one<DetectiveSessionRow>("SELECT * FROM detective_sessions WHERE id = ?", existing.id)!;
  const progress = one<DetectiveProgressRow>("SELECT * FROM detective_progress WHERE session_id = ?", existing.id)!;
  return { session, progress };
};

export const saveProgress = (sessionId: string, patch: Partial<{ collected_evidence: string[]; opened_documents: string[]; asked_questions: Record<string,string[]>; board_links: Array<{a:string;b:string;ruleId?:string;ok:boolean}>; timeline_order: string[]; board_notes: Array<{id:string;a:string;b:string}>; notes: string; pinned_items: string[]; selected_suspect: string; verdict_draft: Record<string,unknown>; phase: string; current_chapter: number; hints_used: string[] }>) => {
  const ts = now();
  const p = one<DetectiveProgressRow>("SELECT * FROM detective_progress WHERE session_id = ?", sessionId);
  if (!p) return;
  const merged = {
    collected_evidence: patch.collected_evidence ?? parseJson<string[]>(p.collected_evidence, []),
    opened_documents: patch.opened_documents ?? parseJson<string[]>(p.opened_documents, []),
    asked_questions: patch.asked_questions ?? parseJson<Record<string,string[]>>(p.asked_questions, {}),
    board_links: patch.board_links ?? parseJson<unknown[]>(p.board_links, []),
    timeline_order: patch.timeline_order ?? parseJson<string[]>(p.timeline_order, []),
    board_notes: patch.board_notes ?? parseJson<unknown[]>(p.board_notes, []),
    notes: patch.notes ?? p.notes,
    pinned_items: patch.pinned_items ?? parseJson<string[]>(p.pinned_items, []),
    selected_suspect: patch.selected_suspect ?? p.selected_suspect,
    verdict_draft: patch.verdict_draft ?? parseJson<Record<string,unknown>>(p.verdict_draft, {}),
    phase: patch.phase ?? p.phase,
  };
  run(`UPDATE detective_progress SET collected_evidence=?,opened_documents=?,asked_questions=?,board_links=?,timeline_order=?,board_notes=?,notes=?,pinned_items=?,selected_suspect=?,verdict_draft=?,phase=?,updated_at=? WHERE session_id=?`,
    toJson(merged.collected_evidence),toJson(merged.opened_documents),toJson(merged.asked_questions),toJson(merged.board_links),toJson(merged.timeline_order),toJson(merged.board_notes),merged.notes,toJson(merged.pinned_items),merged.selected_suspect,toJson(merged.verdict_draft),merged.phase,ts,sessionId);
  if (patch.current_chapter !== undefined || patch.hints_used) {
    const s = one<DetectiveSessionRow>("SELECT * FROM detective_sessions WHERE id = ?", sessionId);
    if (s) run("UPDATE detective_sessions SET current_chapter=?, hints_used=?, updated_at=? WHERE id=?", patch.current_chapter ?? s.current_chapter, toJson(patch.hints_used ?? parseJson(s.hints_used,[])), ts, sessionId);
  } else {
    run("UPDATE detective_sessions SET updated_at=? WHERE id=?", ts, sessionId);
  }
};

export const completeSession = (sessionId: string, scoreTotal: number, breakdown: Record<string,unknown>, verdict: Record<string,unknown>) => {
  const ts = now();
  run("UPDATE detective_sessions SET status='completed', score_total=?, score_breakdown=?, verdict=?, completed_at=?, updated_at=? WHERE id=?",
    scoreTotal, toJson(breakdown), toJson(verdict), ts, ts, sessionId);
};

export const listPlayerSessions = (playerId: string) => {
  return all<DetectiveSessionRow & { case_title: string; case_slug: string; case_code: string; case_thumb: string; case_difficulty: string; case_duration: number }>(
    `SELECT s.*, c.title as case_title, c.slug as case_slug, c.code as case_code, c.thumb_image as case_thumb, c.difficulty as case_difficulty, c.duration_minutes as case_duration
     FROM detective_sessions s JOIN detective_cases c ON c.id = s.case_id WHERE s.player_id = ? ORDER BY s.updated_at DESC`, playerId);
};

export const getLeaderboard = (limit = 20) => {
  return all<{ player_id: string; display_name: string; total_score: number; cases_completed: number; avg_score: number; last_seen_at: number }>(
    `SELECT p.id as player_id, p.display_name, COALESCE(SUM(s.score_total),0) as total_score, COUNT(CASE WHEN s.status='completed' THEN 1 END) as cases_completed,
            COALESCE(AVG(CASE WHEN s.status='completed' THEN s.score_total END),0) as avg_score, p.last_seen_at
     FROM detective_players p LEFT JOIN detective_sessions s ON s.player_id = p.id
     GROUP BY p.id HAVING cases_completed > 0
     ORDER BY total_score DESC, cases_completed DESC, last_seen_at DESC LIMIT ?`, limit);
};

export const getPlayerStats = (playerId: string) => {
  const row = one<{ total_score: number; cases_completed: number; cases_started: number; avg_score: number; best_score: number }>(
    `SELECT COALESCE(SUM(CASE WHEN status='completed' THEN score_total END),0) as total_score,
            COUNT(CASE WHEN status='completed' THEN 1 END) as cases_completed,
            COUNT(*) as cases_started,
            COALESCE(AVG(CASE WHEN status='completed' THEN score_total END),0) as avg_score,
            COALESCE(MAX(CASE WHEN status='completed' THEN score_total END),0) as best_score
     FROM detective_sessions WHERE player_id = ?`, playerId);
  const achievements = all<{ id: string; title: string; description: string; icon: string; unlocked_at: number }>(
    `SELECT a.id,a.title,a.description,a.icon,pa.unlocked_at FROM detective_player_achievements pa JOIN detective_achievements a ON a.id=pa.achievement_id WHERE pa.player_id=? ORDER BY pa.unlocked_at DESC`, playerId);
  return { ...(row ?? { total_score:0,cases_completed:0,cases_started:0,avg_score:0,best_score:0 }), achievements };
};

export const unlockAchievement = (playerId: string, achievementId: string) => {
  const ts = now();
  run("INSERT OR IGNORE INTO detective_player_achievements (player_id,achievement_id,unlocked_at) VALUES (?,?,?)", playerId, achievementId, ts);
};

export const listAchievements = () => all<{id:string;title:string;description:string;icon:string}>("SELECT * FROM detective_achievements ORDER BY id");
