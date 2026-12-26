export type DetectiveDifficulty = "easy" | "medium" | "hard";
export type DetectiveCaseStatus = "draft" | "in_review" | "published" | "archived";

export interface DetectiveBriefing {
  summary: string;
  mission: string;
  location: string;
  timeLabel: string;
  hook: string;
}

export interface DetectiveVictim {
  name: string;
  age?: number;
  role: string;
  bio: string;
  cause?: string;
  image?: string;
}

export interface DetectiveChapterGateQuestionOption {
  id: string;
  label: string;
}

export interface DetectiveChapterGateQuestion {
  id: string;
  prompt: string;
  options: DetectiveChapterGateQuestionOption[];
  /** Server-only. MUST NOT be sent to client. */
  correctOptionId: string;
}

export type DetectiveAssessmentVerdict = 'true' | 'false' | 'unknown';

export interface DetectiveChapterGateAssessmentItem {
  id: string;
  statement: string;
  /** Server-only. MUST NOT be sent to client. */
  correct: DetectiveAssessmentVerdict;
}

export interface DetectiveChapterGateAssessment {
  id: string;
  prompt?: string;
  items: DetectiveChapterGateAssessmentItem[];
}

export type DetectiveGateTaskType =
  | "audit_stamps"
  | "suspect_lineup"
  | "mcq"
  | "two_testimonies"
  | "contradiction_pair";

export type DetectiveAuditStampVerdict = "proven" | "refuted" | "unknown";

/**
 * Một lựa chọn/dòng dữ liệu dùng chung cho cả 5 dạng câu hỏi.
 * Trường nào dùng tùy theo `type`:
 * - audit_stamps: `id`, `label` (nhận định cần đóng dấu)
 * - suspect_lineup: `id`, `label` (tên nghi phạm), `image?`, `description?`
 * - mcq: `id`, `label` (nội dung đáp án)
 * - two_testimonies: `id`, `label` (lời khai), `personId`, `personName`, `role?`, `avatar?`
 * - contradiction_pair: `id`, `label`, `docId?` (mặc định = id), `code?`
 */
export interface DetectiveGateTaskOption {
  id: string;
  label: string;
  image?: string;
  description?: string;
  personId?: string;
  personName?: string;
  role?: string;
  avatar?: string;
  docId?: string;
  code?: string;
}

interface DetectiveGateTaskBase {
  /** Định danh câu hỏi trong chặng (duy nhất trong chặng). */
  id: string;
  /** Số/tên chặng hiển thị trên UI (mặc định lấy order của chương). */
  stage?: number | string;
  /** Người giao lệnh / người hỏi. */
  speaker?: string;
  speakerRole?: string;
  /** Câu hỏi lớn / yêu cầu chính. */
  title: string;
  subtitle?: string;
  /** Server-only. Chỉ trả về khi người chơi mở manh mối (bị trừ penalty). */
  hint?: string;
  /** Điểm trừ mỗi lần trả lời sai và mỗi lần mở manh mối. Mặc định 0. */
  penalty?: number;
  /** Nhãn thư mục hiển thị ở thanh gỗ (mặc định theo dạng câu hỏi). */
  badge?: string;
}

export interface DetectiveAuditStampsTask extends DetectiveGateTaskBase {
  type: "audit_stamps";
  options: DetectiveGateTaskOption[];
  /** Server-only. Map option.id -> kết luận đúng. */
  answer: Record<string, DetectiveAuditStampVerdict>;
}

export interface DetectiveSuspectLineupTask extends DetectiveGateTaskBase {
  type: "suspect_lineup";
  options: DetectiveGateTaskOption[];
  /** Server-only. Một hoặc nhiều option.id được chấp nhận. */
  answer: string | string[];
}

export interface DetectiveMcqTask extends DetectiveGateTaskBase {
  type: "mcq";
  options: DetectiveGateTaskOption[];
  /** Server-only. Một hoặc nhiều option.id được chấp nhận. */
  answer: string | string[];
}

export interface DetectiveTwoTestimoniesTask extends DetectiveGateTaskBase {
  type: "two_testimonies";
  options: DetectiveGateTaskOption[];
  /** Server-only. Cặp option.id đúng (không phân biệt thứ tự) hoặc danh sách cặp được chấp nhận. */
  answer: [string, string] | string[][];
}

