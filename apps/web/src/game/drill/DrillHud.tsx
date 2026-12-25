import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  Boxes,
  Coins,
  Flame,
  Gem,
  HeartPulse,
  Mountain,
  Radio,
  ShieldCheck,
  Skull,
  Timer,
  Wind,
  Wrench,
  Zap,
} from "lucide-react";
import { DRILL_MAX_DEPTH, formatNumber, RESOURCE_BY_ID, RARITY_LABEL } from "@vlg/shared";
import type { DrillEffect, DrillSnapshot } from "@vlg/shared";
import { AnimatedNumber } from "../../components/ui/Misc";
import { cx } from "../../lib/cx";

export const STATUS_LABEL: Record<DrillSnapshot["status"], string> = {
  idle: "Chờ bắt đầu",
  running: "Đang khoan",
  paused: "Tạm dừng",
  ascending: "Đang nâng lên",
  "at-base": "Ở căn cứ",
  finished: "Kết thúc",
};

const statusTone = (status: DrillSnapshot["status"]): string =>
  status === "running"
    ? "border-jade-400/40 bg-jade-500/10 text-jade-300"
    : status === "ascending"
      ? "border-gold-400/40 bg-gold-400/10 text-gold-200"
      : status === "paused"
        ? "border-amber-400/40 bg-amber-400/10 text-amber-300"
        : status === "at-base"
          ? "border-white/15 bg-white/[0.04] text-rice/60"
          : "border-white/10 bg-white/[0.03] text-rice/40";

export const DrillTopChips = ({ snapshot }: { snapshot: DrillSnapshot }) => (
  <div className="flex items-center gap-2">
    <span className={cx("flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em]", statusTone(snapshot.status))}>
      <span className={cx("h-1.5 w-1.5 rounded-full", snapshot.status === "running" ? "animate-pulse bg-jade-400" : "bg-current")} />
      {STATUS_LABEL[snapshot.status]}
    </span>
    <span className="rounded-full border border-white/10 bg-ink-950/50 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-rice/45">
      Tầng {snapshot.layerIndex + 1}/12
    </span>
  </div>
);

export const DepthCard = ({ snapshot }: { snapshot: DrillSnapshot }) => {
  const layerProgress = Math.min(100, ((snapshot.machine.depth % 85) / 85) * 100);
  return (
    <div className="panel relative overflow-hidden p-5">
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-radial-jade blur-2xl" />
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-jade-300/60">Độ sâu hiện tại</p>
          <div className="mt-1 flex items-baseline gap-2">
            <AnimatedNumber value={snapshot.machine.depth} className="text-[52px] font-extrabold leading-none text-rice" />
            <span className="text-lg font-semibold text-rice/35">m</span>
          </div>
        </div>
        <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-jade-400/25 bg-jade-500/10">
          <Mountain className="h-5 w-5 text-jade-300" />
        </span>
      </div>
      <div className="mt-3 flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-rice/35">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: snapshot.palette[1] }} />
          {snapshot.layerName}
        </span>
        <span className="tabular">sâu nhất {Math.round(snapshot.machine.maxDepthReached)} m</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        <div className="h-full rounded-full bg-gradient-to-r from-jade-600 to-jade-300 transition-[width] duration-700" style={{ width: `${layerProgress}%` }} />
      </div>
      <div className="mt-2 flex justify-between text-[9px] text-rice/25">
        <span>0 m</span>
        <span>{DRILL_MAX_DEPTH} m · Lõi Trái Đất</span>
      </div>
    </div>
  );
};

const Gauge = ({
  icon: Icon,
  label,
  value,
  max,
  color,
  suffix = "",
}: {
  icon: typeof Activity;
  label: string;
  value: number;
  max: number;
  color: string;
  suffix?: string;
}) => {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  const low = pct < 22;
  return (
    <div>
      <div className="flex items-center justify-between text-[10px]">
        <span className="flex items-center gap-1.5 text-rice/45">
          <Icon className={cx("h-3 w-3", low && "animate-pulse")} style={{ color: low ? "#fb7185" : color }} />
          {label}
        </span>
        <span className="tabular text-rice/55">
          {Math.round(value)}
          <span className="text-rice/25"> / {Math.round(max)}{suffix}</span>
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{ width: `${pct}%`, background: low ? "#fb7185" : color, boxShadow: `0 0 10px ${low ? "#fb718566" : `${color}66`}` }}
        />
      </div>
    </div>
  );
};

