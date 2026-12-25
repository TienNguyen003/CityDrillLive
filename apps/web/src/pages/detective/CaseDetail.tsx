import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, Clock, FileText, Gauge, Shield } from "lucide-react";
import { detectiveApi } from "../../lib/detectiveApi";
import { Countdown } from "./Countdown";
import "./detectiveFlow2Entry.css";

const difficultyLabel = (d: string) => ({ easy: "Dễ", medium: "Trung bình", hard: "Khó" } as Record<string, string>)[d] ?? d;

export const CaseDetailPage = () => {
  const { slug = "" } = useParams();
  const nav = useNavigate();
  const [data, setData] = useState<any>(null);
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      detectiveApi.getCase(slug),
      detectiveApi.session(slug).catch(() => ({ session: null, progress: null })),
    ]).then(([c, s]) => {
      if (!alive) return;
      setData(c.case);
      setSession(s.session);
    }).catch((e) => { if (alive) setError(e.message ?? "Lỗi tải vụ án"); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [slug]);

  const start = async () => {
    setStarting(true);
    try {
      await detectiveApi.start(slug);
      nav(`/detective/case/${slug}/investigate`);
    } catch (e: any) { setError(e.message ?? "Không thể bắt đầu"); }
    finally { setStarting(false); }
  };

  if (loading) return <div className="cdHero"><div className="cdHeroShade" /><div className="cdHeroInner"><div className="cdPanel cdLoading" /></div></div>;
  if (error || !data) return <div className="cdHero"><div className="cdHeroShade" /><div className="cdHeroInner"><div className="cdPanel" style={{padding:28,maxWidth:720}}><p className="cdBody">{error ?? "Không tìm thấy vụ án."} <Link to="/detective/cases" className="cdInlineLink">Quay lại</Link></p></div></div></div>;

  const c = data;
  const sealed = !!(c.locked || c.sealed);
  const hasProgress = !!session && session.status !== "completed";
  const completed = !!session && session.status === "completed";
  const ctaLabel = starting ? "Đang mở hồ sơ..." : completed ? "Xem kết quả" : hasProgress ? "Tiếp tục" : "Bắt đầu điều tra";
  const cover = c.cover_image || c.coverImage || c.thumb_image || c.thumbImage || "";
  const suspects = (c.suspects ?? []).slice(0, 6);
  const chapterCount = (c.chapters?.length ?? 0);

  return (
    <div className="cdHero" style={cover ? { backgroundImage: `url(${cover})` } : undefined}>
      <div className="cdHeroShade" />
      <div className="cdHeroGrain" aria-hidden="true" />

      <div className="cdHeroInner">
        <div className="cdTopLine">
          <Link to="/detective/cases" className="cdBack">← Thư viện hồ sơ</Link>
          <span className="cdTopCode">HỒ SƠ VỤ ÁN SỐ {c.code || "—"}</span>
        </div>

        <div className="cdMain">
          <section className="cdLeft">
            <p className="cdKicker">The Case Room</p>
            <h1 className="cdCaseTitle">{c.title}</h1>
            <p className="cdCaseMeta">{[c.location, c.time_label].filter(Boolean).join(" · ")}</p>

            {c.briefing?.hook ? <p className="cdHookLine">“{c.briefing.hook}”</p> : null}
            {c.description ? <p className="cdSummary">{c.description}</p> : null}

            <div className="cdFacts" aria-label="Thông tin vụ án">
              <div className="cdFact"><Gauge className="cdFactIcon" /><span className="cdFactLabel">Độ khó</span><span className="cdFactValue">{difficultyLabel(c.difficulty)}</span></div>
              <div className="cdFact"><Clock className="cdFactIcon" /><span className="cdFactLabel">Thời lượng</span><span className="cdFactValue">{c.duration_minutes} phút</span></div>
              <div className="cdFact"><FileText className="cdFactIcon" /><span className="cdFactLabel">Tài liệu</span><span className="cdFactValue">{c.documents?.length ?? 0} tài liệu</span></div>
              {chapterCount > 0 ? <div className="cdFact"><Shield className="cdFactIcon" /><span className="cdFactLabel">Tiến trình</span><span className="cdFactValue">{chapterCount} chặng điều tra</span></div> : null}
            </div>

            {sealed ? (
              <div className="cdSealedBox">
                <p className="cdSealedTitle">Hồ sơ chưa mở</p>
                {c.unlock_at ? <p className="cdSealedText">Mở sau: <Countdown target={c.unlock_at} className="text-[#e8c47a]" /></p> : <p className="cdSealedText">Nội dung sẽ hiển thị khi hồ sơ được mở.</p>}
              </div>
            ) : (
              <div className="cdCtaRow">
                {completed ? (
                  <Link to={`/detective/case/${slug}/verdict`} className="cdBtnPrimary"><ArrowRight className="h-5 w-5" /> {ctaLabel}</Link>
                ) : (
                  <button onClick={start} disabled={starting} className="cdBtnPrimary"><ArrowRight className="h-5 w-5" /> {ctaLabel}</button>
                )}
                {hasProgress ? <p className="cdProgressNote">Tiến độ đã được lưu. Bạn có thể quay lại bất cứ lúc nào.</p> : null}
              </div>
            )}
          </section>

          <section className="cdRight" aria-label="Bìa hồ sơ">
            <div className="cdDossier">
              <div className="cdDossierPin" aria-hidden="true" />
              <div className="cdDossierTop">
                <span className="cdStamp">HỒ SƠ MẬT</span>
                <span className="cdDossierCode">{c.code || "CASE"}</span>
              </div>

              <div className="cdVictimBlock">
                <p className="cdBlockLabel">Nạn nhân</p>
                <div className="cdVictimRow">
                  {c.victim?.image ? (
                    <img src={c.victim.image} alt={c.victim?.name || "Nạn nhân"} className="cdVictimPhoto" />
                  ) : (
                    <div className="cdVictimPhoto cdVictimFallback" aria-hidden="true">
                      <span>{(c.victim?.name || "?").trim().split(/\s+/).slice(-1)[0]?.[0] || "?"}</span>
                    </div>
                  )}
                  <div className="cdVictimInfo">
                    <p className="cdVictimName">{c.victim?.name}{c.victim?.age ? `, ${c.victim.age}` : ""}</p>
                    <p className="cdVictimRole">{c.victim?.role || "—"}</p>
                  </div>
                </div>
              </div>

              <div className="cdSuspectsBlock">
                <p className="cdBlockLabel">Nghi phạm</p>
                <div className="cdPolaroids">
                  {suspects.map((s: any, i: number) => (
                    <div key={s.id || i} className="cdPolaroid" style={{ transform: `rotate(${i % 2 === 0 ? -2.2 : 2.2}deg)` }}>
                      <div className="cdPolaroidPin" aria-hidden="true" />
                      <div className="cdPolaroidPhoto">
                        {s.avatar ? (
                          <img src={s.avatar} alt={s.name} />
                        ) : (
                          <div className="cdPolaroidFallback" aria-hidden="true">
                            <span>{(s.name || "?").trim().split(/\s+/).slice(-1)[0]?.[0] || "?"}</span>
                          </div>
                        )}
                      </div>
                      <p className="cdPolaroidName" title={s.name}>{s.name}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {sealed ? null : (
        <div className="cdMobileCta">
          {completed ? (
            <Link to={`/detective/case/${slug}/verdict`} className="cdBtnPrimary cdBtnMobile"><ArrowRight className="h-5 w-5" /> {ctaLabel}</Link>
          ) : (
            <button onClick={start} disabled={starting} className="cdBtnPrimary cdBtnMobile"><ArrowRight className="h-5 w-5" /> {ctaLabel}</button>
          )}
        </div>
      )}
    </div>
  );
};