export interface DetectiveContradictionPairTask extends DetectiveGateTaskBase {
  type: "contradiction_pair";
  options: DetectiveGateTaskOption[];
  /** Server-only. Cặp option.id đúng (không phân biệt thứ tự) hoặc danh sách cặp được chấp nhận. */
  answer: [string, string] | string[][];
}

export type DetectiveGateTask =
  | DetectiveAuditStampsTask
  | DetectiveSuspectLineupTask
  | DetectiveMcqTask
  | DetectiveTwoTestimoniesTask
  | DetectiveContradictionPairTask;

export interface DetectiveChapterGate {
  /** Doc ids that must be opened/read. Defaults to unlocks.docIds when omitted. */
  readDocIds?: string[];
  question?: DetectiveChapterGateQuestion;
  /** Pass if player correctly links ANY of these board_rules (and both evidence are revealed). */
  requiredLinkRuleIds?: string[];
  /** "Rà soát nhận định": mark each statement Đúng/Sai/Chưa đủ căn cứ. Server grades. */
  assessment?: DetectiveChapterGateAssessment;
  /**
   * Câu hỏi điều tra theo chặng (5 dạng, cấu hình JSON).
   * `hint` và `answer` chỉ nằm ở server, không bao giờ gửi xuống client.
   */
  task?: DetectiveGateTask;
}

export interface DetectiveChapterFileBundle {
  id: string;
  /** Mã phong bì hiển thị trên bảng (vd "HS-01"). Không khai thì ẩn dòng mã. */
  code?: string;
  label: string;
  docIds: string[];
}

export interface DetectiveChapterBriefingLine {
  speaker: string;
  role?: string;
  avatar?: string;
  text: string;
}

export interface DetectiveChapterUnlocks {
  docIds: string[];
  suspectIds?: string[];
  board?: boolean;
  timeline?: boolean;
  report?: boolean;
  notebook?: boolean;
  hints?: boolean;
}

/** Flow v2: một câu thoại trong đoạn mở đầu (hiện lần lượt kèm tên người nói). */
export interface DetectiveIntroLine {
  speaker: string;
  role?: string;
  /** Ảnh chân dung nhỏ (tùy chọn). Thiếu thì hiển thị chữ cái đầu của tên người nói. */
  avatar?: string;
  text: string;
  /** Thời lượng hiển thị câu này (giây). Thiếu thì dùng lineDurationSeconds hoặc ước lượng theo độ dài câu. */
  durationSeconds?: number;
}

/** Flow v2: đoạn mở đầu toàn màn hình. Thiếu ảnh/âm thanh thì vẫn chạy với nền tối, im lặng. */
export interface DetectiveCaseIntro {
  /** Nhãn bối cảnh ở đầu đoạn mở đầu, vd "Tổng đài 113 · 03/03, sáng sớm". */
  sceneLabel?: string;
  /** Ảnh nền toàn màn hình (1920×1080). Thiếu thì dùng nền tối. */
  backgroundImage?: string;
  /** Âm thanh/nhạc nền. Chỉ phát sau khi người chơi bấm. Thiếu thì chạy im lặng. */
  audioUrl?: string;
  /** Thời lượng dự kiến của tệp âm thanh (giây). */
  audioDurationSeconds?: number;
  /** Các câu thoại hiện lần lượt. */
  lines: DetectiveIntroLine[];
  /** Caption đồng bộ theo timestamp audio (giây hoặc "HH:MM:SS"). Nếu có, UI ưu tiên dùng captions thay cho timer lines. */
  captions?: Array<{ at: number | string; text: string; speaker?: string; role?: string }>;
  /** Nhãn nút bỏ qua (mặc định "Bỏ qua"). */
  skipLabel?: string;
  /** Nhãn nút bắt đầu phát (mặc định "Bắt đầu phát"). */
  startLabel?: string;
  /** Thời lượng mặc định mỗi câu (giây) nếu câu thoại không khai durationSeconds. */
  lineDurationSeconds?: number;
}

/** Flow v2: hướng dẫn chơi riêng của vụ (menu). Thiếu thì dùng hướng dẫn mặc định của luồng. */
export interface DetectiveCaseMenuGuide {
  title?: string;
  steps: string[];
}

