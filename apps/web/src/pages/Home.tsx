import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Car,
  ChevronRight,
  CircleDot,
  Crosshair,
  Landmark,
  Map,
  MessageSquareHeart,
  MonitorPlay,
  PawPrint,
  Pickaxe,
  Play,
  Radio,
  ShieldCheck,
  Skull,
  Snowflake,
  Sparkles,
  Swords,
  Trophy,
} from "lucide-react";
import { getProvince, PROVINCES, REGION_SHORT } from "@vlg/province-data";
import { TIKPLAY_GAMES, TIKPLAY_GAME_IDS, formatNumber } from "@vlg/shared";
import type { TikplayGameId } from "@vlg/shared";
import type { LucideIcon } from "lucide-react";
import { ProvinceCrest, ProvinceScene } from "../game/province/ProvinceArt";
import { DrillKeyArt } from "../game/drill/DrillKeyArt";
import { cx } from "../lib/cx";

const heroProvince = getProvince("ha-noi");
const rivalProvince = getProvince("ho-chi-minh");
const spotlightProvinces = ["thua-thien-hue", "quang-ninh", "da-nang", "can-tho"]
  .map((id) => getProvince(id))
  .filter((p): p is NonNullable<typeof p> => !!p);

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
};

export const HomePage = () => (
  <div className="app-bg grain relative overflow-hidden">
    <Hero />
    <GamesShowcase />
    <PlatformFeatures />
    <HowItWorks />
    <ProvinceMarquee />
    <AdminTeaser />
  </div>
);

// ---------------------------------------------------------------------------
// Hero
// ---------------------------------------------------------------------------

