import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, MapPin, Sparkles, Scale, Utensils, Users } from "lucide-react";
import type { BattleSnapshot } from "@vlg/shared";
import { getProvince } from "@vlg/province-data";
import { ProvinceCrest, ProvinceScene } from "../province/ProvinceArt";
import { mediaForProvince, useProvinceMedia } from "../province/useProvinceMedia";
import { cx } from "../../lib/cx";

export const Spotlight = ({ snapshot }: { snapshot: BattleSnapshot }) => {
  const spotProvince = snapshot.spotlight ? getProvince(snapshot.spotlight.provinceId) : undefined;
  const a = snapshot.teamA ? getProvince(snapshot.teamA.provinceId) : undefined;
  const b = snapshot.teamB ? getProvince(snapshot.teamB.provinceId) : undefined;
  const isTie =
    snapshot.status !== "idle" &&
    snapshot.leader === "tie" &&
    snapshot.spotlight?.reason !== "start" &&
    (snapshot.teamA?.score ?? 0) + (snapshot.teamB?.score ?? 0) > 0;
  const key = isTie ? `tie-${snapshot.teamA?.score}-${snapshot.teamB?.score}` : (snapshot.spotlight?.nonce ?? "idle");

  return (
    <div className="relative h-[452px] w-full">
      <AnimatePresence mode="wait">
        {snapshot.status === "idle" || !a || !b ? (
          <AttractCard key="attract" />
        ) : isTie ? (
          <TieCard key={key} a={a} b={b} snapshot={snapshot} />
        ) : spotProvince ? (
          <ProvinceSpotlightCard key={key} province={spotProvince} snapshot={snapshot} />
        ) : null}
      </AnimatePresence>
    </div>
  );
};

const frame =
  "absolute inset-0 overflow-hidden rounded-[28px] border border-gold-400/20 bg-ink-900/85 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]";

const AttractCard = () => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -16 }}
    className={cx(frame, "flex flex-col items-center justify-center text-center")}
  >
    <div className="drum-rings absolute inset-0 opacity-60" />
    <div className="pointer-events-none absolute -top-24 h-64 w-64 rounded-full bg-radial-gold blur-2xl" />
    <span className="relative flex h-20 w-20 items-center justify-center rounded-full border border-gold-400/30 bg-ink-950/70">
      <Sparkles className="h-8 w-8 text-gold-300" />
      <span className="absolute inset-0 animate-spin-slow rounded-full border border-dashed border-gold-400/20" />
    </span>
    <h3 className="relative mt-6 font-display text-[42px] font-semibold text-gradient-gold">Vietnam Battle</h3>
    <p className="relative mt-2 max-w-[430px] text-[15px] leading-relaxed text-rice/45">
      Sân khấu đang chờ trận đấu. Hai đơn vị hành chính lịch sử sẽ so tài khi quản trị viên bắt đầu.
    </p>
    <div className="relative mt-7 flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] text-gold-300/60">
      <span className="h-px w-10 bg-gold-400/30" /> 63 đơn vị · 1 sân khấu <span className="h-px w-10 bg-gold-400/30" />
    </div>
  </motion.div>
);