/** Flow v2: màn menu vụ án. Mọi nhãn đều tùy chọn và có mặc định. */
export interface DetectiveCaseMenu {
  /** Ảnh bìa menu; thiếu thì dùng cover_image của vụ. */
  coverImage?: string;
  /** Tiêu đề menu; thiếu thì dùng title của vụ. */
  title?: string;
  /** Lời dẫn ngắn dưới tên vụ. */
  tagline?: string;
  startLabel?: string;
  continueLabel?: string;
  restartLabel?: string;
  replayIntroLabel?: string;
  exitLabel?: string;
  /** Câu hỏi xác nhận khi bắt đầu lại. */
  restartConfirm?: string;
  guide?: DetectiveCaseMenuGuide;
}

/** Flow v2: full-screen chapter transition. Missing fields fall back to chapter's existing briefing/title. */
export interface DetectiveChapterTransition {
  title?: string;
  /** Mốc thời gian/địa điểm hiển thị ở màn cập nhật vụ án. */
  timeLabel?: string;
  narrative?: string;
  /** Câu nhấn mạnh (vạch đỏ). */
  highlight?: string;
  /** Đoạn chuyển tiếp sang chặng sau. */
  nextLead?: string;
  /** Nội dung xổ xuống "Giải thích chặng". */
  explain?: string;
  backgroundImage?: string;
  buttonLabel?: string;
}

export interface DetectiveChapter {
  id: string;
  order: number;
  title: string;
  objective: string;
  unlockNote?: string;
  /** Flow v2: what becomes visible when this chapter is active/unlocked. */
  unlocks?: DetectiveChapterUnlocks;
  /** Flow v2: condition to pass this chapter. */
  gate?: DetectiveChapterGate;
  /** Flow v2: sealed file bundles shown at board corner; unseal to reveal docs. */
  fileBundles?: DetectiveChapterFileBundle[];
  /** Flow v2: short investigator briefing shown at chapter start. */
  briefingLine?: DetectiveChapterBriefingLine;
  /** Flow v2: optional full-screen transition shown when this chapter becomes active. */
  transition?: DetectiveChapterTransition;
}

export interface DetectiveSuspect {
  id: string;
  name: string;
  age?: number;
  role: string;
  avatar?: string;
  bio: string;
  alibi: string;
  motive?: string;
  traits?: string[];
}

export type DetectiveDocumentType =
  | "report" | "photo" | "message" | "email" | "diary" | "receipt" | "map" | "transcript" | "statement" | "note"
  | "chat" | "camera" | "cctv" | "testimony" | "interrogation"
  | "newspaper" | "handwriting" | "audio";

/** Viewer template override. If omitted, template is inferred from document type. */
export type DetectiveDocumentTemplate = "a4" | "a4-statement" | "photo" | "chat" | "receipt" | "newspaper" | "handwriting" | "audio";
/** Board/modal layout override. Inferred from type when omitted (receipt->receipt, message->chat). */
export type DetectiveDocumentLayout = "a4" | "receipt" | "chat" | "photo";

export interface DetectiveChatMeta {
  owner: string;
  contact: string;
  app?: "zalo" | "messenger" | "sms";
}

export interface DetectiveNewspaperMeta {
  masthead?: string;
  issue?: string;
  headline?: string;
  subhead?: string;
  byline?: string;
  dateline?: string;
}

export interface DetectiveDocument {
  id: string;
  title: string;
  type: DetectiveDocumentType;
  chapter: number;
  description?: string;
  image?: string;
  /** Nhiều ảnh (photo evidence). Nếu có, viewer ưu tiên hiển thị danh sách này. */
  images?: string[];
  content: string; // markdown-like/plain text
  tags?: string[];
  evidenceIds?: string[]; // evidence discoverable from this doc
  /** Mã hồ sơ hiển thị trên viewer (vd "C07-TL02"). Không khai thì lấy từ dòng "Số:" hoặc id. */
  code?: string;
  /** Template viewer ghi đè (tùy chọn). */
  template?: DetectiveDocumentTemplate;
  /** Layout vật thật trên board/modal (ưu tiên hơn template khi render card). */
  layout?: DetectiveDocumentLayout;
  /** Metadata chat (layout chat). */
  chatMeta?: DetectiveChatMeta;
  /** Nghi phạm là người khai (cho statement); dùng để hiện avatar trong ô trình bày. */
  declarantId?: string;
  /** Bản ghi âm (template audio). Không khai thì viewer hiện placeholder thiếu tệp. */
  audioUrl?: string;
  audioDurationSeconds?: number;
  /** Metadata báo giấy (template newspaper). Thiếu thì suy ra từ tiêu đề + nội dung. */
  newspaper?: DetectiveNewspaperMeta;
  /** Nội dung chia trang thủ công (chỉ trả về sau khi mở tài liệu). */
  pages?: string[];
}

