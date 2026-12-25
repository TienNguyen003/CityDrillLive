import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Award, CheckCircle2, Gavel, XCircle } from "lucide-react";
import { detectiveApi } from "../../lib/detectiveApi";
import "./detectiveTokens.css";

export const CaseVerdictPanel = ({
  slug: slugProp,
  embedded,
  onClose,
}: {
  slug?: string;
  embedded?: boolean;
  onClose?: () => void;
}) => {
  const params = useParams();
  const slug = slugProp ?? params.slug ?? "";
  useEffect(() => {
    if (!embedded || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [embedded, onClose]);
  const [caseData, setCaseData] = useState<any>(null);
  const [progress, setProgress] = useState<any>(null);
  const [session, setSession] = useState<any>(null);
  const [evidence, setEvidence] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);
  const [solution, setSolution] = useState<any>(null);

  const [culpritId, setCulpritId] = useState("");
  const [motive, setMotive] = useState("");
  const [method, setMethod] = useState("");
  const [summary, setSummary] = useState("");
  const [citedEvidenceIds, setCitedEvidenceIds] = useState<string[]>([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [cRes, sRes, eRes] = await Promise.all([
          detectiveApi.getCase(slug),
          detectiveApi.session(slug),
          detectiveApi.evidence(slug).catch(() => ({ evidence: [] })),
        ]);
        if (!alive) return;
        setCaseData(cRes.case);
        setSession(sRes.session);
        setProgress(sRes.progress);
        setEvidence(eRes.evidence ?? []);
        const draft = sRes.progress?.verdict_draft ?? {};
        setCulpritId(draft.culpritId ?? sRes.progress?.selected_suspect ?? "");
        setMotive(draft.motive ?? "");
        setMethod(draft.method ?? "");
        setSummary(draft.summary ?? "");
        setCitedEvidenceIds(draft.citedEvidenceIds ?? []);
        if (sRes.session?.status === "completed") {
          const sol = await detectiveApi.solution(slug).catch(() => null);
          if (!alive) return;
          if (sol) {
            setResult(sol.result);
            setSolution(sol.solution);
          }
        }
      } catch (e: any) {
        if (alive) setError(e.message ?? "Lỗi tải dữ liệu");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug]);

  const toggleEvidence = (id: string) =>
    setCitedEvidenceIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const saveDraft = async () => {
    try {
      await detectiveApi.progress(slug, {
        verdict_draft: { culpritId, motive, method, summary, citedEvidenceIds },
        selected_suspect: culpritId,
        phase: "verdict",
      });
    } catch {}
  };

  const submit = async () => {
    if (!culpritId) {
      setError("Hãy chọn nghi phạm bạn cho là thủ phạm.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await saveDraft();
      const res = await detectiveApi.verdict(slug, { culpritId, motive, method, summary, citedEvidenceIds });
      setResult(res.result);
      setSolution(res.solution);
      setSession((s: any) => ({ ...s, status: "completed", score_total: res.result.total }));
    } catch (e: any) {
      setError(e.message ?? "Không thể nộp kết luận");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading)
    return (
      <div className="detective-theme min-h-screen">
        <div className="mx-auto max-w-6xl px-5 py-16 md:px-8">
          <div className="dc-panel h-96 animate-pulse" />
        </div>
      </div>
    );
  if (!caseData)
    return (
      <div className="detective-theme min-h-screen">
        <div className="mx-auto max-w-6xl px-5 py-16 md:px-8">
          <div className="dc-panel p-8 text-[#8793A2]">{error ?? "Không tìm thấy vụ án."}</div>
        </div>
      </div>
    );

  const c = caseData;
  const done = session?.status === "completed" && result && solution;

  const inner = (
    <div className={embedded ? "mx-auto max-w-6xl px-5 py-8 md:px-8" : "mx-auto max-w-6xl px-5 py-10 md:px-8 md:py-14"}>
      {!embedded && null}

      {error && (
        <div className="mt-5 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {!done ? (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-5">
            <div className="dc-panel p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C6A36A]">1. Thủ phạm</p>
              <p className="mt-2 text-sm text-[#8793A2]">Ai là người chịu trách nhiệm chính trong vụ án này?</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {c.suspects.map((s: any) => (
                  <button
                    key={s.id}
                    onClick={() => setCulpritId(s.id)}
                    className={`rounded-xl border p-4 text-left transition ${culpritId === s.id ? "border-[#C6A36A] bg-[#C6A36A]/10" : "border-[#354150] bg-[#222D3A] hover:border-[#C6A36A]/30"}`}
                  >
                    <p className="font-medium text-[#E8E1D5]">{s.name}</p>
                    <p className="mt-1 text-xs text-[#8793A2]">{s.role}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="dc-panel p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C6A36A]">2. Động cơ</p>
              <textarea
                value={motive}
                onChange={(e) => setMotive(e.target.value)}
                className="dc-input mt-3 min-h-[100px]"
                placeholder="Thủ phạm hành động vì điều gì?"
              />
            </div>
            <div className="dc-panel p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C6A36A]">
                3. Cách thức / diễn biến
              </p>
              <textarea
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="dc-input mt-3 min-h-[120px]"
                placeholder="Vụ án đã diễn ra như thế nào? Thủ phạm đã làm gì?"
              />
            </div>
            <div className="dc-panel p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C6A36A]">4. Chứng cứ chứng minh</p>
              <p className="mt-2 text-sm text-[#8793A2]">Chọn những chứng cứ củng cố kết luận của bạn.</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {evidence.length === 0 ? (
                  <p className="text-sm text-[#8793A2]">
                    Bạn chưa thu thập chứng cứ nào. Quay lại phòng điều tra để mở tài liệu.
                  </p>
                ) : (
                  evidence.map((e: any) => {
                    const checked = citedEvidenceIds.includes(e.id);
                    return (
                      <label
                        key={e.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 ${checked ? "border-[#C6A36A]/50 bg-[#C6A36A]/10" : "border-[#354150] bg-[#222D3A]"}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleEvidence(e.id)}
                          className="mt-1 accent-[#C6A36A]"
                        />
                        <div>
                          <p className="text-sm text-[#E8E1D5]">{e.label}</p>
                          <p className="mt-1 text-[11px] text-[#8793A2] line-clamp-2">{e.description}</p>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
            <div className="dc-panel p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C6A36A]">5. Tóm tắt lập luận</p>
              <textarea
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="dc-input mt-3 min-h-[120px]"
                placeholder="Tóm tắt ngắn gọn lý do bạn kết luận như vậy..."
              />
            </div>
          </div>

          <aside className="space-y-4">
            <div className="dc-panel p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C6A36A]">Trước khi nộp</p>
              <ul className="mt-4 space-y-2 text-sm text-[#8793A2]">
                <li className="flex gap-2">
                  <span className="text-[#C6A36A]">•</span>Chọn đúng thủ phạm.
                </li>
                <li className="flex gap-2">
                  <span className="text-[#C6A36A]">•</span>Nêu động cơ và cách thức.
                </li>
                <li className="flex gap-2">
                  <span className="text-[#C6A36A]">•</span>Trích dẫn chứng cứ then chốt.
                </li>
                <li className="flex gap-2">
                  <span className="text-[#C6A36A]">•</span>Điểm được tính ở backend.
                </li>
              </ul>
              <div className="dc-divider my-5" />
              <button onClick={saveDraft} className="dc-btn dc-btn-secondary w-full justify-center mb-3">
                Lưu nháp
              </button>
              <button
                onClick={submit}
                disabled={submitting}
                className="dc-btn dc-btn-primary w-full justify-center disabled:opacity-60"
              >
                <Gavel className="h-4 w-4" />
                {submitting ? "Đang chấm điểm..." : "Nộp kết luận"}
              </button>
              <p className="mt-3 text-[11px] text-[#8793A2]">Sau khi nộp, bạn sẽ xem được lời giải đầy đủ.</p>
            </div>
            <div className="dc-panel p-5">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8793A2]">Tiến độ hiện tại</p>
              <p className="mt-3 text-sm text-[#8793A2]">
                Chứng cứ: <span className="text-[#E8E1D5]">{(progress?.collected_evidence ?? []).length}</span>
              </p>
              <p className="mt-1 text-sm text-[#8793A2]">
                Liên kết đúng:{" "}
                <span className="text-[#E8E1D5]">{(progress?.board_links ?? []).filter((l: any) => l.ok).length}</span>
              </p>
            </div>
          </aside>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-[.9fr_1.1fr]">
          <div className="space-y-5">
            <div className="dc-panel p-6 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#C6A36A]/10 text-[#C6A36A]">
                <Award className="h-8 w-8" />
              </div>
              <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.24em] text-[#8793A2]">Điểm số</p>
              <p className="mt-2 font-display text-5xl font-semibold text-[#C6A36A]">{result.total}</p>
              <p className="text-sm text-[#8793A2]">/ {result.maxTotal}</p>
              <p className="mt-3 text-lg font-semibold text-[#A99D8C]">
                Hạng {result.rank} · {result.rankLabel}
              </p>
              <div
                className={`mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm ${result.culpritCorrect ? "bg-emerald-500/10 text-emerald-300" : "bg-rose-500/10 text-rose-300"}`}
              >
                {result.culpritCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                {result.culpritCorrect ? "Xác định đúng thủ phạm" : "Chưa xác định đúng thủ phạm"}
              </div>
            </div>

            <div className="dc-panel p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C6A36A]">Chi tiết điểm</p>
              <div className="mt-4 space-y-3">
                <ScoreRow
                  label="Thu thập chứng cứ"
                  score={result.breakdown.evidence.score}
                  max={result.breakdown.evidence.max}
                  note={`${result.breakdown.evidence.collected}/${result.breakdown.evidence.total} chứng cứ`}
                />
                <ScoreRow
                  label="Phát hiện mâu thuẫn"
                  score={result.breakdown.contradictions.score}
                  max={result.breakdown.contradictions.max}
                  note={`${result.breakdown.contradictions.found}/${result.breakdown.contradictions.total} liên kết`}
                />
                <ScoreRow
                  label="Suy luận dòng thời gian"
                  score={result.breakdown.deduction.score}
                  max={result.breakdown.deduction.max}
                  note={`${result.breakdown.deduction.correct}/${result.breakdown.deduction.total} vị trí`}
                />
                <ScoreRow
                  label="Kết luận"
                  score={result.breakdown.verdict.score}
                  max={result.breakdown.verdict.max}
                  note={result.culpritCorrect ? "Đúng thủ phạm" : "Sai thủ phạm"}
                />
                <ScoreRow
                  label="Diễn biến & động cơ"
                  score={result.breakdown.method.score}
                  max={result.breakdown.method.max}
                  note={`${result.breakdown.method.motiveOk ? "Động cơ đúng" : "Động cơ thiếu"} · ${result.breakdown.method.methodOk ? "Cách thức đúng" : "Cách thức thiếu"}`}
                />
                {result.breakdown.hintPenalty > 0 && (
                  <div className="flex items-center justify-between text-sm text-rose-300">
                    <span>Phạt gợi ý</span>
                    <span>-{result.breakdown.hintPenalty}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-5">
            <div className="dc-panel p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C6A36A]">Lời giải</p>
              <h2 className="mt-3 font-display text-2xl font-semibold text-[#E8E1D5]">{solution.culpritName}</h2>
              <p className="mt-2 text-sm text-[#8793A2]">Thủ phạm</p>
              <div className="mt-5 space-y-4">
                <Block title="Động cơ" text={solution.motive} />
                <Block title="Cách thức" text={solution.method} />
                <Block title="Tóm tắt" text={solution.summary} />
              </div>
            </div>
            <div className="dc-panel p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C6A36A]">Mâu thuẫn then chốt</p>
              <ul className="mt-4 space-y-2">
                {solution.keyContradictions.map((x: string, i: number) => (
                  <li key={i} className="flex gap-3 text-sm text-[#A99D8C]">
                    <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#C6A36A] shrink-0" />
                    {x}
                  </li>
                ))}
              </ul>
            </div>
            <div className="dc-panel p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C6A36A]">Giải thích chứng cứ</p>
              <div className="mt-4 space-y-3">
                {solution.evidenceExplanations.map((ex: any, i: number) => {
                  const ev =
                    evidence.find((e: any) => e.id === ex.evidenceId) ||
                    (solution.evidenceCatalog ?? []).find((e: any) => e.id === ex.evidenceId);
                  return (
                    <div key={i} className="rounded-lg border p-3">
                      <p className="text-sm font-medium text-[#A99D8C]">{ev?.label ?? ex.evidenceId}</p>
                      <p className="mt-1 text-sm text-[#8793A2]">{ex.explanation}</p>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="dc-panel p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C6A36A]">Dòng thời gian đúng</p>
              <div className="mt-4 space-y-2">
                {(solution.timelineOrder ?? []).map((t: any, i: number) => (
                  <div key={t.id} className="flex gap-3 text-sm">
                    <span className="w-6 text-[#C6A36A]">{i + 1}.</span>
                    <span className="w-20 shrink-0 text-[#8793A2]">{t.time}</span>
                    <span className="text-[#A99D8C]/85">{t.label}</span>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-sm text-[#8793A2]">{solution.timelineExplanation}</p>
            </div>
            <div className="flex gap-3">
              <Link to="/detective/cases" className="dc-btn dc-btn-secondary">
                Vụ án khác
              </Link>
              <Link to="/detective/profile" className="dc-btn dc-btn-primary">
                Hồ sơ thám tử
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) {
    return (
      <div className="viewerOverlay" onClick={onClose} role="dialog" aria-modal="true">
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            width: "min(1120px,100%)",
            margin: "24px auto",
            background: "#f4eedf",
            color: "#1f1a14",
            boxShadow: "0 10px 40px #000a",
          }}
        >
          <div
            style={{
              padding: "20px 28px",
              borderBottom: "2px solid #c9b48a",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 16,
              background: "linear-gradient(180deg,#efe6cf,#e8dcc0)",
            }}
          >
            <div>
              <div
                style={{
                  font: "700 11px Oswald,sans-serif",
                  letterSpacing: ".18em",
                  color: "#8a2a1f",
                  textTransform: "uppercase",
                }}
              >
                Hồ sơ vụ án · Bản kết luận
              </div>
              <h3 style={{ margin: "6px 0 0", font: "700 32px/1.1 Oswald,sans-serif", color: "#1f1a14" }}>
                {done ? "Kết quả điều tra" : "Báo cáo kết luận vụ án"}
              </h3>
              <div style={{ marginTop: 8, font: '13px "Be Vietnam Pro",sans-serif', color: "#5a5045" }}>
                {done
                  ? "Đối chiếu lập luận của bạn với lời giải chính thức."
                  : "Ghi rõ thủ phạm, động cơ, cách thức và chứng cứ củng cố."}
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  border: "2px solid #8a2a1f",
                  color: "#8a2a1f",
                  padding: "6px 10px",
                  font: "700 12px Oswald,sans-serif",
                  letterSpacing: ".12em",
                  transform: "rotate(-3deg)",
                  opacity: 0.85,
                }}
              >
                HỒ SƠ
              </div>
              {onClose && (
                <button
                  onClick={onClose}
                  style={{
                    background: "transparent",
                    border: "1px solid #b8a88a",
                    color: "#3e372f",
                    padding: "9px 14px",
                    font: "600 12px Oswald,sans-serif",
                    cursor: "pointer",
                  }}
                >
                  Đóng (Esc)
                </button>
              )}
            </div>
          </div>
          <div className="verdictPaper">{inner}</div>
          <div className="viewerBar">
            <button onClick={onClose}>Đóng (Esc)</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="detective-theme min-h-screen">
      <div className="border-b border-[#C6A36A]/15 bg-[radial-gradient(ellipse_at_top,rgba(198,163,106,0.10),transparent_55%),linear-gradient(180deg,#10151D_0%,#141A24_100%)]">
        <div className="mx-auto max-w-6xl px-5 py-8 md:px-8 md:py-10">
          <Link to={`/detective/case/${slug}/investigate`} className="inline-flex items-center gap-2 text-sm text-[#8793A2] hover:text-[#C6A36A]">
            <ArrowLeft className="h-4 w-4" /> Quay lại phòng điều tra
          </Link>
          <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.24em] text-[#C6A36A]">{c.code} • Final Verdict</p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-[#E8E1D5] md:text-4xl">{done ? "Kết quả điều tra" : "Bản kết luận cuối cùng"}</h1>
          <p className="mt-3 max-w-2xl text-sm text-[#8793A2]">{c.title}</p>
        </div>
      </div>
      {inner}
    </div>
  );
};

export const CaseVerdictPage = () => <CaseVerdictPanel />;

const ScoreRow = ({ label, score, max, note }: { label: string; score: number; max: number; note: string }) => (
  <div>
    <div className="flex items-center justify-between text-sm">
      <span className="text-[#A99D8C]">{label}</span>
      <span className="text-[#C6A36A] font-semibold">
        {score}/{max}
      </span>
    </div>
    <div className="mt-1 h-1.5 rounded-full bg-[#e0e1e3]">
      <div
        className="h-full rounded-full bg-[#C6A36A]"
        style={{ width: `${max ? Math.min(100, (score / max) * 100) : 0}%` }}
      />
    </div>
    <p className="mt-1 text-[11px] text-[#8793A2]">{note}</p>
  </div>
);
const Block = ({ title, text }: { title: string; text: string }) => (
  <div>
    <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8793A2]">{title}</p>
    <p className="mt-2 text-sm leading-relaxed text-[#A99D8C]">{text}</p>
  </div>
);