export const GaugesCard = ({ snapshot }: { snapshot: DrillSnapshot }) => (
  <div className="panel p-5">
    <div className="mb-3 flex items-center justify-between">
      <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-rice/40">Hệ thống máy khoan</p>
      <Radio className="h-3.5 w-3.5 text-jade-300/60" />
    </div>
    <div className="space-y-3">
      <Gauge icon={BatteryCharging} label="Nhiên liệu" value={snapshot.machine.fuel} max={snapshot.machine.maxFuel} color="#f5c451" />
      <Gauge icon={Wrench} label="Độ bền" value={snapshot.machine.durability} max={snapshot.machine.maxDurability} color="#38bdf8" />
      <Gauge icon={HeartPulse} label="Máu phi hành đoàn" value={snapshot.machine.health} max={snapshot.machine.maxHealth} color="#f43f5e" />
      <Gauge icon={Boxes} label="Khoang chứa" value={snapshot.machine.storage} max={snapshot.machine.maxStorage} color="#2dd4bf" suffix=" đv" />
    </div>
    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/[0.06] pt-3 text-[10px]">
      <div className="rounded-lg bg-white/[0.03] px-2.5 py-2">
        <p className="text-rice/30">Sức khoan</p>
        <p className="tabular mt-0.5 font-bold text-rice/70">{snapshot.machine.drillPower} m/s</p>
      </div>
      <div className="rounded-lg bg-white/[0.03] px-2.5 py-2">
        <p className="text-rice/30">Hiệu ứng</p>
        <p className="tabular mt-0.5 font-bold text-rice/70">{snapshot.effects.length} đang chạy</p>
      </div>
    </div>
    {snapshot.boss && (
      <div className="mt-3 rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/10 p-3">
        <div className="flex items-center justify-between text-[10px]">
          <span className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-fuchsia-300">
            <Skull className="h-3.5 w-3.5" /> {snapshot.boss.name}
          </span>
          <span className="tabular text-fuchsia-200/70">
            {Math.ceil(snapshot.boss.hp)} / {snapshot.boss.maxHp}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/40">
          <div className="h-full rounded-full bg-gradient-to-r from-rose-500 to-fuchsia-400" style={{ width: `${(snapshot.boss.hp / Math.max(1, snapshot.boss.maxHp)) * 100}%` }} />
        </div>
      </div>
    )}
  </div>
);

export const EFFECT_ICON: Record<string, typeof Flame> = {
  lava: Flame,
  gas: Wind,
  rockfall: AlertTriangle,
  creature: Skull,
  boss: Skull,
  flare: Zap,
  boost: Zap,
  drone: ShieldCheck,
};

export const EffectsRow = ({ effects }: { effects: DrillEffect[] }) => {
  if (!effects.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {effects.map((effect) => {
        const Icon = EFFECT_ICON[effect.kind] ?? Activity;
        const bad = ["lava", "gas", "rockfall", "creature", "boss"].includes(effect.kind);
        return (
          <span
            key={effect.id}
            className={cx(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold",
              bad ? "border-lacquer-500/30 bg-lacquer-600/10 text-lacquer-300" : "border-jade-400/30 bg-jade-500/10 text-jade-300",
            )}
          >
            <Icon className="h-3 w-3" /> {effect.label} · {effect.remainingSec}s
          </span>
        );
      })}
    </div>
  );
};

const ResourceChip = ({ id, count }: { id: string; count: number }) => {
  const def = RESOURCE_BY_ID[id];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[10px] text-rice/60">
      <Gem className="h-3 w-3" style={{ color: def?.color ?? "#94a3b8" }} />
      <span className="max-w-[86px] truncate">{def?.name ?? id}</span>
      <span className="tabular font-bold text-rice/80">×{count}</span>
    </span>
  );
};