const Hero = () => (
  <section className="relative mx-auto flex min-h-[calc(100vh-72px)] justify-center items-center px-5 pb-20 pt-10 md:px-8 md:pt-16">
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -right-[24%] top-1/2 h-[860px] w-[860px] -translate-y-1/2 rounded-full border border-gold-400/[0.07] drum-rings animate-spin-slow" />
      <div className="absolute -right-[14%] top-1/2 h-[560px] w-[560px] -translate-y-1/2 rounded-full border border-gold-400/10" />
      <div className="absolute right-[16%] top-[18%] h-[420px] w-[420px] rounded-full bg-radial-gold blur-2xl" />
      <div className="absolute -left-40 top-1/3 h-[380px] w-[380px] rounded-full bg-radial-red blur-3xl" />
      <div className="absolute bottom-0 left-1/3 h-[300px] w-[500px] rounded-full bg-radial-jade blur-3xl" />
    </div>

    <div className="max-w-7xl relative grid w-full items-center gap-14 lg:grid-cols-[1.08fr_0.92fr]">
      <div>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-7 flex flex-wrap items-center gap-3"
        >
          <span className="chip-gold">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold-300" /> NỀN TẢNG GAME LIVESTREAM
          </span>
          <span className="text-xs tracking-wide text-rice/30">Việt Nam · Realtime · 2026</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.05 }}
          className="text-balance"
        >
          <span className="heading-display block text-[13vw] leading-[0.92] text-gradient-rice sm:text-7xl lg:text-[78px] xl:text-[92px]">
            VIETNAM
          </span>
          <span className="mt-2 block font-sans text-[8.6vw] font-extrabold uppercase leading-none tracking-[0.06em] text-gradient-gold sm:text-5xl lg:text-[58px] xl:text-[68px]">
            Live Games
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15 }}
          className="mt-7 max-w-xl text-[15px] leading-relaxed text-rice/55 md:text-base"
        >
          Ba tựa game livestream đậm chất Việt: <strong className="font-semibold text-rice/85">Vietnam Battle</strong> -
          nơi 63 đơn vị hành chính lịch sử so tài,
          <strong className="font-semibold text-rice/85"> Deep Drill</strong> - hành trình khoan sâu 1.020&nbsp;m qua 12
          tầng địa chất, và <strong className="font-semibold text-rice/85">Territory War</strong> - 12 đội tranh nhau tô
          lãnh thổ. Cùng với <strong className="font-semibold text-rice/85">Game Hub</strong>,{" "}
          <strong className="font-semibold text-rice/85">Spin Clash</strong> và{" "}
          <strong className="font-semibold text-rice/85">Thế Giới Mini Live</strong> - tất cả trên một máy chủ, một
          admin, một hệ thống quà tặng.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.25 }}
          className="mt-9 flex flex-wrap items-center gap-3"
        >
          <Link to="/battle" className="btn-primary btn-lg">
            <Play className="h-4 w-4" /> Chơi Vietnam Battle
          </Link>
          <Link to="/drill" className="btn-secondary btn-lg">
            <Pickaxe className="h-4 w-4" /> Chơi Deep Drill
          </Link>
          <Link to="/admin" className="btn-ghost">
            Bảng điều khiển <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </motion.div>

        <motion.dl
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="mt-12 grid max-w-xl grid-cols-2 gap-x-8 gap-y-5 border-t border-white/[0.07] pt-7 sm:grid-cols-4"
        >
          {[
            ["63", "đơn vị lịch sử"],
            ["12", "tầng địa chất"],
            ["12", "game & đấu trường"],
            ["∞", "phiên livestream"],
          ].map(([value, label]) => (
            <div key={label}>
              <dt className="font-display text-2xl font-semibold text-gradient-gold">{value}</dt>
              <dd className="mt-1 text-[11px] uppercase tracking-[0.14em] text-rice/35">{label}</dd>
            </div>
          ))}
        </motion.dl>
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.2 }}
        className="relative mx-auto w-full max-w-[520px]"
      >
        {heroProvince && (
          <div
            className="absolute -left-8 -top-10 z-10 hidden animate-float md:block"
            style={{ animationDelay: "0.4s" }}
          >
            <ProvinceCrest
              province={heroProvince}
              className="h-20 w-20 drop-shadow-[0_10px_30px_rgba(0,0,0,0.7)]"
              showName={false}
            />
          </div>
        )}
        {spotlightProvinces[0] && (
          <div
            className="absolute -right-7 top-6 z-10 hidden animate-float md:block"
            style={{ animationDelay: "1.6s" }}
          >
            <ProvinceCrest province={spotlightProvinces[0]} className="h-16 w-16 opacity-90" showName={false} />
          </div>
        )}
        {spotlightProvinces[2] && (
          <div
            className="absolute -bottom-8 -right-6 z-10 hidden animate-float md:block"
            style={{ animationDelay: "2.4s" }}
          >
            <ProvinceCrest province={spotlightProvinces[2]} className="h-24 w-24 opacity-80" showName={false} />
          </div>
        )}

        <div className="panel-gold relative overflow-hidden p-4 md:p-5">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold-400/60 to-transparent" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-6 items-center gap-1.5 rounded-full border border-lacquer-500/40 bg-lacquer-600/15 px-2.5 text-[10px] font-bold uppercase tracking-widest text-lacquer-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lacquer-400" /> Live
              </span>
              <span className="text-[11px] text-rice/35">Xem trước giao diện</span>
            </div>
            <Swords className="h-4 w-4 text-gold-400/70" />
          </div>

          {heroProvince && rivalProvince && (
            <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <PreviewTeam province={heroProvince} score={1284} align="left" />
              <div className="relative flex h-14 w-14 items-center justify-center">
                <span className="absolute inset-0 rounded-full border border-gold-400/25" />
                <span className="absolute inset-1.5 rounded-full border border-dashed border-gold-400/20 animate-spin-slow" />
                <span className="font-display text-sm font-bold text-gradient-gold">VS</span>
              </div>
              <PreviewTeam province={rivalProvince} score={1190} align="right" />
            </div>
          )}

          <div className="mt-4 overflow-hidden rounded-xl border border-white/[0.07] bg-ink-950/70">
            <div className="flex items-center justify-between border-b border-white/[0.05] px-3 py-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-rice/35">Dòng sự kiện</span>
              <span className="tabular text-[10px] text-gold-300/80">08:42 còn lại</span>
            </div>
            {[
              {
                icon: MessageSquareHeart,
                name: "Hoa Sen Hồng",
                text: "HN cố lên!",
                color: "text-lacquer-300",
                points: "+3",
              },
              { icon: Sparkles, name: "Cà Phê Sữa Đá", text: "Tặng Sư tử", color: "text-gold-300", points: "+100" },
              { icon: CircleDot, name: "Sóng Biển Xanh", text: "HCM dẫn đầu!", color: "text-jade-300", points: "+3" },
            ].map((row, i) => (
              <div key={i} className="flex items-center gap-2.5 border-b border-white/[0.04] px-3 py-2 last:border-0">
                <row.icon className={cx("h-3.5 w-3.5 shrink-0", row.color)} />
                <span className="w-24 shrink-0 truncate text-[11px] font-medium text-rice/70">{row.name}</span>
                <span className="min-w-0 flex-1 truncate text-[11px] text-rice/40">{row.text}</span>
                <span className={cx("tabular text-[11px] font-semibold", row.color)}>{row.points}</span>
              </div>
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between text-[10px] text-rice/30">
            <span>Vietnam Battle · Hà Nội vs TP. Hồ Chí Minh</span>
            <span className="tabular">2.474 tương tác</span>
          </div>
        </div>
      </motion.div>
    </div>

    <div className="absolute bottom-7 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[10px] uppercase tracking-[0.3em] text-rice/25 md:flex">
      Khám phá
      <span className="h-8 w-px bg-gradient-to-b from-gold-400/50 to-transparent" />
    </div>
  </section>
);

const PreviewTeam = ({
  province,
  score,
  align,
}: {
  province: NonNullable<ReturnType<typeof getProvince>>;
  score: number;
  align: "left" | "right";
}) => (
  <div className={cx("flex min-w-0 flex-col gap-1.5", align === "right" ? "items-end text-right" : "items-start")}>
    <ProvinceCrest province={province} className="h-14 w-14" showName={false} />
    <p className="w-full truncate text-xs font-semibold text-rice/80">{province.name}</p>
    <p className={cx("tabular text-xl font-extrabold", align === "right" ? "text-jade-300" : "text-lacquer-300")}>
      {formatNumber(score)}
    </p>
    <div className={cx("h-1 w-full rounded-full", align === "right" ? "bg-jade-400/50" : "bg-lacquer-500/60")} />
  </div>
);

// ---------------------------------------------------------------------------
// Game cards
// ---------------------------------------------------------------------------

const GamesShowcase = () => (
  <section id="games" className="relative mx-auto max-w-7xl px-5 py-24 md:px-8">
    <SectionIntro
      eyebrow="Sân khấu chính"
      title={
        <>
          Nhiều tựa game. <span className="text-gradient-gold">Một hệ sinh thái.</span>
        </>
      }
      description="Mỗi game chạy độc lập trên cùng một lõi realtime, cùng hệ thống quà tặng và cùng trung tâm điều khiển. Streamer có thể mở nhiều sân khấu cùng lúc."
    />
    <div className="mt-12 grid gap-6 lg:grid-cols-2">
      <DetectiveCard />
      <BattleCard />
      <DrillCard />
      <TerritoryCard />
      <HubCard />
      <SpinCard />
      <MiniWorldCard />
      {TIKPLAY_GAME_IDS.map((gameId) => (
        <TikPlayCard key={gameId} gameId={gameId} />
      ))}
    </div>
  </section>
);

const TERRITORY_PREVIEW_COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7"];
const TERRITORY_PREVIEW_CELLS = Array.from({ length: 18 * 9 }, (_, i) => {
  const x = i % 18;
  const y = Math.floor(i / 18);
  if (Math.hypot(x - 5, y - 4) < 3.3) return TERRITORY_PREVIEW_COLORS[0];
  if (Math.hypot(x - 12, y - 5) < 2.9) return TERRITORY_PREVIEW_COLORS[1];
  if (Math.hypot(x - 8, y - 7) < 2.3) return TERRITORY_PREVIEW_COLORS[2];
  if (x > 14 && y < 3) return TERRITORY_PREVIEW_COLORS[3];
  if (x < 3 && y > 5) return TERRITORY_PREVIEW_COLORS[4];
  return null;
});

const DetectiveCard = () => (
  <motion.div {...fadeUp}>
    <Link
      to="/detective"
      className="group panel-hover relative flex h-full flex-col gap-6 overflow-hidden rounded-3xl border border-[#C6A36A]/20 p-6"
      style={{ background: "linear-gradient(160deg, rgba(198,163,106,0.10), rgba(10,14,24,0.9) 45%)" }}
    >
      <div className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full blur-2xl" style={{ background: "radial-gradient(circle, rgba(198,163,106,0.25), transparent 70%)" }} />
      <div className="relative mx-auto w-full max-w-[320px] overflow-hidden rounded-2xl border border-[#C6A36A]/20 bg-[#10151D] p-5">
        <div className="space-y-2">
          <div className="h-2 w-24 rounded bg-[#C6A36A]/30" />
          <div className="h-2 w-full rounded bg-white/10" />
          <div className="h-2 w-5/6 rounded bg-white/10" />
          <div className="mt-4 rounded-lg border border-[#354150] bg-[#1B2531] p-3">
            <div className="text-[10px] uppercase tracking-[0.2em] text-[#C6A36A]">Case File</div>
            <div className="mt-2 text-sm font-semibold text-[#E8E1D5]">CASE-001 · Căn phòng khóa kín</div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-[#10151D]"><div className="h-full w-2/3 rounded-full bg-[#C6A36A]" /></div>
          </div>
        </div>
        <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_40px_rgba(0,0,0,0.55)]" />
      </div>
      <div className="relative min-w-0 flex-1">
        <span className="chip-gold text-[10px] uppercase tracking-[0.2em]">Mới · Detective</span>
        <h3 className="mt-3 font-display text-2xl font-semibold text-rice">The Case Room</h3>
        <p className="mt-1 text-sm font-medium tracking-wide text-gold-300/80">Phá án · Hồ sơ · Chứng cứ · Suy luận</p>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-rice/45">
          Đọc hồ sơ vụ án, soi tài liệu, thẩm vấn nghi phạm, nối chứng cứ và đưa ra kết luận. Mỗi vụ án là một câu chuyện điều tra hoàn chỉnh.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {["5 vụ án mẫu", "Chấm điểm server-side", "Lưu tiến độ"].map((tag) => (
            <li key={tag} className="chip">{tag}</li>
          ))}
        </ul>
        <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-gold-300 transition group-hover:gap-2.5">
          <ShieldCheck className="h-3.5 w-3.5" /> Vào phòng điều tra <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  </motion.div>
);

const TerritoryCard = () => (
  <motion.div {...fadeUp}>
    <Link
      to="/territory"
      className="group panel-hover relative flex h-full flex-col gap-6 overflow-hidden rounded-3xl border border-white/[0.07] p-6"
    >
      <div className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-radial-jade blur-2xl" />
      <div className="relative w-full overflow-hidden rounded-2xl border border-white/10 bg-ink-950 p-2">
        <div className="grid gap-[2px]" style={{ gridTemplateColumns: "repeat(18, minmax(0, 1fr))" }}>
          {TERRITORY_PREVIEW_CELLS.map((color, i) => (
            <span
              key={i}
              className="aspect-square rounded-[1px]"
              style={{ background: color ?? "rgba(255,255,255,0.035)" }}
            />
          ))}
        </div>
        <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_40px_rgba(0,0,0,0.55)]" />
      </div>
      <div className="relative min-w-0 flex-1">
        <span className="chip-jade text-[10px] uppercase tracking-[0.2em]">Game 03 · Mới</span>
        <h3 className="mt-3 font-display text-2xl font-semibold text-rice">Territory War</h3>
        <p className="mt-1 text-sm font-medium tracking-wide text-jade-300/80">12 đội · 1 sân · tô lãnh thổ</p>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-rice/45">
          Tối đa 12 đội cùng tô màu lãnh thổ trên một sân chung. Viewer thả bóng, bom, sét để mở rộng vùng kiểm soát;
          đội đầu tiên giữ 51% diện tích liên tục 10 giây sẽ thắng ván.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {["Tỉnh thành & Quốc gia", "Tactical / Chaos", "Mock mode + bot"].map((tag) => (
            <li key={tag} className="chip">
              {tag}
            </li>
          ))}
        </ul>
        <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-jade-300 transition group-hover:gap-2.5">
          <Map className="h-3.5 w-3.5" /> Mở Territory War <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  </motion.div>
);

const HubCard = () => (
  <motion.div {...fadeUp}>
    <Link
      to="/hub"
      className="group panel-hover relative flex h-full flex-col gap-6 overflow-hidden rounded-3xl border border-white/[0.07] p-6"
    >
      <div className="pointer-events-none absolute -left-10 -top-16 h-56 w-56 rounded-full bg-radial-red blur-2xl" />
      <div className="pointer-events-none absolute -bottom-16 -right-10 h-56 w-56 rounded-full bg-radial-jade blur-2xl" />
      <div className="relative mx-auto grid w-full max-w-[300px] grid-cols-2 overflow-hidden rounded-2xl border border-white/10 bg-ink-950">
        <div className="relative flex aspect-square flex-col items-center justify-center gap-2 border-r border-white/[0.06] bg-jade-500/[0.06]">
          <Skull className="h-10 w-10 text-jade-300" />
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-jade-300/80">Zombie Survival</span>
        </div>
        <div className="relative flex aspect-square flex-col items-center justify-center gap-2 bg-gold-400/[0.06]">
          <Swords className="h-10 w-10 text-gold-300" />
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold-300/80">Viewer Battle</span>
        </div>
        <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_40px_rgba(0,0,0,0.55)]" />
      </div>
      <div className="relative min-w-0 flex-1">
        <span className="chip-red text-[10px] uppercase tracking-[0.2em]">Game 04 · Đấu trường 2D</span>
        <h3 className="mt-3 font-display text-2xl font-semibold text-rice">Game Hub</h3>
        <p className="mt-1 text-sm font-medium tracking-wide text-lacquer-300/80">Zombie Survival · Viewer Battle</p>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-rice/45">
          Hai đấu trường 2D chạy chung một server: 100 người sống sót bảo vệ căn cứ trước các đợt zombie, hoặc đấu
          trường sinh tồn với kỹ năng, boss và vùng an toàn thu nhỏ.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {["100 người chơi", "Boss & kỹ năng", "Overlay 9:16"].map((tag) => (
            <li key={tag} className="chip">
              {tag}
            </li>
          ))}
        </ul>
        <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-lacquer-300 transition group-hover:gap-2.5">
          <Swords className="h-3.5 w-3.5" /> Mở Game Hub <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  </motion.div>
);