export interface DetectiveEvidence {
  id: string;
  label: string;
  description: string;
  icon?: string;
  sourceDocId?: string;
  chapter: number;
  pointValue?: number;
  /** if true, must be found for full evidence score */
  critical?: boolean;
  /** Server-only. Verbatim excerpt (can be multi-line) that appears in source doc content. */
  sourceExcerpt?: string;
}

export interface DetectiveDialogueOption {
  id: string;
  label: string;
  response: string;
  revealEvidenceIds?: string[];
  revealNote?: string;
  nextOptions?: DetectiveDialogueOption[];
}

export interface DetectiveDialogueNode {
  suspectId: string;
  intro: string;
  options: DetectiveDialogueOption[];
}

export interface DetectiveBoardRule {
  id: string;
  a: string; // evidence id
  b: string; // evidence id
  explanation: string;
  unlockNote?: string;
  points?: number;
}

export interface DetectiveTimelineEvent {
  id: string;
  label: string;
  time: string; // display time
  order: number; // correct order index (1-based)
  detail?: string;
}

export interface DetectiveHint {
  id: string;
  level: 1 | 2 | 3 | 4 | 5;
  text: string;
  cost: number; // points deducted
  chapter?: number;
}

export interface DetectiveVerdictRules {
  culpritId: string;
  motiveKeywords: string[]; // accepted keywords/phrases (lowercase)
  methodKeywords: string[];
  requiredEvidenceIds: string[]; // evidence that should be cited
  minEvidenceToPass: number;
  acceptedCulpritIds?: string[]; // rare alternate accepted answers
}

export interface DetectiveSolution {
  culpritId: string;
  culpritName: string;
  motive: string;
  method: string;
  summary: string;
  keyContradictions: string[];
  evidenceExplanations: Array<{ evidenceId: string; explanation: string }>;
  timelineExplanation: string;
}

export interface DetectiveScoring {
  total: number;
  evidence: number;
  contradictions: number;
  deduction: number;
  verdict: number;
  method: number;
  hintPenaltyPerUse?: number; // fallback if hint.cost missing
}

export interface DetectiveCaseRecord {
  id: string;
  slug: string;
  code: string;
  title: string;
  subtitle: string;
  description: string;
  cover_image: string;
  thumb_image: string;
  location: string;
  time_label: string;
  difficulty: DetectiveDifficulty;
  duration_minutes: number;
  tags: string[];
  status: DetectiveCaseStatus;
  is_daily: number;
  is_featured: number;
  sort_order: number;
  briefing: DetectiveBriefing;
  victim: DetectiveVictim;
  chapters: DetectiveChapter[];
  suspects: DetectiveSuspect[];
  documents: DetectiveDocument[];
  evidence: DetectiveEvidence[];
  dialogues: Record<string, DetectiveDialogueNode>;
  board_rules: DetectiveBoardRule[];
  timeline: DetectiveTimelineEvent[];
  hints: DetectiveHint[];
  verdict_rules: DetectiveVerdictRules;
  solution: DetectiveSolution;
  scoring: DetectiveScoring;
  /** 2 = chapter unlock/gate flow (board-first). Missing/1 = legacy. */
  flowVersion?: number;
  /** Flow v2: đoạn mở đầu toàn màn hình (chạy tự động lần đầu, xem lại từ menu). */
  intro?: DetectiveCaseIntro;
  /** Flow v2: nội dung/nhãn của menu vụ án. */
  menu?: DetectiveCaseMenu;
  /** Thời điểm mở hồ sơ (epoch ms). Nếu lớn hơn hiện tại, vụ án đang "niêm phong" và chưa thể chơi. */
  unlock_at: number | null;
  published_at: number | null;
  created_at: number;
  updated_at: number;
}
