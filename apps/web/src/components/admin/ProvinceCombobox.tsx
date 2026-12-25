import { useMemo, useState } from "react";
import type { Province } from "@vlg/province-data";
import { Search } from "lucide-react";
import { ProvinceCrest } from "../../game/province/ProvinceArt";
import { cx } from "../../lib/cx";

export const ProvinceCombobox = ({
  label,
  value,
  onChange,
  provinces,
  exclude = [],
}: {
  label: string;
  value: string;
  onChange: (id: string) => void;
  provinces: Province[];
  exclude?: string[];
}) => {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const selected = provinces.find((p) => p.id === value);
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return provinces
      .filter((p) => !exclude.includes(p.id))
      .filter((p) => !term || p.name.toLowerCase().includes(term) || p.region.toLowerCase().includes(term))
      .slice(0, 40);
  }, [provinces, q, exclude]);

  return (
    <div className="relative">
      <span className="label">{label}</span>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="input flex items-center gap-3 text-left"
      >
        {selected ? (
          <>
            <ProvinceCrest province={selected} className="h-8 w-8 shrink-0" showName={false} />
            <span className="min-w-0 flex-1 truncate text-sm text-rice">{selected.name}</span>
            <span className="shrink-0 text-[10px] text-rice/30">{selected.region}</span>
          </>
        ) : (
          <span className="text-rice/30">Chọn tỉnh thành...</span>
        )}
      </button>

      {open && (
        <>
          <button type="button" aria-label="Đóng danh sách" className="fixed inset-0 z-20 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute z-30 mt-2 w-full rounded-xl border border-white/10 bg-ink-900 p-2 shadow-panel">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-rice/25" />
              <input
                autoFocus
                className="input h-9 pl-8 text-xs"
                placeholder="Tìm theo tên hoặc vùng..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <div className="scroll-thin mt-1.5 max-h-64" role="listbox">
              {filtered.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="option"
                  aria-selected={p.id === value}
                  onClick={() => {
                    onChange(p.id);
                    setOpen(false);
                    setQ("");
                  }}
                  className={cx(
                    "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs transition",
                    p.id === value ? "bg-gold-400/10 text-gold-200" : "text-rice/65 hover:bg-white/[0.04]",
                  )}
                >
                  <ProvinceCrest province={p} className="h-7 w-7 shrink-0" showName={false} />
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <span className="shrink-0 text-[9px] text-rice/25">{p.region}</span>
                </button>
              ))}
              {!filtered.length && <p className="px-2 py-4 text-center text-xs text-rice/30">Không tìm thấy tỉnh phù hợp.</p>}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