const SpinCard = () => (
  <motion.div {...fadeUp}>
    <Link
      to="/spin"
      className="group panel-hover relative flex h-full flex-col gap-6 overflow-hidden rounded-3xl border border-white/[0.07] p-6"
    >
      <div className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-radial-gold blur-2xl" />
      <div className="relative mx-auto flex aspect-square w-full max-w-[240px] items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-ink-950">
        <span className="absolute h-[170px] w-[170px] rounded-full border border-gold-400/25 animate-spin-slow" />
        <span
          className="absolute h-[120px] w-[120px] rounded-full border border-dashed border-lacquer-500/40 animate-spin-slow"
          style={{ animationDirection: "reverse" }}
        />
        <span className="absolute h-[72px] w-[72px] rounded-full border border-jade-400/40" />
        <span className="relative flex h-12 w-12 items-center justify-center rounded-full border border-gold-400/50 bg-gradient-to-br from-gold-300/30 to-lacquer-600/30 shadow-glow-gold">
          <Swords className="h-6 w-6 text-gold-200" />
        </span>
        <span className="pointer-events-none absolute inset-0 shadow-[inset_0_0_40px_rgba(0,0,0,0.55)]" />
      </div>
      <div className="relative min-w-0 flex-1">
        <span className="chip-gold text-[10px] uppercase tracking-[0.2em]">Game 05 · 3D</span>
        <h3 className="mt-3 font-display text-2xl font-semibold text-rice">Spin Clash</h3>
        <p className="mt-1 text-sm font-medium tracking-wide text-gold-300/80">
          Đấu trường con quay · vật lý Rapier 3D
        </p>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-rice/45">
          Con quay 3D đối kháng bằng vật lý thật: 10 mẫu con quay, 10 buff, combo quà tặng, vòng đấu tự động và nhà vô
          địch ở lại bảo vệ ngôi.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {["10 con quay", "10 buff", "Gift mapping"].map((tag) => (
            <li key={tag} className="chip">
              {tag}
            </li>
          ))}
        </ul>
        <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-gold-300 transition group-hover:gap-2.5">
          <Swords className="h-3.5 w-3.5" /> Mở Spin Clash <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  </motion.div>
);

