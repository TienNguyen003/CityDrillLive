import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Dices, Lock, Play, Search, Sparkles } from "lucide-react";
import { normalizeKeyword } from "@vlg/shared";
import type {
  TerritoryCatalog,
  TerritoryEdition,
  TerritorySnapshot,
  TerritorySpawnMode,
  TerritoryTeamDef,
} from "@vlg/shared";
import type { AdminUser } from "../../lib/adminAuth";
import { useToast } from "../../components/ui/Toast";
import { api, errorMessage } from "../../lib/api";

export const randomTeamIds = (teams: TerritoryTeamDef[], count: number): string[] => {
  const pool = [...teams];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, Math.max(2, Math.min(12, count))).map((t) => t.id);
};

export const TerritorySetup = ({
  catalog,
  user,
  onStarted,
}: {
  catalog: TerritoryCatalog;
  user: AdminUser | null;
  onStarted: (snapshot: TerritorySnapshot) => void;
}) => {
  const toast = useToast();
  const [edition, setEdition] = useState<TerritoryEdition>("provinces");
  const [spawnMode, setSpawnMode] = useState<TerritorySpawnMode>("tactical");
  const [arenaShape, setArenaShape] = useState<"rectangle" | "vietnam">("rectangle");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const editions = catalog.editions;
  const activeEdition = editions.find((e) => e.id === edition) ?? editions[0];
  const teams = useMemo(() => activeEdition?.teams ?? [], [activeEdition]);

  useEffect(() => {
    setSelected(randomTeamIds(teams, 8));
    setSearch("");
  }, [teams]);

  const filtered = useMemo(() => {
    const q = normalizeKeyword(search);
    const list = q
      ? teams.filter(
          (t) =>
            normalizeKeyword(t.name).includes(q) ||
            normalizeKeyword(t.code).includes(q) ||
            t.aliases.some((a) => normalizeKeyword(a).includes(q)),
        )
      : teams;
    return list.slice(0, 120);
  }, [teams, search]);

  const toggle = (id: string) => {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 12) {
        toast.info("Tối đa 12 đội", "Bỏ chọn một đội trước khi thêm đội mới.");
        return prev;
      }
      return [...prev, id];
    });
  };

  const start = async () => {
    if (selected.length < 2) {
      toast.error("Cần ít nhất 2 đội");
      return;
    }
    setBusy(true);
    try {
      const snapshot = await api.post<TerritorySnapshot>("/territory/start", {
        edition,
        teamIds: selected,
        spawnMode,
        arenaShape,
      });
      onStarted(snapshot);
      toast.success("Trận Territory War đã bắt đầu", `${selected.length} đội · ${spawnMode === "tactical" ? "Tactical" : "Chaos"}`);
    } catch (error) {
      toast.error("Không bắt đầu được trận", errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel-gold overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] px-6 py-5">
        <div>
          <p className="eyebrow mb-1">Cấu hình trận</p>
          <h1 className="font-display text-2xl font-semibold text-rice">TERRITORY WAR VIỆT NAM</h1>
          <p className="mt-1 text-xs text-rice/40">
            Chọn bản chơi, chọn 2-12 đội, rồi bắt đầu. Viewer chọn phe bằng comment mã đội.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(["tactical", "chaos"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setSpawnMode(mode)}
              className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                spawnMode === mode
                  ? "border-gold-400/40 bg-gold-400/10 text-gold-200"
                  : "border-white/10 bg-white/[0.03] text-rice/50 hover:text-rice"
              }`}
            >
              {mode === "tactical" ? "Tactical · điểm xuất phát" : "Chaos · xuất hiện ngẫu nhiên"}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 p-6 xl:grid-cols-[260px_1fr]">
        <div>
          <p className="label">Bản chơi</p>
          <div className="flex flex-col gap-2">
            {editions.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => setEdition(e.id)}
                className={`rounded-xl border px-4 py-3 text-left transition ${
                  edition === e.id
                    ? "border-gold-400/40 bg-gold-400/[0.08]"
                    : "border-white/[0.07] bg-white/[0.02] hover:border-white/15"
                }`}
              >
                <p className={`text-sm font-semibold ${edition === e.id ? "text-gold-200" : "text-rice/80"}`}>{e.label}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-rice/35">{e.description}</p>
                <p className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-rice/30">{e.teams.length} đội</p>
              </button>
            ))}
          </div>

          <p className="label mt-5">Hình dạng sân</p>
          <div className="grid grid-cols-2 gap-2">
            {(["rectangle", "vietnam"] as const).map((shape) => (
              <button
                key={shape}
                type="button"
                onClick={() => setArenaShape(shape)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  arenaShape === shape
                    ? "border-jade-400/40 bg-jade-500/10 text-jade-200"
                    : "border-white/[0.07] bg-white/[0.02] text-rice/50 hover:border-white/15"
                }`}
              >
                {shape === "rectangle" ? "Chữ nhật" : "Hình chữ S"}
              </button>
            ))}
          </div>

          <div className="mt-5 rounded-xl border border-white/[0.07] bg-ink-950/50 p-3.5 text-[11px] leading-relaxed text-rice/40">
            <p className="mb-1 flex items-center gap-1.5 font-semibold text-rice/60">
              <Sparkles className="h-3.5 w-3.5 text-gold-300" /> Mẹo chạy thử
            </p>
            Bật bot đông người ở bảng điều khiển sau khi bắt đầu để kiểm tra tải 300+ bóng.
          </div>
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="label mb-0">Chọn đội ({selected.length}/12)</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-rice/30" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm tỉnh, mã, alias..."
                  className="input h-9 w-[230px] pl-9 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => setSelected(randomTeamIds(teams, 8))}
                className="btn-secondary btn-xs"
              >
                <Dices className="h-3.5 w-3.5" /> Ngẫu nhiên 8
              </button>
            </div>
          </div>

          <div className="scroll-thin mt-3 grid max-h-[360px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
            {filtered.map((team) => {
              const active = selected.includes(team.id);
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => toggle(team.id)}
                  className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                    active
                      ? "border-gold-400/45 bg-gold-400/[0.09]"
                      : "border-white/[0.06] bg-white/[0.02] hover:border-white/15"
                  }`}
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[8.5px] font-extrabold text-white"
                    style={{ borderColor: team.color, background: team.color }}
                  >
                    {team.code.slice(0, 3)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-semibold text-rice/80">{team.name}</span>
                    <span className="block truncate text-[9px] text-rice/30">{team.region ?? team.code}</span>
                  </span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-gold-300" />}
                </button>
              );
            })}
            {filtered.length === 0 && (
              <p className="col-span-full rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-xs text-rice/30">
                Không tìm thấy đội phù hợp.
              </p>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
            {user ? (
              <p className="text-[11px] text-rice/35">
                Đã đăng nhập quản trị: <b className="text-rice/65">{user.displayName ?? user.username}</b>
              </p>
            ) : (
              <p className="flex items-center gap-2 text-[11px] text-gold-200/70">
                <Lock className="h-3.5 w-3.5" />
                Cần{" "}
                <Link to="/admin/login" state={{ from: "/territory" }} className="underline hover:text-gold-200">
                  đăng nhập quản trị
                </Link>{" "}
                để bắt đầu trận.
              </p>
            )}
            <button type="button" onClick={start} disabled={busy || selected.length < 2 || !user} className="btn-primary">
              <Play className="h-4 w-4" /> {busy ? "Đang bắt đầu..." : "Bắt đầu trận"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
