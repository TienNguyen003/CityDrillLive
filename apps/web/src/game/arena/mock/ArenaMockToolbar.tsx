import {
  Flame,
  Flag,
  Gift,
  Heart,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
  Trophy,
  UserPlus,
  Zap,
} from "lucide-react";
import type { ArenaPhase } from "@vlg/shared";
import { ARENA_PHASE_LABEL, formatDuration } from "@vlg/shared";
import { cx } from "../../../lib/cx";
import type { ArenaInjectionInput, ArenaMockController } from "./useArenaMock";

const PHASES: Array<{ phase: ArenaPhase; icon: typeof Timer }> = [
  { phase: "kickoff", icon: Flag },
  { phase: "clash", icon: Timer },
  { phase: "golden", icon: Sparkles },
  { phase: "endgame", icon: Flame },
  { phase: "finished", icon: Trophy },
];

const INJECTORS: Array<{ label: string; icon: typeof Heart; input: ArenaInjectionInput }> = [
  { label: "HN 3", icon: MessageCircle, input: { side: "A", tileIndex: 2, power: 20, viewerName: "Bạn (HN)", label: "Bình luận HN 3" } },
  { label: "SG 1", icon: MessageCircle, input: { side: "B", tileIndex: 0, power: 20, viewerName: "Bạn (SG)", label: "Bình luận SG 1" } },
  { label: "Like ×10", icon: Heart, input: { side: "A", tileIndex: null, power: 10, viewerName: "Bạn", label: "Like ×10" } },
  { label: "Theo dõi", icon: UserPlus, input: { side: "B", tileIndex: null, power: 10, viewerName: "Bạn", label: "Theo dõi" } },
  { label: "Quà lớn", icon: Gift, input: { side: "A", tileIndex: null, power: 55, viewerName: "Đại gia Hà Nội", label: "Quà lớn" } },
  { label: "Lật ô 1", icon: Zap, input: { side: "B", tileIndex: 0, power: 220, viewerName: "Phá đảo Sài Gòn", label: "Lật ô Di tích" } },
];

export const ArenaMockToolbar = ({ mock }: { mock: ArenaMockController }) => {
  const phase = mock.snapshot.phase;
  return (
    <div className="panel mt-5 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="chip-gold mr-1">
          <Sparkles className="h-3 w-3" /> MÔ PHỎNG
        </span>
        {PHASES.map(({ phase: id, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => mock.jumpToPhase(id)}
            className={cx(
              "btn btn-xs border",
              phase === id
                ? "border-gold-400/45 bg-gold-400/15 text-gold-200"
                : "border-white/10 bg-white/[0.02] text-rice/50 hover:border-gold-400/25 hover:text-rice/80",
            )}
          >
            <Icon className="h-3 w-3" /> {ARENA_PHASE_LABEL[id]}
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-white/10" />
        <button type="button" onClick={mock.togglePause} className="btn-secondary btn-xs">
          {mock.paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
          {mock.paused ? "Tiếp tục" : "Tạm dừng"}
        </button>
        <button type="button" onClick={mock.reset} className="btn-secondary btn-xs">
          <RotateCcw className="h-3 w-3" /> Đặt lại
        </button>
        <span className="tabular ml-auto text-[11px] text-rice/35">
          {formatDuration(mock.elapsedSec)} / 10:00 · {ARENA_PHASE_LABEL[phase]}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-2">
        <span className="text-[9px] font-bold uppercase tracking-[0.22em] text-rice/30">Bơm sự kiện</span>
        {INJECTORS.map(({ label, icon: Icon, input }) => (
          <button
            key={label}
            type="button"
            onClick={() => mock.inject(input)}
            className="btn btn-xs border border-white/10 bg-white/[0.02] text-rice/60 hover:border-gold-400/30 hover:text-gold-200"
            title={`${input.label} → ô ${input.tileIndex === null ? "yếu nhất" : input.tileIndex + 1}`}
          >
            <Icon className="h-3 w-3" /> {label}
          </button>
        ))}
        <button
          type="button"
          onClick={mock.clearInjections}
          disabled={mock.injections.length === 0}
          className="btn-secondary btn-xs"
        >
          <Trash2 className="h-3 w-3" /> Xoá ({mock.injections.length})
        </button>
        <span className="ml-auto text-[10px] text-rice/25">
          Sự kiện bơm vào áp dụng đúng luật kéo co / chiếm ô / khoá 30 giây.
        </span>
      </div>
    </div>
  );
};