const ProvinceSpotlightCard = ({
  province,
  snapshot,
}: {
  province: NonNullable<ReturnType<typeof getProvince>>;
  snapshot: BattleSnapshot;
}) => {
  const team = snapshot.teamA?.provinceId === province.id ? snapshot.teamA : snapshot.teamB;
  const reason = snapshot.spotlight?.reason ?? "leader";
  const reasonLabel = reason === "start" ? "MỞ MÀN" : reason === "admin" ? "TÂM ĐIỂM" : "DẪN ĐẦU";

  const provinceMedia = useProvinceMedia();
  const gallery = mediaForProvince(province, provinceMedia).slice(0, 6);
  const [index, setIndex] = useState(0);
  const current = gallery.length ? gallery[index % gallery.length] : undefined;

  useEffect(() => {
    setIndex(0);
  }, [province.id]);

  useEffect(() => {
    if (gallery.length < 2) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % gallery.length), 4800);
    return () => window.clearInterval(timer);
  }, [gallery.length, province.id]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 26, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -18, scale: 0.99 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={frame}
    >
      <div className="absolute inset-0">
        <ProvinceScene province={province} />
      </div>
      {current && (
        <div className="absolute inset-0 overflow-hidden">
          <AnimatePresence initial={false}>
            <motion.img
              key={current.url}
              src={current.url}
              alt={current.label}
              initial={{ opacity: 0, scale: 1.06 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.1, ease: "easeOut" }}
              className="absolute inset-0 h-full w-full object-cover"
              loading="eager"
            />
          </AnimatePresence>
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/70 to-ink-950/10" />
      <div
        className="absolute inset-0 opacity-60"
        style={{ background: `radial-gradient(700px 320px at 18% 100%, ${province.primary_color}55, transparent 70%)` }}
      />
      <div className="relative flex h-full flex-col p-7">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <span className="chip-gold border-gold-400/40 bg-ink-950/60 text-[11px] uppercase tracking-[0.22em] backdrop-blur">
              <Sparkles className="h-3 w-3" /> {reasonLabel}
            </span>
            <span className="chip border-white/15 bg-ink-950/50 text-[11px] text-rice/60 backdrop-blur">{province.region}</span>
            {province.type === "city" && (
              <span className="chip border-jade-400/30 bg-ink-950/50 text-[11px] text-jade-300 backdrop-blur">Thành phố TW</span>
            )}
          </div>
          <ProvinceCrest province={province} className="h-[104px] w-[104px] drop-shadow-[0_10px_30px_rgba(0,0,0,0.6)]" />
        </div>

        <div className="mt-auto">
          <h3 className="font-display text-[48px] font-semibold leading-none text-rice drop-shadow">{province.name}</h3>
          <p className="mt-2 text-[15px] font-medium tracking-wide" style={{ color: province.secondary_color }}>
            {province.slogans[0] ?? province.short_description}
          </p>

          {current ? (
            <div className="mt-4">
              <div className="flex items-center gap-2">
                <span className="flex min-w-0 items-center gap-1.5 rounded-full border border-gold-400/35 bg-ink-950/75 px-3 py-1.5 text-[12px] font-medium text-gold-100 backdrop-blur">
                  <Camera className="h-3.5 w-3.5 shrink-0 text-gold-300" />
                  <span className="max-w-[300px] truncate">{current.label}</span>
                </span>
                {gallery.length > 1 && (
                  <div className="flex items-center gap-1.5">
                    {gallery.map((item, i) => (
                      <span
                        key={item.url}
                        className={
                          i === index % gallery.length
                            ? "h-1.5 w-5 rounded-full bg-gold-300 transition-all"
                            : "h-1.5 w-1.5 rounded-full bg-rice/25"
                        }
                      />
                    ))}
                  </div>
                )}
                {team && (
                  <span className="ml-auto flex items-center gap-1.5 text-[11px] text-rice/45">
                    <Users className="h-3 w-3" /> {team.supporters} người ủng hộ
                  </span>
                )}
              </div>
              <p className="mt-1.5 truncate text-[10px] tracking-wide text-rice/35">
                Ảnh: {current.credit}
                {current.license ? ` · ${current.license}` : ""}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <Utensils className="h-3.5 w-3.5 shrink-0 text-gold-300/60" />
                <div className="flex min-w-0 flex-wrap gap-1.5">
                  {province.local_foods.slice(0, 3).map((food) => (
                    <span key={food} className="max-w-[190px] truncate rounded-full border border-white/10 bg-ink-950/60 px-2.5 py-1 text-[11px] text-rice/60 backdrop-blur">
                      {food}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="mt-5 grid grid-cols-3 gap-2">
                {province.landmarks.slice(0, 3).map((landmark) => (
                  <div key={landmark} className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-ink-950/55 px-2.5 py-2 backdrop-blur">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-gold-300" />
                    <span className="truncate text-[12px] text-rice/70">{landmark}</span>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center gap-2">
                <Utensils className="h-3.5 w-3.5 shrink-0 text-gold-300/70" />
                <div className="flex flex-wrap gap-1.5">
                  {province.local_foods.slice(0, 3).map((food) => (
                    <span key={food} className="rounded-full border border-white/10 bg-ink-950/45 px-2.5 py-1 text-[11px] text-rice/60 backdrop-blur">
                      {food}
                    </span>
                  ))}
                </div>
                {team && (
                  <span className="ml-auto flex items-center gap-1.5 text-[11px] text-rice/40">
                    <Users className="h-3 w-3" /> {team.supporters} người ủng hộ
                  </span>
                )}
              </div>
            </>
          )}

          {province.culture[0] && (
            <p className="mt-2 line-clamp-1 text-[12px] leading-relaxed text-rice/35">
              <span className="text-gold-300/60">Văn hoá · </span>
              {province.culture[0]}
            </p>
          )}
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-gold-400/50 to-transparent" />
    </motion.div>
  );
};

const TieCard = ({
  a,
  b,
  snapshot,
}: {
  a: NonNullable<ReturnType<typeof getProvince>>;
  b: NonNullable<ReturnType<typeof getProvince>>;
  snapshot: BattleSnapshot;
}) => {
  const provinceMedia = useProvinceMedia();
  const imageA = mediaForProvince(a, provinceMedia)[0];
  const imageB = mediaForProvince(b, provinceMedia)[0];
  return (
  <motion.div
    initial={{ opacity: 0, scale: 0.97 }}
    animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0, scale: 0.98 }}
    transition={{ duration: 0.4 }}
    className={cx(frame, "bg-gradient-to-b from-ink-950 via-ink-900 to-ink-950")}
  >
    <div className="absolute inset-0 flex">
      {[
        { province: a, image: imageA },
        { province: b, image: imageB },
      ].map(({ province, image }) => (
        <div key={province.id} className="relative w-1/2 overflow-hidden">
          {image ? (
            <img src={image.url} alt="" className="h-full w-full object-cover opacity-35" />
          ) : (
            <div className="h-full w-full opacity-30">
              <ProvinceScene province={province} />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/60 to-ink-950/20" />
        </div>
      ))}
    </div>
    <div className="absolute inset-0 opacity-40 drum-rings" />
    <div className="absolute inset-x-0 top-0 flex justify-center">
      <span className="chip-gold mt-5 border-gold-400/40 bg-ink-950/70 uppercase tracking-[0.24em]">
        <Scale className="h-3.5 w-3.5" /> Cân tài
      </span>
    </div>
    <div className="relative grid h-full grid-cols-[1fr_auto_1fr] items-center gap-3 px-6 pt-10">
      {[a, b].map((province, i) => (
        <div key={province.id} className={cx("flex flex-col items-center text-center", i === 1 && "order-3")}>
          <ProvinceCrest province={province} className="h-[112px] w-[112px]" showName={false} />
          <p className="mt-2 font-display text-[26px] font-semibold text-rice">{province.name}</p>
          <p className="tabular mt-1 text-[44px] font-extrabold" style={{ color: province.secondary_color }}>
            {i === 0 ? snapshot.teamA?.score ?? 0 : snapshot.teamB?.score ?? 0}
          </p>
          <p className="mt-1 max-w-[190px] truncate text-[11px] text-rice/35">{province.slogans[0]}</p>
        </div>
      ))}
      <div className="order-2 flex h-16 w-16 items-center justify-center rounded-full border border-gold-400/30 bg-ink-950/80">
        <span className="font-display text-lg font-bold text-gradient-gold">VS</span>
      </div>
    </div>
    <div className="absolute inset-x-0 bottom-5 text-center text-[11px] uppercase tracking-[0.28em] text-gold-300/50">
      Hai địa phương đang bám đuổi
    </div>
  </motion.div>
  );
};
