import { api } from "./api";

const KEY = "vlg_detective_player_id";
const NAME_KEY = "vlg_detective_player_name";

export const getDetectivePlayerId = (): string => {
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = `dp_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-6)}`;
    localStorage.setItem(KEY, id);
  }
  return id;
};

export const getDetectivePlayerName = (): string => localStorage.getItem(NAME_KEY) ?? "";
export const setDetectivePlayerName = (name: string) => localStorage.setItem(NAME_KEY, name.trim().slice(0, 40));

const withPlayer = (path: string) => {
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}playerId=${encodeURIComponent(getDetectivePlayerId())}`;
};

export const detectiveApi = {
  listCases: () => api.get<{ cases: any[]; stats?: { cases: number; plays: number; completions: number; players: number } }>("/detective/cases"),
  getCase: (slug: string) => api.get<{ case: any }>(`/detective/cases/${encodeURIComponent(slug)}`),
  leaderboard: () => api.get<{ entries: any[] }>("/detective/leaderboard"),
  me: () => api.get<{ player: any; stats: any; sessions: any[] }>(withPlayer("/detective/me")),
  updateMe: (displayName: string) => api.patch<{ player: any }>(withPlayer("/detective/me"), { displayName }),
  start: (slug: string) => api.post<any>(`/detective/cases/${encodeURIComponent(slug)}/start`, { playerId: getDetectivePlayerId(), playerName: getDetectivePlayerName() || undefined }),
  reset: (slug: string) => api.post<any>(`/detective/cases/${encodeURIComponent(slug)}/reset`, { playerId: getDetectivePlayerId() }),
  session: (slug: string) => api.get<any>(withPlayer(`/detective/cases/${encodeURIComponent(slug)}/session`)),
  openDocument: (slug: string, documentId: string) => api.post<any>(`/detective/cases/${encodeURIComponent(slug)}/open-document`, { playerId: getDetectivePlayerId(), documentId }),
  ask: (slug: string, suspectId: string, optionId: string) => api.post<any>(`/detective/cases/${encodeURIComponent(slug)}/ask`, { playerId: getDetectivePlayerId(), suspectId, optionId }),
  boardLink: (slug: string, a: any, b: any) => api.post<any>(`/detective/cases/${encodeURIComponent(slug)}/board-link`, { playerId: getDetectivePlayerId(), a, b }),
  boardNote: (slug: string, a: string, b: string) => api.post<any>(`/detective/cases/${encodeURIComponent(slug)}/board-note`, { playerId: getDetectivePlayerId(), a, b }),
  removeBoardNote: (slug: string, id: string) => api.del<any>(`/detective/cases/${encodeURIComponent(slug)}/board-note`, { playerId: getDetectivePlayerId(), id }),
  timeline: (slug: string, order: string[]) => api.post<any>(`/detective/cases/${encodeURIComponent(slug)}/timeline`, { playerId: getDetectivePlayerId(), order }),
  checkQuestion: (slug: string, chapterId: string, questionId: string, optionId: string) => api.post<any>(`/detective/cases/${encodeURIComponent(slug)}/check-question`, { playerId: getDetectivePlayerId(), chapterId, questionId, optionId }),
  checkAssessment: (slug: string, chapterId: string, assessmentId: string, answers: Array<{itemId:string; value:'true'|'false'|'unknown'}>) => api.post<any>(`/detective/cases/${encodeURIComponent(slug)}/check-assessment`, { playerId: getDetectivePlayerId(), chapterId, assessmentId, answers }),
  checkTask: (slug: string, chapterId: string, taskId: string, response: any) => api.post<any>(`/detective/cases/${encodeURIComponent(slug)}/check-task`, { playerId: getDetectivePlayerId(), chapterId, taskId, response }),
  taskHint: (slug: string, chapterId: string, taskId: string) => api.post<any>(`/detective/cases/${encodeURIComponent(slug)}/task-hint`, { playerId: getDetectivePlayerId(), chapterId, taskId }),
  unsealBundle: (slug: string, chapterId: string, bundleId: string) => api.post<any>(`/detective/cases/${encodeURIComponent(slug)}/unseal-bundle`, { playerId: getDetectivePlayerId(), chapterId, bundleId }),
  gateStatus: (slug: string, chapterId?: string) => {
    const base = withPlayer(`/detective/cases/${encodeURIComponent(slug)}/gate-status`);
    return api.get<any>(chapterId ? `${base}&chapterId=${encodeURIComponent(chapterId)}` : base);
  },
  progress: (slug: string, patch: any) => api.post<any>(`/detective/cases/${encodeURIComponent(slug)}/progress`, { playerId: getDetectivePlayerId(), ...patch }),
  hint: (slug: string, hintId: string) => api.post<any>(`/detective/cases/${encodeURIComponent(slug)}/hint`, { playerId: getDetectivePlayerId(), hintId }),
  verdict: (slug: string, payload: any) => api.post<any>(`/detective/cases/${encodeURIComponent(slug)}/verdict`, { playerId: getDetectivePlayerId(), ...payload }),
  solution: (slug: string) => api.get<any>(withPlayer(`/detective/cases/${encodeURIComponent(slug)}/solution`)),
  evidence: (slug: string) => api.get<{ evidence: any[] }>(withPlayer(`/detective/cases/${encodeURIComponent(slug)}/evidence`)),
};

export type DetectiveCase = any;