export const ResourceCard = ({ snapshot }: { snapshot: DrillSnapshot }) => {
  const bank = Object.entries(snapshot.resources).sort((a, b) => (RESOURCE_BY_ID[b[0]]?.value ?? 0) - (RESOURCE_BY_ID[a[0]]?.value ?? 0));
  const cargo = Object.entries(snapshot.cargo);
  return (
    <div className="panel p-5">
      <div className="flex items-center justify-between">
        <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-rice/40">Kho quặng &amp; vàng</p>
        <span className="flex items-center gap-1 text-[10px] text-rice/25">
          <Timer className="h-3 w-3" /> đồng bộ realtime
        </span>
      </div>
      <div className="mt-3 flex items-center gap-3 rounded-xl border border-gold-400/20 bg-gold-400/[0.06] px-4 py-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold-400/15">
          <Coins className="h-4.5 w-4.5 text-gold-300" />
        </span>
        <div>
          <p className="text-[9px] uppercase tracking-[0.2em] text-gold-200/50">Ví vàng</p>
          <AnimatedNumber value={snapshot.money} className="text-xl font-extrabold text-gold-200" />
        </div>
      </div>
      <div className="mt-3">
        <p className="mb-1.5 text-[9px] font-bold uppercase tracking-[0.2em] text-rice/30">Kho căn cứ</p>
        {bank.length ? (
          <div className="flex max-h-[64px] flex-wrap gap-1.5 overflow-hidden">
            {bank.slice(0, 8).map(([id, count]) => (
              <ResourceChip key={id} id={id} count={count} />
            ))}
          </div>
        ) : (
          <p className="text-[10px] text-rice/25">Chưa có quặng trong kho.</p>
        )}
      </div>
      <div className="mt-3">
        <p className="mb-1.5 flex items-center justify-between text-[9px] font-bold uppercase tracking-[0.2em] text-rice/30">
          <span>Khoang chứa máy khoan</span>
          <span className="tabular text-jade-300/70">{snapshot.machine.storage}/{snapshot.machine.maxStorage}</span>
        </p>
        {cargo.length ? (
          <div className="flex flex-wrap gap-1.5">
            {cargo.slice(0, 6).map(([id, count]) => (
              <ResourceChip key={id} id={id} count={count} />
            ))}
          </div>
        ) : (
          <p className="text-[10px] text-rice/25">Khoang chứa trống.</p>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-1">
        {snapshot.discovered.slice(0, 9).map((id) => {
          const def = RESOURCE_BY_ID[id];
          if (!def) return null;
          return (
            <span key={id} title={`${def.name} · ${RARITY_LABEL[def.rarity]}`} className="flex h-6 w-6 items-center justify-center rounded-md border border-white/10 bg-ink-950/60">
              <span className="h-2.5 w-2.5 rotate-45" style={{ background: def.color, boxShadow: `0 0 8px ${def.glow}` }} />
            </span>
          );
        })}
      </div>
    </div>
  );
};

export const LogCard = ({ snapshot, max = 5 }: { snapshot: DrillSnapshot; max?: number }) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="panel flex min-h-0 flex-1 flex-col p-5">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-rice/40">Nhật ký khoan</p>
        <span className="text-[9px] text-rice/20">live</span>
      </div>
      <div className="scroll-thin flex min-h-0 flex-1 flex-col gap-1.5">
        {snapshot.log.length ? (
          snapshot.log.slice(0, max).map((entry) => (
            <div key={entry.id} className="flex items-start gap-2 rounded-lg border border-white/[0.05] bg-white/[0.02] px-2.5 py-1.5">
              <span
                className={cx(
                  "mt-1 h-1.5 w-1.5 shrink-0 rounded-full",
                  entry.kind === "good" ? "bg-jade-400" : entry.kind === "bad" ? "bg-lacquer-500" : entry.kind === "epic" ? "bg-fuchsia-400" : "bg-gold-400",
                )}
              />
              <p className="line-clamp-2 text-[10px] leading-relaxed text-rice/50">{entry.text}</p>
            </div>
          ))
        ) : (
          <p className="text-[10px] text-rice/25">Chưa có ghi chép.</p>
        )}
      </div>
      <div className="mt-2 flex items-center justify-between text-[9px] text-rice/20">
        <span>Máy khoan VLD-01</span>
        <span className="tabular">{new Date(now).toLocaleTimeString("vi-VN")}</span>
      </div>
    </div>
  );
};