const MINI_PREVIEW = Array.from({ length: 12 * 7 }, (_, i) => {
  const x = i % 12;
  const y = Math.floor(i / 12);
  if (x >= 4 && x <= 7 && y >= 2 && y <= 4) return "plaza";
  if (x < 4 && y < 4) return "house";
  if (x > 7 && y < 3) return "shop";
  if (y >= 5) return "park";
  return null;
});

const MiniWorldCard = () => (
  <motion.div {...fadeUp}>
    <Link
      to="/miniworld"
      className="group panel-hover relative flex h-full flex-col gap-6 overflow-hidden rounded-3xl border border-white/[0.07] p-6"
    >
      <div className="pointer-events-none absolute -left-10 -top-16 h-56 w-56 rounded-full bg-radial-jade blur-2xl" />
      <div className="relative mx-auto w-full max-w-[300px] overflow-hidden rounded-2xl border border-white/10 bg-ink-950 p-2">
        <div className="grid gap-[2px]" style={{ gridTemplateColumns: "repeat(12, minmax(0, 1fr))" }}>
          {MINI_PREVIEW.map((cell, i) => (
            <span
              key={i}
              className="aspect-square rounded-[2px]"
              style={{
                background:
                  cell === "house"
                    ? "#f5c451"
                    : cell === "shop"
                      ? "#f43f5e"
                      : cell === "plaza"
                        ? "#2dd4bf"
                        : cell === "park"
                          ? "rgba(45,212,191,0.35)"
                          : "rgba(255,255,255,0.06)",
              }}
            />
          ))}
        </div>
        <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_40px_rgba(0,0,0,0.55)]" />
      </div>
      <div className="relative min-w-0 flex-1">
        <span className="chip-jade text-[10px] uppercase tracking-[0.2em]">Game 06 · Pixel City</span>
        <h3 className="mt-3 font-display text-2xl font-semibold text-rice">Thế Giới Mini Live</h3>
        <p className="mt-1 text-sm font-medium tracking-wide text-jade-300/80">Thành phố pixel tương tác</p>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-rice/45">
          Thành phố pixel sống động: cư dân đi lại, NPC tương tác, camera tự động và hệ thống quà tặng mở đại tiệc thành
          phố, nâng cấp nhà và nuôi rồng con.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {["Bản đồ tile", "NPC & cư dân", "Quà tặng thành phố"].map((tag) => (
            <li key={tag} className="chip">
              {tag}
            </li>
          ))}
        </ul>
        <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-jade-300 transition group-hover:gap-2.5">
          <Map className="h-3.5 w-3.5" /> Mở Thế Giới Mini <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  </motion.div>
);

const TIKPLAY_ICONS: Record<TikplayGameId, LucideIcon> = {
  "tank-clash": Crosshair,
  "blox-racers": Car,
  "battle-pet-royale": PawPrint,
  "marble-rush": CircleDot,
  "shove-the-snow": Snowflake,
};

const TIKPLAY_TAGS: Record<TikplayGameId, string[]> = {
  "tank-clash": ["100 xe tăng", "8 kỹ năng quà", "Chat vs Chat"],
  "blox-racers": ["5 đường đua", "11 hành động", "Người thắng ở lại"],
  "battle-pet-royale": ["150 pet", "6 độ hiếm", "Lưu qua buổi live"],
  "marble-rush": ["3 đường đua", "Bom · chuối · bão", "Giải đấu"],
  "shove-the-snow": ["1.000.000 tuyết", "Xẻng chuột", "Streamer vs Chat"],
};

// ---------------------------------------------------------------------------
// TIKPLAY - preview nhỏ cho từng game
// ---------------------------------------------------------------------------

