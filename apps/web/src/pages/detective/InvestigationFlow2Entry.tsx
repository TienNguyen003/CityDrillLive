import { useEffect, useRef, useState } from "react";
import { BookOpen, ChevronRight, FolderOpen, LogOut, Play, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import "./detectiveFlow2Entry.css";

/** Hướng dẫn mặc định cho mọi vụ flow 2 (vụ có thể ghi đè bằng menu.guide). */
const DEFAULT_FLOW2_GUIDE = [
  "Mở bảng điều tra: các phong bì hồ sơ mới sẽ đến ở góc bảng. Bấm để bóc phong bì rồi mở tài liệu.",
  "Bấm vào thẻ tài liệu để đọc toàn màn hình. Bật bút dạ và bôi đoạn cần dùng để đưa vào khay trình bày.",
  "Kéo nối các thẻ chứng cứ trên bảng khi thấy mâu thuẫn. Liên kết đúng sẽ mở khóa chương tiếp theo.",
  "Dùng khay trình bày để đối chiếu lời khai với trích dẫn nguyên văn từ hồ sơ.",
  "Khi đủ căn cứ, bấm nút Báo cáo ở giữa bảng để nộp biên bản rà soát hoặc kết luận cuối cùng.",
  "Mỗi gợi ý đã mở sẽ bị trừ điểm, nên hãy cân nhắc trước khi xem.",
];

const initialsOf = (name: unknown): string => {
  const parts = String(name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts[parts.length - 1]!.charAt(0).toUpperCase() || "?";
};

const lineDurationSeconds = (line: any, intro: any): number => {
  if (typeof line?.durationSeconds === "number" && line.durationSeconds > 0) return line.durationSeconds;
  if (typeof intro?.lineDurationSeconds === "number" && intro.lineDurationSeconds > 0) return intro.lineDurationSeconds;
  const len = String(line?.text ?? "").length;
  return Math.min(7, Math.max(2.6, 1.6 + len * 0.055));
};

/* ------------------------------------------------------------------ */
/* 1. Màn tải hồ sơ                                                     */
/* ------------------------------------------------------------------ */

export function CaseLoadScreen(props: {
  c: any | null;
  pct: number;
  stageLabel: string;
  done: boolean;
  error?: string | null;
  onRetry: () => void;
  onOpen: () => void;
}) {
  const { c, pct, stageLabel, done, error, onRetry, onOpen } = props;
  const clamped = Math.max(0, Math.min(1, pct));
  const pctText = Math.round(clamped * 100);
  const docCount = c?.documents?.length ?? c?.totals?.documents ?? 0;
  const chapterCount = c?.chapters?.length ?? c?.totals?.chapters ?? 0;
  const location = c?.location || c?.briefing?.location || "";
  const timeLabel = c?.time_label || c?.briefing?.timeLabel || "";

  return (
    <div className="f2Loader" role="status" aria-live="polite">
      <div className="f2LoaderCard">
        <div className="f2LoaderTop">
          <span className="f2LoaderStamp">{c?.code || "HỒ SƠ MỚI"}</span>
          <span className="f2LoaderKicker">Cơ quan điều tra (hư cấu) · Phòng hồ sơ</span>
        </div>
        <h1 className="f2LoaderTitle">{c?.title || "Đang nhận hồ sơ…"}</h1>
        {c ? (
          <>
            {(c.subtitle || c.description) ? <p className="f2LoaderSub">{c.subtitle || c.description}</p> : null}
            <div className="f2LoaderMeta">
              <div className="f2LoaderMetaItem">
                <b>{docCount}</b>
                <small>hồ sơ</small>
              </div>
              <div className="f2LoaderMetaItem">
                <b>{chapterCount}</b>
                <small>chương</small>
              </div>
              <div className="f2LoaderMetaItem wide">
                <b>{location || "—"}</b>
                <small>địa điểm</small>
              </div>
              <div className="f2LoaderMetaItem wide">
                <b>{timeLabel || "—"}</b>
                <small>thời điểm</small>
              </div>
            </div>
          </>
        ) : null}

        <div className="f2LoaderBarWrap">
          <div className="f2LoaderBarHead">
            <span className="f2LoaderStage">
              {error && !done ? "Tải hồ sơ thất bại" : done ? "Hồ sơ đã sẵn sàng" : stageLabel || "Đang nhận hồ sơ…"}
            </span>
            <span className="f2LoaderPct">{pctText}%</span>
          </div>
          <div className="f2LoaderBar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pctText}>
            <div className={`f2LoaderFill ${done ? "done" : ""}`} style={{ width: `${pctText}%` }} />
          </div>
          <div className="f2LoaderTicks" aria-hidden="true">
            {Array.from({ length: 12 }).map((_, i) => (
              <span key={i} className={clamped * 12 > i ? "on" : ""} />
            ))}
          </div>
        </div>

        {error && !done ? (
          <div className="f2LoaderErr">
            <span>{error}</span>
            <button type="button" className="f2LoaderRetry" onClick={onRetry}>Thử lại</button>
          </div>
        ) : done ? (
          <div className="f2LoaderActions">
            <button type="button" className="f2LoaderBtn" autoFocus onClick={onOpen}>
              Mở hồ sơ <span aria-hidden="true">→</span>
            </button>
          </div>
        ) : (
          <p className="f2LoaderWait">Đang đối chiếu danh mục hồ sơ…</p>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Đoạn mở đầu toàn màn hình                                        */
/* ------------------------------------------------------------------ */

function parseClock(v: any): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v !== 'string') return NaN;
  const t = v.trim();
  if (!t) return NaN;
  if (/^d+(.d+)?$/.test(t)) return Number(t);
  const parts = t.split(':').map((x) => Number(x));
  if (parts.some((n) => !Number.isFinite(n))) return NaN;
  if (parts.length === 3) return (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
  if (parts.length === 2) return (parts[0] || 0) * 60 + (parts[1] || 0);
  return NaN;
}

export function CaseIntroOverlay(props: {
  c: any;
  slug: string;
  intro: any;
  onDone: () => void;
}) {
  const { c, slug, intro, onDone } = props;
  const lines: any[] = Array.isArray(intro?.lines) ? intro.lines.filter((l: any) => l && (l.speaker || l.text)) : [];
  const captions: any[] = Array.isArray(intro?.captions)
    ? intro.captions
        .filter((l: any) => l && typeof l.text === "string" && l.text.trim())
        .map((l: any) => ({ ...l, at: typeof l.at === "number" ? l.at : parseClock(l.at) }))
        .filter((l: any) => Number.isFinite(l.at))
        .sort((a: any, b: any) => a.at - b.at)
    : [];
  const displayLines: any[] = captions.length > 0
    ? captions.map((c0: any) => ({ speaker: c0.speaker || "", role: c0.role || "", text: c0.text, _at: c0.at }))
    : lines;
  const bgUrl: string = typeof intro?.backgroundImage === "string" ? intro.backgroundImage.trim() : "";
  const audioUrl: string = typeof intro?.audioUrl === "string" ? intro.audioUrl.trim() : "";
  const suggestedBg = `/img/${slug}/intro-bg.jpg`;
  const suggestedAudio = `/audio/${slug}/intro.mp3`;

  const [bgBroken, setBgBroken] = useState(false);
  const [audioFailed, setAudioFailed] = useState(false);
  const [started, setStarted] = useState(false);
  const [visibleCount, setVisibleCount] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [volume, setVolume] = useState(0.75);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stackRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const finishedRef = useRef(false);

  const hasBg = !!bgUrl && !bgBroken;
  const hasAudio = !!audioUrl && !audioFailed;
  const timedMode = captions.length > 0 && hasAudio;
  const missing: string[] = [];
  if (!hasBg) missing.push(`ảnh nền ${bgUrl || suggestedBg} (1920×1080, JPG/WebP, ≤ 600 KB)`);
  if (!hasAudio) missing.push(`âm thanh ${audioUrl || suggestedAudio} (MP3 128 kbps, 30–60 giây)`);

  // Kiểm tra ảnh nền thật sự tải được; lỗi thì rơi về nền tối.
  useEffect(() => {
    setBgBroken(false);
    if (!bgUrl) return;
    let alive = true;
    const img = new Image();
    img.onload = () => { if (alive) setBgBroken(false); };
    img.onerror = () => { if (alive) setBgBroken(true); };
    img.src = bgUrl;
    return () => { alive = false; };
  }, [bgUrl]);

  // Đồng bộ âm lượng / tắt tiếng.
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.volume = volume;
    a.muted = !soundOn;
  }, [volume, soundOn, hasAudio]);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearTimer();
    try { audioRef.current?.pause(); } catch { /* ignore */ }
    onDone();
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  // Esc = bỏ qua đoạn mở đầu (giống nút Bỏ qua).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") finishRef.current(); };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      try { audioRef.current?.pause(); } catch { /* ignore */ }
    };
  }, []);

  // Tự động chuyển câu theo thời lượng thật của từng câu (hoặc ước lượng theo độ dài).
  useEffect(() => {
    if (!started || visibleCount <= 0) return;
    if (timedMode) return; // timed by audio
    const cur = displayLines[visibleCount - 1];
    if (!cur) return;
    const ms = Math.max(900, lineDurationSeconds(cur, intro) * 1000);
    timerRef.current = window.setTimeout(() => {
      if (visibleCount >= displayLines.length) finishRef.current();
      else setVisibleCount((v) => Math.min(displayLines.length, v + 1));
    }, ms);
    return clearTimer;
  }, [started, visibleCount, displayLines.length, timedMode]);

  // Đồng bộ caption theo thời gian audio (khi có intro.captions).
  useEffect(() => {
    if (!started || !timedMode) return;
    const a = audioRef.current;
    if (!a) return;
    const sync = () => {
      const t = a.currentTime;
      let n = 0;
      for (let i = 0; i < captions.length; i++) {
        if (t + 0.05 >= captions[i].at) n = i + 1;
      }
      setVisibleCount((prev) => (n > prev ? n : prev));
    };
    a.addEventListener('timeupdate', sync);
    a.addEventListener('seeked', sync);
    a.addEventListener('loadedmetadata', sync);
    const id = window.setInterval(sync, 250);
    sync();
    return () => {
      a.removeEventListener('timeupdate', sync);
      a.removeEventListener('seeked', sync);
      a.removeEventListener('loadedmetadata', sync);
      window.clearInterval(id);
    };
  }, [started, timedMode, captions.length]);

  // Khi audio kết thúc ở chế độ timed: hiện hết câu.
  useEffect(() => {
    if (!started || !timedMode) return;
    const a = audioRef.current;
    if (!a) return;
    const onEnd = () => setVisibleCount(displayLines.length);
    a.addEventListener('ended', onEnd);
    return () => a.removeEventListener('ended', onEnd);
  }, [started, timedMode, displayLines.length]);

  // Cuộn hội thoại tới câu mới nhất.
  useEffect(() => {
    if (!started) return;
    const el = stackRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [visibleCount, started]);

  const begin = () => {
    if (started) return;
    setStarted(true);
    setVisibleCount(1);
    // Chỉ phát âm thanh sau cú bấm của người chơi.
    const a = audioRef.current;
    if (a && hasAudio && soundOn) {
      try {
        a.volume = volume;
        a.muted = false;
        a.currentTime = 0;
        const p = a.play();
        if (p && typeof p.catch === "function") p.catch(() => { /* trình duyệt chặn hoặc thiếu tệp */ });
      } catch { /* ignore */ }
    }
  };

  const advance = () => {
    if (!started) { begin(); return; }
    clearTimer();
    if (visibleCount >= displayLines.length) finish();
    else setVisibleCount((v) => Math.min(displayLines.length, v + 1));
  };

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    const a = audioRef.current;
    if (!a || !hasAudio) return;
    a.muted = !next;
    if (started && next) {
      try {
        a.volume = volume;
        if (a.paused) {
          const p = a.play();
          if (p && typeof p.catch === "function") p.catch(() => { /* ignore */ });
        }
      } catch { /* ignore */ }
    }
  };

  const changeVolume = (v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolume(clamped);
    const a = audioRef.current;
    if (!a) return;
    a.volume = clamped;
    if (clamped > 0 && !soundOn) setSoundOn(true);
  };

  const bgStyle = hasBg
    ? { backgroundImage: `linear-gradient(180deg, rgba(4,3,2,.55) 0%, rgba(4,3,2,.05) 30%, rgba(4,3,2,.55) 62%, rgba(4,3,2,.94) 100%), url("${bgUrl}")` }
    : undefined;

  return (
    <div
      className={`f2Intro ${hasBg ? "hasBg" : "noBg"}`}
      style={bgStyle}
      role="dialog"
      aria-modal="true"
      aria-label="Đoạn mở đầu"
    >
      {audioUrl ? (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="metadata"
          onError={() => setAudioFailed(true)}
        />
      ) : null}
      <div className="f2IntroGrain" aria-hidden="true" />

      <div className="f2IntroTop">
        <div className="f2IntroMeta">
          <span className="f2IntroRec" aria-hidden="true" />
          <span className="f2IntroScene">{intro?.sceneLabel || c?.title}</span>
          {intro?.sceneLabel && c?.title ? (
            <span className="f2IntroCase">{c.code ? `${c.code} · ` : ""}{c.title}</span>
          ) : null}
        </div>
        <div className="f2IntroControls">
          <button
            type="button"
            className={`f2IntroSound ${soundOn && hasAudio ? "on" : "off"}`}
            aria-pressed={soundOn && hasAudio}
            disabled={!hasAudio}
            title={hasAudio ? (soundOn ? "Tắt âm thanh" : "Bật âm thanh") : "Chưa có tệp âm thanh cho đoạn mở đầu"}
            onClick={toggleSound}
          >
            {soundOn && hasAudio ? <Volume2 size={16} /> : <VolumeX size={16} />}
            <span>{hasAudio ? (soundOn ? "Âm thanh" : "Đã tắt") : "Không có âm thanh"}</span>
          </button>
          <label className="f2IntroVol">
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              disabled={!hasAudio}
              aria-label="Âm lượng"
              onChange={(e) => changeVolume(Number(e.target.value))}
            />
            <span className="f2IntroVolPct">{Math.round(volume * 100)}%</span>
          </label>
          <button type="button" className="f2IntroSkip" onClick={finish}>
            {intro?.skipLabel || "Bỏ qua"}
          </button>
        </div>
      </div>

      {!started ? (
        <div className="f2IntroStart">
          <div className="f2IntroKicker">Đoạn mở đầu</div>
          {intro?.sceneLabel ? <h2 className="f2IntroStartScene">{intro.sceneLabel}</h2> : null}
          <h1 className="f2IntroStartTitle">{c?.title}</h1>
          <button type="button" className="f2IntroPlayBtn" autoFocus onClick={begin}>
            <Play size={20} fill="currentColor" /> {intro?.startLabel || "Bắt đầu phát"}
          </button>
          <p className="f2IntroPlayHint">Âm thanh chỉ phát sau khi bạn bấm.</p>
          {missing.length > 0 ? (
            <div className="f2IntroMissing">
              Chưa có tệp — cần chuẩn bị: {missing.join(" · ")}. Đoạn mở đầu vẫn chạy với nền tối và không âm thanh.
            </div>
          ) : null}
        </div>
      ) : (
        <div className="f2IntroStage">
          <div className="f2IntroTranscript" ref={stackRef} aria-live="polite">
            {displayLines.slice(0, visibleCount).map((ln: any, i: number) => {
              const current = i === visibleCount - 1;
              return (
                <div key={i} className={`f2IntroLine ${current ? "current" : "past"}`}>
                  <div className="f2IntroAvatar" aria-hidden="true">
                    {ln.avatar ? <img src={ln.avatar} alt="" /> : <span>{initialsOf(ln.speaker)}</span>}
                  </div>
                  <div className="f2IntroBubble">
                    <div className="f2IntroSpeaker">
                      <b>{ln.speaker}</b>
                      {ln.role ? <em>{ln.role}</em> : null}
                    </div>
                    <p className="f2IntroText">{ln.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="f2IntroFooter">
            <div className="f2IntroDots" aria-hidden="true">
              {displayLines.map((_: any, i: number) => <i key={i} className={i < visibleCount ? "on" : ""} />)}
            </div>
            <span className="f2IntroCount">{Math.min(visibleCount, displayLines.length)}/{displayLines.length}</span>
            <button type="button" className="f2IntroNext" onClick={advance}>
              {visibleCount >= displayLines.length ? "Vào hồ sơ" : "Tiếp"} <ChevronRight size={16} />
            </button>
          </div>
          {missing.length > 0 ? (
            <div className="f2IntroMissing small">
              Thiếu tệp: {missing.join(" · ")}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Menu vụ án                                                        */
/* ------------------------------------------------------------------ */

export function CaseMenuScreen(props: {
  c: any;
  slug: string;
  menu: any;
  hasProgress: boolean;
  introExists: boolean;
  seenDocsCount: number;
  accessibleDocsCount: number;
  score: number;
  onStart: () => void;
  onReplayIntro: () => void;
  onRestart: () => Promise<boolean>;
  onExit: () => void;
}) {
  const { c, slug, menu, hasProgress, introExists, seenDocsCount, accessibleDocsCount, score, onStart, onReplayIntro, onRestart, onExit } = props;
  const coverUrl: string = (typeof menu?.coverImage === "string" && menu.coverImage.trim()) || (typeof c?.cover_image === "string" ? c.cover_image.trim() : "");
  const suggestedCover = `/img/${slug}/menu-cover.jpg`;
  const [coverBroken, setCoverBroken] = useState(false);
  const [dialog, setDialog] = useState<"none" | "guide" | "confirm">("none");
  const [restarting, setRestarting] = useState(false);
  const [confirmErr, setConfirmErr] = useState<string | null>(null);

  const showCover = !!coverUrl && !coverBroken;
  const title = menu?.title || c?.title || "Vụ án";
  const tagline = menu?.tagline || c?.subtitle || "";
  const description = c?.description || "";
  const startLabel = hasProgress ? (menu?.continueLabel || "Tiếp tục điều tra") : (menu?.startLabel || "Bắt đầu");
  const replayLabel = menu?.replayIntroLabel || "Xem lại đoạn mở đầu";
  const restartLabel = menu?.restartLabel || "Bắt đầu lại";
  const exitLabel = menu?.exitLabel || "Thoát";
  const guideTitle = menu?.guide?.title || "Hướng dẫn chơi";
  const guideSteps: string[] = Array.isArray(menu?.guide?.steps) && menu.guide.steps.length
    ? menu.guide.steps.filter((s: any) => typeof s === "string" && s.trim())
    : DEFAULT_FLOW2_GUIDE;
  const totalScore = c?.scoring?.total ?? 1000;
  const docCount = c?.documents?.length ?? 0;
  const chapterCount = c?.chapters?.length ?? 0;
  const location = c?.location || c?.briefing?.location || "";
  const timeLabel = c?.time_label || c?.briefing?.timeLabel || "";

  useEffect(() => {
    setCoverBroken(false);
    if (!coverUrl) return;
    let alive = true;
    const img = new Image();
    img.onload = () => { if (alive) setCoverBroken(false); };
    img.onerror = () => { if (alive) setCoverBroken(true); };
    img.src = coverUrl;
    return () => { alive = false; };
  }, [coverUrl]);

  useEffect(() => {
    if (dialog === "none") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !restarting) setDialog("none");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog, restarting]);

  const openDialog = (d: "guide" | "confirm") => {
    setConfirmErr(null);
    setDialog(d);
  };

  const confirmRestart = async () => {
    if (restarting) return;
    setRestarting(true);
    setConfirmErr(null);
    const ok = await onRestart();
    setRestarting(false);
    if (!ok) setConfirmErr("Không thể bắt đầu lại lúc này. Vui lòng thử lại.");
  };

  const bgStyle = showCover
    ? { backgroundImage: `linear-gradient(90deg, rgba(6,5,4,.96) 0%, rgba(6,5,4,.88) 32%, rgba(6,5,4,.45) 64%, rgba(6,5,4,.22) 100%), url("${coverUrl}")` }
    : undefined;

  return (
    <div
      className={`f2Menu ${showCover ? "hasCover" : "noCover"}`}
      style={bgStyle}
      role="dialog"
      aria-modal="true"
      aria-label="Menu vụ án"
    >
      <div className="f2MenuSide">
        <div className="f2MenuCard">
          <div className="f2MenuTopline">
            <span className="f2MenuCode">{c?.code || "HỒ SƠ"}</span>
            <span className="f2MenuKicker">Menu vụ án</span>
          </div>
          <h1 className="f2MenuTitle">{title}</h1>
          {tagline ? <p className="f2MenuTag">{tagline}</p> : null}
          {description ? <p className="f2MenuDesc">{description}</p> : null}
          <div className="f2MenuMeta">
            <span><b>{docCount}</b> hồ sơ</span>
            <span><b>{chapterCount}</b> chương</span>
            {location ? <span>{location}</span> : null}
            {timeLabel ? <span>{timeLabel}</span> : null}
          </div>
          {hasProgress ? (
            <div className="f2MenuProgress">
              Đã xem {seenDocsCount}/{accessibleDocsCount} hồ sơ · Điểm hiện tại <b>{score}</b>/{totalScore}
            </div>
          ) : null}

          <div className="f2MenuActions">
            <button type="button" className="f2MenuBtn primary" autoFocus onClick={onStart}>
              {hasProgress ? <Play size={18} fill="currentColor" /> : <FolderOpen size={18} />}
              <span>{startLabel}</span>
            </button>
            {introExists ? (
              <button type="button" className="f2MenuBtn" onClick={onReplayIntro}>
                <Play size={17} /> <span>{replayLabel}</span>
              </button>
            ) : null}
            <button type="button" className="f2MenuBtn" onClick={() => openDialog("confirm")}>
              <RotateCcw size={17} /> <span>{restartLabel}</span>
            </button>
            <button type="button" className="f2MenuBtn" onClick={() => openDialog("guide")}>
              <BookOpen size={17} /> <span>Hướng dẫn chơi</span>
            </button>
            <button type="button" className="f2MenuBtn ghost" onClick={onExit}>
              <LogOut size={17} /> <span>{exitLabel}</span>
            </button>
          </div>

          {!showCover ? (
            <p className="f2MenuMissing">
              Chưa có ảnh bìa menu — cần chuẩn bị: <code>{coverUrl || suggestedCover}</code> (1200×675, JPG/WebP, ≤ 400 KB). Menu vẫn dùng nền tối.
            </p>
          ) : null}
        </div>
      </div>

      {dialog === "guide" ? (
        <div
          className="f2MenuModal"
          role="dialog"
          aria-modal="true"
          aria-label="Hướng dẫn chơi"
          onClick={(e) => { if (e.target === e.currentTarget) setDialog("none"); }}
        >
          <div className="f2GuideCard">
            <div className="f2GuideHead">
              <div>
                <div className="f2GuideKicker">{c?.code} · {title}</div>
                <h2>{guideTitle}</h2>
              </div>
              <button type="button" className="f2GuideClose" onClick={() => setDialog("none")} aria-label="Đóng hướng dẫn">
                <X size={18} />
              </button>
            </div>
            <ol className="f2GuideSteps">
              {guideSteps.map((s, i) => (
                <li key={i}>
                  <span>{i + 1}</span>
                  <p>{s}</p>
                </li>
              ))}
            </ol>
            <div className="f2GuideFoot">
              <button type="button" className="f2MenuBtn primary sm" onClick={() => setDialog("none")}>Đã hiểu</button>
            </div>
          </div>
        </div>
      ) : null}

      {dialog === "confirm" ? (
        <div
          className="f2MenuModal"
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận bắt đầu lại"
          onClick={(e) => { if (e.target === e.currentTarget && !restarting) setDialog("none"); }}
        >
          <div className="f2ConfirmCard">
            <div className="f2ConfirmStamp">Xác nhận</div>
            <h2>Bắt đầu lại vụ án?</h2>
            <p>
              {menu?.restartConfirm || "Toàn bộ tiến độ hiện tại của vụ án (hồ sơ đã mở, chứng cứ, liên kết, biên bản, gợi ý) sẽ bị xóa và bạn sẽ bắt đầu từ chương 1."}
            </p>
            {confirmErr ? <div className="f2ConfirmErr">{confirmErr}</div> : null}
            <div className="f2ConfirmActions">
              <button type="button" className="f2MenuBtn ghost" disabled={restarting} onClick={() => setDialog("none")}>Hủy</button>
              <button type="button" className="f2MenuBtn danger" disabled={restarting} onClick={() => { void confirmRestart(); }}>
                {restarting ? "Đang xóa tiến độ…" : "Xác nhận bắt đầu lại"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