const TankSprite = ({
  x,
  y,
  color,
  rotate,
  power,
}: {
  x: number;
  y: number;
  color: string;
  rotate: number;
  power: boolean;
}) => (
  <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${power ? 1.2 : 1})`}>
    {power && (
      <polygon
        points="0,-18 15.6,-9 15.6,9 0,18 -15.6,9 -15.6,-9"
        fill="rgba(56,189,248,0.12)"
        stroke="#38bdf8"
        strokeWidth="1"
      />
    )}
    <rect x="-12" y="-10" width="24" height="5" rx="2" fill="#111827" />
    <rect x="-12" y="5" width="24" height="5" rx="2" fill="#111827" />
    <rect x="-9" y="-7" width="18" height="14" rx="3" fill={color} />
    <circle r="5" fill={power ? "#fde68a" : color} stroke="rgba(0,0,0,0.35)" />
    <rect x="3" y="-1.6" width={power ? 17 : 14} height="3.2" rx="1.6" fill="#334155" />
    {power && <rect x="3" y="-5" width="15" height="2.6" rx="1.3" fill="#334155" />}
  </g>
);

const TANK_PREVIEW: Array<{ x: number; y: number; color: string; rotate: number; power: boolean }> = [
  { x: 48, y: 40, color: "#38bdf8", rotate: -18, power: false },
  { x: 128, y: 44, color: "#f472b6", rotate: 24, power: false },
  { x: 86, y: 82, color: "#fbbf24", rotate: -8, power: true },
  { x: 158, y: 86, color: "#a3e635", rotate: 30, power: false },
];

const TankClashPreview = () => (
  <svg viewBox="0 0 200 120" className="aspect-[5/3] w-full">
    <defs>
      <linearGradient id="tp-tank-turf" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#238b46" />
        <stop offset="1" stopColor="#14532d" />
      </linearGradient>
    </defs>
    <rect width="200" height="120" fill="url(#tp-tank-turf)" />
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <rect key={i} x={i * 34} width="17" height="120" fill="rgba(255,255,255,0.04)" />
    ))}
    <line x1="0" y1="60" x2="200" y2="60" stroke="rgba(255,255,255,0.18)" />
    <circle cx="100" cy="60" r="24" fill="none" stroke="rgba(255,255,255,0.22)" />
    {TANK_PREVIEW.map((tank, i) => (
      <TankSprite key={i} {...tank} />
    ))}
  </svg>
);

const CarSprite = ({ x, y, rotate, color }: { x: number; y: number; rotate: number; color: string }) => (
  <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
    <rect x="-9" y="-5" width="18" height="10" rx="2.5" fill={color} />
    <rect x="-4" y="-4" width="7" height="8" rx="1.5" fill="#e0f2fe" />
    <rect x="-10" y="-6" width="4" height="3" rx="1" fill="#111827" />
    <rect x="6" y="-6" width="4" height="3" rx="1" fill="#111827" />
    <rect x="-10" y="3" width="4" height="3" rx="1" fill="#111827" />
    <rect x="6" y="3" width="4" height="3" rx="1" fill="#111827" />
  </g>
);

const BLOX_BLOCKS: Array<[number, number, number, number]> = [
  [10, 55, 26, 65],
  [42, 38, 34, 82],
  [168, 46, 28, 74],
];

const BloxRacersPreview = () => (
  <svg viewBox="0 0 200 120" className="aspect-[5/3] w-full">
    <defs>
      <linearGradient id="tp-blox-sky" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#7dd3fc" />
        <stop offset="1" stopColor="#fbbf24" />
      </linearGradient>
    </defs>
    <rect width="200" height="120" fill="url(#tp-blox-sky)" />
    {BLOX_BLOCKS.map(([x, y, w, h], i) => (
      <rect key={i} x={x} y={y} width={w} height={h} fill={i % 2 ? "#c2703d" : "#9a3412"} opacity="0.7" />
    ))}
    <path
      d="M -10 90 C 40 40, 70 110, 110 66 S 160 20, 210 54"
      fill="none"
      stroke="#27272a"
      strokeWidth="26"
      strokeLinecap="round"
    />
    <path
      d="M -10 90 C 40 40, 70 110, 110 66 S 160 20, 210 54"
      fill="none"
      stroke="#52525b"
      strokeWidth="18"
      strokeLinecap="round"
    />
    <path
      d="M -10 90 C 40 40, 70 110, 110 66 S 160 20, 210 54"
      fill="none"
      stroke="rgba(255,255,255,0.5)"
      strokeWidth="1.5"
      strokeDasharray="6 7"
    />
    <CarSprite x={36} y={72} rotate={-18} color="#38bdf8" />
    <CarSprite x={100} y={78} rotate={22} color="#f472b6" />
    <CarSprite x={150} y={45} rotate={-14} color="#a3e635" />
    <g transform="translate(186 46)">
      <rect x="-2" y="-16" width="4" height="26" fill="#0f172a" />
      <rect x="-12" y="-20" width="24" height="8" fill="#f8fafc" />
      {[0, 1, 2].map((i) => (
        <rect key={i} x={-12 + i * 8} y={-20} width="4" height="4" fill="#111827" />
      ))}
    </g>
  </svg>
);

const PetSprite = ({
  x,
  y,
  main,
  dark,
  light,
  flip = 1,
}: {
  x: number;
  y: number;
  main: string;
  dark: string;
  light: string;
  flip?: number;
}) => (
  <g transform={`translate(${x} ${y}) scale(${flip} 1)`}>
    <ellipse cx="0" cy="12" rx="12" ry="3" fill="rgba(0,0,0,0.25)" />
    <rect x="-10" y="-6" width="20" height="16" rx="5" fill={main} />
    <rect x="-7" y="6" width="4" height="6" fill={dark} />
    <rect x="3" y="6" width="4" height="6" fill={dark} />
    <rect x="-7" y="-14" width="16" height="12" rx="4" fill={main} />
    <rect x="-9" y="-18" width="5" height="5" fill={dark} />
    <rect x="6" y="-18" width="5" height="5" fill={dark} />
    <rect x="-3" y="-10" width="3" height="3" fill="#fff" />
    <rect x="4" y="-10" width="3" height="3" fill="#fff" />
    <rect x="-2" y="-9" width="1.5" height="2" fill="#111827" />
    <rect x="5" y="-9" width="1.5" height="2" fill="#111827" />
    <rect x="-4" y="-4" width="8" height="2" fill={light} />
  </g>
);

const BattlePetRoyalePreview = () => (
  <svg viewBox="0 0 200 120" className="aspect-[5/3] w-full">
    <defs>
      <linearGradient id="tp-pet-sky" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#7c2d5e" />
        <stop offset="0.5" stopColor="#f59e0b" />
        <stop offset="1" stopColor="#b45309" />
      </linearGradient>
    </defs>
    <rect width="200" height="120" fill="url(#tp-pet-sky)" />
    {[0, 1, 2, 3].map((i) => (
      <rect key={i} x="70" y={42 + i * 7} width="60" height="5" fill={i % 2 ? "#fde68a" : "#fbbf24"} />
    ))}
    <rect y="62" width="200" height="58" fill="#d97745" />
    <ellipse
      cx="100"
      cy="92"
      rx="82"
      ry="30"
      fill="#f4c27a"
      stroke="rgba(255,255,255,0.6)"
      strokeDasharray="5 5"
      strokeWidth="1.5"
    />
    <rect x="24" y="58" width="10" height="30" fill="#d6b16a" />
    <rect x="170" y="50" width="10" height="34" fill="#d6b16a" />
    <PetSprite x={72} y={82} main="#fb923c" dark="#c2410c" light="#fde68a" />
    <PetSprite x={110} y={94} main="#38bdf8" dark="#1d4ed8" light="#bae6fd" flip={-1} />
    <PetSprite x={142} y={80} main="#4ade80" dark="#15803d" light="#dcfce7" />
  </svg>
);

const MarbleDot = ({ x, y, c1, c2, r = 6 }: { x: number; y: number; c1: string; c2: string; r?: number }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill={c2} />
    <circle cx={x - 1.5} cy={y - 2} r={r * 0.7} fill={c1} />
    <circle cx={x - 2.5} cy={y - 3} r={r * 0.25} fill="#fff" opacity="0.85" />
  </g>
);

const MARBLE_DOTS: Array<{ x: number; y: number; c1: string; c2: string }> = [
  { x: 150, y: 20, c1: "#f472b6", c2: "#be185d" },
  { x: 120, y: 28, c1: "#38bdf8", c2: "#1d4ed8" },
  { x: 70, y: 48, c1: "#a3e635", c2: "#3f6212" },
  { x: 48, y: 78, c1: "#fde047", c2: "#b45309" },
  { x: 90, y: 100, c1: "#c084fc", c2: "#6d28d9" },
];

const MarbleRushPreview = () => (
  <svg viewBox="0 0 200 120" className="aspect-[5/3] w-full">
    <defs>
      <linearGradient id="tp-marble-sky" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#fb923c" />
        <stop offset="1" stopColor="#6d28d9" />
      </linearGradient>
    </defs>
    <rect width="200" height="120" fill="url(#tp-marble-sky)" />
    {[12, 44, 80, 150].map((x, i) => (
      <circle key={i} cx={x} cy={20 + i * 13} r="1" fill="rgba(255,255,255,0.5)" />
    ))}
    <path
      d="M 180 12 C 40 24, 170 52, 30 66 S 150 96, 18 112"
      fill="none"
      stroke="#78350f"
      strokeWidth="13"
      strokeLinecap="round"
    />
    <path
      d="M 180 12 C 40 24, 170 52, 30 66 S 150 96, 18 112"
      fill="none"
      stroke="#fbbf24"
      strokeWidth="9"
      strokeLinecap="round"
    />
    <path
      d="M 180 12 C 40 24, 170 52, 30 66 S 150 96, 18 112"
      fill="none"
      stroke="rgba(255,255,255,0.5)"
      strokeWidth="1.5"
    />
    {MARBLE_DOTS.map((dot, i) => (
      <MarbleDot key={i} {...dot} />
    ))}
  </svg>
);

const SNOW_TREE_LIGHTS: Array<[number, number, string]> = [
  [92, 26, "#f87171"],
  [104, 30, "#fbbf24"],
  [98, 38, "#38bdf8"],
];

const ShoveTheSnowPreview = () => (
  <svg viewBox="0 0 200 120" className="aspect-[5/3] w-full">
    <defs>
      <linearGradient id="tp-snow-sky" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#0b1d2e" />
        <stop offset="1" stopColor="#12324a" />
      </linearGradient>
    </defs>
    <rect width="200" height="120" fill="url(#tp-snow-sky)" />
    <g>
      <rect x="8" y="32" width="34" height="26" fill="#5f3b2a" />
      <polygon points="4,32 25,14 46,32" fill="#7f1d1d" />
      <rect x="16" y="40" width="7" height="8" fill="#fde68a" />
      <rect x="28" y="40" width="7" height="8" fill="#fde68a" />
    </g>
    <g>
      <rect x="150" y="24" width="38" height="30" fill="#3f4d63" />
      <polygon points="146,24 169,6 192,24" fill="#1e3a8a" />
      <rect x="158" y="33" width="8" height="9" fill="#fde68a" />
      <rect x="172" y="33" width="8" height="9" fill="#fde68a" />
    </g>
    <g>
      <rect x="96" y="40" width="6" height="12" fill="#78350f" />
      <polygon points="99,8 84,28 114,28" fill="#15803d" />
      <polygon points="99,18 80,42 118,42" fill="#166534" />
      {SNOW_TREE_LIGHTS.map(([x, y, color], i) => (
        <circle key={i} cx={x} cy={y} r="2" fill={color} />
      ))}
    </g>
    <rect y="56" width="200" height="64" fill="#e2e8f0" />
    <ellipse cx="100" cy="70" rx="110" ry="16" fill="#f8fafc" />
    <ellipse cx="70" cy="96" rx="22" ry="9" fill="#94a3b8" opacity="0.5" />
    <g transform="translate(128 86) rotate(-28)">
      <rect x="-3" y="-26" width="6" height="30" rx="3" fill="#1e293b" />
      <rect x="-14" y="0" width="28" height="22" rx="5" fill="#1d4ed8" />
      <rect x="-11" y="3" width="22" height="14" rx="3" fill="#3b82f6" />
    </g>
    {[
      [30, 20],
      [60, 60],
      [140, 70],
      [174, 56],
      [120, 30],
      [20, 84],
      [182, 96],
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r="1.4" fill="#fff" opacity="0.8" />
    ))}
  </svg>
);

const TikPlayPreview = ({ gameId }: { gameId: TikplayGameId }) => {
  switch (gameId) {
    case "tank-clash":
      return <TankClashPreview />;
    case "blox-racers":
      return <BloxRacersPreview />;
    case "battle-pet-royale":
      return <BattlePetRoyalePreview />;
    case "marble-rush":
      return <MarbleRushPreview />;
    case "shove-the-snow":
      return <ShoveTheSnowPreview />;
    default:
      return null;
  }
};

const TikPlayCard = ({ gameId }: { gameId: TikplayGameId }) => {
  const meta = TIKPLAY_GAMES[gameId];
  const Icon = TIKPLAY_ICONS[gameId];
  return (
    <motion.div {...fadeUp}>
      <Link
        to={`/${gameId}`}
        className="group panel-hover relative flex h-full flex-col gap-6 overflow-hidden rounded-3xl border border-white/[0.07] p-6"
      >
        <div
          className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full blur-2xl"
          style={{ background: `radial-gradient(circle, ${meta.accent}33, transparent 70%)` }}
        />
        <div className="relative mx-auto w-full max-w-[320px] overflow-hidden rounded-2xl border border-white/10 bg-ink-950">
          <TikPlayPreview gameId={gameId} />
          <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_40px_rgba(0,0,0,0.55)]" />
        </div>
        <div className="relative min-w-0 flex-1">
          <span
            className="chip text-[10px] uppercase tracking-[0.2em]"
            style={{ borderColor: `${meta.accent}44`, background: `${meta.accent}14`, color: meta.accent }}
          >
            TikPlay · {meta.genre}
          </span>
          <h3 className="mt-3 font-display text-2xl font-semibold text-rice">{meta.name}</h3>
          <p className="mt-1 text-sm font-medium tracking-wide" style={{ color: meta.accentSoft }}>
            {meta.subtitle}
          </p>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-rice/45">{meta.description}</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {TIKPLAY_TAGS[gameId].map((tag) => (
              <li key={tag} className="chip">
                {tag}
              </li>
            ))}
          </ul>
          <span
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold transition group-hover:gap-2.5"
            style={{ color: meta.accentSoft }}
          >
            <Icon className="h-3.5 w-3.5" /> Mở {meta.name} <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </Link>
    </motion.div>
  );
};

const BattleCard = () => {
  const a = getProvince("ha-noi");
  const b = getProvince("ho-chi-minh");
  return (
    <motion.article
      {...fadeUp}
      className="group panel-hover relative overflow-hidden rounded-3xl border border-white/[0.07]"
    >
      <div className="relative h-[260px] overflow-hidden">
        <div className="absolute inset-0 flex">
          {a && (
            <div className="relative w-1/2 overflow-hidden">
              <ProvinceScene province={a} />
            </div>
          )}
          {b && (
            <div className="relative w-1/2 overflow-hidden">
              <ProvinceScene province={b} />
            </div>
          )}
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/30 to-transparent" />
        <div className="absolute inset-x-0 top-5 flex items-center justify-between px-6">
          <span className="chip-gold text-[10px] uppercase tracking-[0.2em]">Game 01</span>
          <span className="flex items-center gap-1.5 rounded-full border border-lacquer-500/30 bg-ink-950/60 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest text-lacquer-300 backdrop-blur">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lacquer-400" /> vs
          </span>
        </div>
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-end gap-4">
          {a && <ProvinceCrest province={a} className="h-16 w-16" showName={false} />}
          <span className="mb-2 font-display text-lg font-bold text-gold-300">VS</span>
          {b && <ProvinceCrest province={b} className="h-16 w-16" showName={false} />}
        </div>
      </div>
      <div className="relative -mt-2 p-6 pt-3">
        <h3 className="font-display text-2xl font-semibold text-rice">Vietnam Battle</h3>
        <p className="mt-1 text-sm font-medium tracking-wide text-gold-300/80">Đấu trường 63 đơn vị hành chính</p>
        <p className="mt-3 text-sm leading-relaxed text-rice/45">
          Hai tỉnh thành đối đầu. Khán giả bình luận từ khoá, thả tim và tặng quà để nâng điểm. Tỉnh dẫn đầu lập tức
          được "spotlight" với địa danh, món ăn và linh hồn văn hoá riêng.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {["Điểm theo sự kiện", "Spotlight dẫn đầu", "Lịch sử trận đấu"].map((tag) => (
            <li key={tag} className="chip">
              {tag}
            </li>
          ))}
        </ul>
        <div className="mt-6 flex items-center gap-2">
          <Link to="/battle" className="btn-primary">
            <Play className="h-3.5 w-3.5" /> Chơi ngay
          </Link>
          <Link to="/admin/battle" className="btn-secondary">
            Điều khiển <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </motion.article>
  );
};

const DrillCard = () => (
  <motion.article
    {...fadeUp}
    transition={{ ...fadeUp.transition, delay: 0.08 }}
    className="group panel-hover relative overflow-hidden rounded-3xl border border-white/[0.07]"
  >
    <div className="relative h-[260px] overflow-hidden">
      <DrillKeyArt className="transition-transform duration-700 group-hover:scale-[1.03]" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/20 to-transparent" />
      <div className="absolute inset-x-0 top-5 flex items-center justify-between px-6">
        <span className="chip-jade text-[10px] uppercase tracking-[0.2em]">Game 02</span>
        <span className="flex items-center gap-1.5 rounded-full border border-jade-400/30 bg-ink-950/60 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest text-jade-300 backdrop-blur">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-jade-400" /> 1.020 m
        </span>
      </div>
      <div className="absolute bottom-4 left-6">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-jade-400/30 bg-ink-950/70 backdrop-blur">
          <Pickaxe className="h-6 w-6 text-jade-300" />
        </div>
      </div>
    </div>
    <div className="relative -mt-2 p-6 pt-3">
      <h3 className="font-display text-2xl font-semibold text-rice">Deep Drill</h3>
      <p className="mt-1 text-sm font-medium tracking-wide text-jade-300/80">Khoan sâu · Sinh tồn · Nâng cấp</p>
      <p className="mt-3 text-sm leading-relaxed text-rice/45">
        Điều khiển máy khoan xuyên 12 tầng địa chất, thu thập quặng quý, đối mặt dung nham và sinh vật lòng đất. Khán
        giả có thể tiếp nhiên liệu, sửa máy - hoặc thả thêm hiểm hoạ.
      </p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {["12 tầng địa chất", "Quà tặng = hành động", "Lưu trạng thái"].map((tag) => (
          <li key={tag} className="chip">
            {tag}
          </li>
        ))}
      </ul>
      <div className="mt-6 flex items-center gap-2">
        <Link to="/drill" className="btn-jade">
          <Play className="h-3.5 w-3.5" /> Chơi ngay
        </Link>
        <Link to="/admin/drill" className="btn-secondary">
          Điều khiển <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  </motion.article>
);

// ---------------------------------------------------------------------------
// Features
// ---------------------------------------------------------------------------

const PlatformFeatures = () => (
  <section className="relative border-y border-white/[0.05] bg-ink-950/40">
    <div className="mx-auto max-w-7xl px-5 py-20 md:px-8">
      <SectionIntro
        eyebrow="Kiến trúc"
        title="Được xây như một sản phẩm vận hành thật"
        description="Không phải mockup tĩnh: máy chủ giữ trạng thái chính thức, ghi nhận sự kiện có chống trùng lặp, và mọi màn hình đều đồng bộ qua WebSocket."
      />
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: Radio,
            title: "Realtime có thẩm quyền",
            text: "Server là nguồn chân lý cho điểm số, tài nguyên và trạng thái trận. Client chỉ hiển thị.",
          },
          {
            icon: MonitorPlay,
            title: "Overlay OBS / TikTok Studio",
            text: "Browser Source trong suốt, chuẩn 1920×1080, tự kết nối lại, cấu hình hoàn toàn qua URL.",
          },
          {
            icon: ShieldCheck,
            title: "Trung tâm điều khiển",
            text: "Điều khiển cả hai game, quản lý 63 tỉnh, quà tặng, kết nối livestream và overlay.",
          },
          {
            icon: Landmark,
            title: "Dữ liệu lịch sử 63 đơn vị",
            description: undefined,
            text: "Bộ dữ liệu đầy đủ trước sáp nhập 2025, được lưu độc lập với địa giới hành chính hiện hành.",
          },
        ].map((feature, i) => (
          <motion.div
            key={feature.title}
            {...fadeUp}
            transition={{ ...fadeUp.transition, delay: i * 0.06 }}
            className="panel group p-5"
          >
            <span className="inline-flex rounded-xl border border-gold-400/20 bg-gold-400/[0.07] p-2.5 text-gold-300">
              <feature.icon className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-sm font-semibold text-rice/90">{feature.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-rice/40">{feature.text}</p>
          </motion.div>
        ))}
      </div>
    </div>
  </section>
);

// ---------------------------------------------------------------------------
// How it works
// ---------------------------------------------------------------------------

const HowItWorks = () => (
  <section className="mx-auto max-w-7xl px-5 py-24 md:px-8">
    <SectionIntro eyebrow="Luồng vận hành" title="Từ livestream đến sân khấu trong ba bước" align="center" />
    <div className="relative mt-14 grid gap-8 md:grid-cols-3">
      <div className="pointer-events-none absolute left-[16%] right-[16%] top-9 hidden h-px bg-gradient-to-r from-transparent via-gold-400/25 to-transparent md:block" />
      {[
        {
          icon: MonitorPlay,
          step: "01",
          title: "Mở game & overlay",
          text: "Streamer mở /battle hoặc /drill, thêm overlay trong suốt vào OBS hoặc TikTok LIVE Studio bằng Browser Source.",
        },
        {
          icon: MessageSquareHeart,
          step: "02",
          title: "Khán giả tiếp lửa",
          text: "Bình luận từ khoá ủng hộ tỉnh, thả tim, theo dõi hoặc tặng quà. Mọi sự kiện đi qua cùng một pipeline đã kiểm soát.",
        },
        {
          icon: Trophy,
          step: "03",
          title: "Sân khấu phản hồi",
          text: "Điểm số cập nhật tức thì, spotlight đổi theo tỉnh dẫn đầu, máy khoan nhận tiếp tế hoặc hiểm hoạ.",
        },
      ].map((item, i) => (
        <motion.div
          key={item.step}
          {...fadeUp}
          transition={{ ...fadeUp.transition, delay: i * 0.1 }}
          className="relative text-center"
        >
          <div className="relative mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-2xl border border-gold-400/25 bg-ink-900 shadow-glow-gold">
            <item.icon className="h-7 w-7 text-gold-300" />
            <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border border-gold-400/40 bg-ink-950 text-[10px] font-bold text-gold-300">
              {item.step}
            </span>
          </div>
          <h3 className="mt-5 font-display text-lg font-semibold text-rice">{item.title}</h3>
          <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-rice/40">{item.text}</p>
        </motion.div>
      ))}
    </div>
  </section>
);

// ---------------------------------------------------------------------------
// Băng chuyền tỉnh thành
// ---------------------------------------------------------------------------

const ProvinceMarquee = () => {
  const doubled = [...PROVINCES, ...PROVINCES];
  return (
    <section className="relative overflow-hidden border-y border-white/[0.05] bg-ink-950/50 py-10">
      <div className="mx-auto mb-6 flex max-w-7xl items-end justify-between px-5 md:px-8">
        <div>
          <p className="eyebrow mb-1.5">Kho dữ liệu</p>
          <h2 className="font-display text-lg font-semibold text-rice/90">
            63 đơn vị hành chính - mỗi nơi một linh hồn
          </h2>
        </div>
        <Link
          to="/admin/provinces"
          className="hidden items-center gap-1 text-xs text-gold-300/80 transition hover:text-gold-200 sm:flex"
        >
          Quản lý tỉnh thành <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <div className="mask-fade-r relative">
        <div className="flex w-max animate-marquee items-center gap-3 hover:[animation-play-state:paused]">
          {doubled.map((p, i) => (
            <div
              key={`${p.id}-${i}`}
              className="flex shrink-0 items-center gap-2.5 rounded-full border border-white/[0.07] bg-ink-900/60 py-1.5 pl-1.5 pr-3.5"
            >
              <ProvinceCrest province={p} className="h-8 w-8" showName={false} />
              <span className="whitespace-nowrap text-xs font-medium text-rice/75">{p.name}</span>
              <span className="whitespace-nowrap text-[10px] text-rice/25">{REGION_SHORT[p.region]}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

// ---------------------------------------------------------------------------
// Admin teaser
// ---------------------------------------------------------------------------

const AdminTeaser = () => (
  <section className="mx-auto max-w-7xl px-5 py-24 md:px-8">
    <motion.div {...fadeUp} className="panel-gold relative overflow-hidden rounded-3xl">
      <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-radial-gold blur-2xl" />
      <div className="grid items-center gap-10 p-7 md:p-10 lg:grid-cols-[1fr_0.9fr]">
        <div>
          <p className="eyebrow mb-3">Điều hành</p>
          <h2 className="font-display text-2xl font-semibold text-rice md:text-3xl">
            Trung tâm điều khiển cho cả hai sân khấu
          </h2>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-rice/45">
            Chọn hai tỉnh thành, cấu hình luật điểm, quản lý mapping quà tặng, theo dõi kết nối livestream, bật tắt hành
            động khoan và sao chép URL overlay - tất cả trong một bảng điều khiển tối màu.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {[
              "Battle control",
              "Province manager",
              "Gift mapping",
              "Drill control",
              "Connections",
              "Overlay manager",
            ].map((tag) => (
              <span key={tag} className="chip text-[10px]">
                {tag}
              </span>
            ))}
          </div>
          <Link to="/admin" className="btn-primary mt-7">
            <ShieldCheck className="h-4 w-4" /> Mở bảng điều khiển
          </Link>
        </div>
        <div className="relative">
          <div className="panel-solid overflow-hidden p-4">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
              <span className="flex items-center gap-2 text-xs font-semibold text-rice/70">
                <ShieldCheck className="h-3.5 w-3.5 text-gold-300" /> Tổng quan
              </span>
              <span className="chip-jade text-[9px] uppercase">Online</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {[
                { label: "Trận đang chạy", value: "Vietnam Battle", tone: "text-lacquer-300" },
                { label: "Tỉnh dẫn đầu", value: "Hà Nội", tone: "text-gold-200" },
                { label: "Độ sâu khoan", value: "482 m", tone: "text-jade-300" },
                { label: "Quà đã nhận", value: "1.284", tone: "text-rice/80" },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border border-white/[0.06] bg-ink-950/60 p-2.5">
                  <p className="text-[9px] uppercase tracking-wider text-rice/30">{item.label}</p>
                  <p className={cx("mt-1 truncate text-xs font-semibold", item.tone)}>{item.value}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-1.5">
              {[78, 52, 91, 34].map((w, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-gold-400/70" />
                  <span className="h-1.5 rounded-full bg-white/[0.06]" style={{ width: `${w}%` }}>
                    <span className="block h-full rounded-full bg-gold-400/40" style={{ width: `${35 + i * 15}%` }} />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  </section>
);

// ---------------------------------------------------------------------------
// UI nhỏ
// ---------------------------------------------------------------------------

const SectionIntro = ({
  eyebrow,
  title,
  description,
  align = "left",
}: {
  eyebrow: string;
  title: React.ReactNode;
  description?: string;
  align?: "left" | "center";
}) => (
  <motion.div {...fadeUp} className={cx("max-w-2xl", align === "center" && "mx-auto text-center")}>
    <p className="eyebrow mb-3">{eyebrow}</p>
    <h2 className="font-display text-3xl font-semibold leading-tight text-rice md:text-[40px]">{title}</h2>
    {description && <p className="mt-4 text-sm leading-relaxed text-rice/45 md:text-base">{description}</p>}
  </motion.div>
);
