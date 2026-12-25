import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { cx } from "../../lib/cx";

interface FieldShell {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  className?: string;
}

export const TextField = ({
  label,
  hint,
  error,
  className,
  ...props
}: FieldShell & InputHTMLAttributes<HTMLInputElement>) => (
  <label className={cx("block", className)}>
    {label && <span className="label">{label}</span>}
    <input className={cx("input", error && "border-lacquer-500/60")} {...props} />
    {error ? <span className="mt-1 block text-[11px] text-lacquer-400">{error}</span> : hint ? (
      <span className="mt-1 block text-[11px] text-rice/35">{hint}</span>
    ) : null}
  </label>
);

export const SelectField = ({
  label,
  hint,
  error,
  className,
  children,
  ...props
}: FieldShell & SelectHTMLAttributes<HTMLSelectElement>) => (
  <label className={cx("block", className)}>
    {label && <span className="label">{label}</span>}
    <select className={cx("select", error && "border-lacquer-500/60")} {...props}>
      {children}
    </select>
    {error ? <span className="mt-1 block text-[11px] text-lacquer-400">{error}</span> : hint ? (
      <span className="mt-1 block text-[11px] text-rice/35">{hint}</span>
    ) : null}
  </label>
);

export const TextareaField = ({
  label,
  hint,
  error,
  className,
  ...props
}: FieldShell & TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <label className={cx("block", className)}>
    {label && <span className="label">{label}</span>}
    <textarea className={cx("textarea", error && "border-lacquer-500/60")} {...props} />
    {hint && <span className="mt-1 block text-[11px] text-rice/35">{hint}</span>}
  </label>
);

export const Toggle = ({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}) => (
  <div className="flex items-center justify-between gap-4">
    <div className="min-w-0">
      <p className="text-sm font-medium text-rice/85">{label}</p>
      {description && <p className="mt-0.5 text-xs leading-relaxed text-rice/40">{description}</p>}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={typeof label === "string" ? label : "Bật/tắt"}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        "relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-200",
        checked ? "border-gold-400/50 bg-gold-400/80" : "border-white/10 bg-ink-600",
        disabled && "cursor-not-allowed opacity-40",
      )}
    >
      <span
        className={cx(
          "absolute top-0.5 h-4.5 w-4.5 rounded-full bg-ink-950 shadow transition-all duration-200",
          checked ? "left-[22px] bg-ink-950" : "left-0.5 bg-rice/60",
        )}
      />
    </button>
  </div>
);

export const RangeField = ({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  suffix,
}: {
  label: ReactNode;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
}) => (
  <div>
    <div className="mb-2 flex items-center justify-between">
      <span className="label mb-0">{label}</span>
      <span className="tabular text-xs font-semibold text-gold-300">
        {value}
        {suffix ? ` ${suffix}` : ""}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  </div>
);

export const ColorField = ({
  label,
  value,
  onChange,
}: {
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
}) => (
  <div>
    <span className="label">{label}</span>
    <div className="flex items-center gap-2">
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-12 cursor-pointer rounded-lg border border-white/10 bg-transparent p-1"
      />
      <input className="input font-mono uppercase" value={value} onChange={(e) => onChange(e.target.value)} maxLength={7} />
    </div>
  </div>
);

export const TagListField = ({
  label,
  values,
  onChange,
  placeholder = "Thêm mục rồi nhấn Enter",
  hint,
  max = 20,
}: {
  label: ReactNode;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  hint?: string;
  max?: number;
}) => {
  const [draft, setDraft] = useState("");
  const add = () => {
    const value = draft.trim();
    if (!value || values.includes(value) || values.length >= max) {
      setDraft("");
      return;
    }
    onChange([...values, value]);
    setDraft("");
  };
  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-ink-950/70 p-2">
        {values.map((value, index) => (
          <span
            key={`${value}-${index}`}
            className="inline-flex items-center gap-1 rounded-lg border border-gold-400/20 bg-gold-400/10 py-1 pl-2 pr-1 text-xs text-gold-200"
          >
            {value}
            <button
              type="button"
              aria-label={`Xoá ${value}`}
              className="rounded p-0.5 text-gold-200/50 hover:bg-white/10 hover:text-gold-100"
              onClick={() => onChange(values.filter((_, i) => i !== index))}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          className="min-w-[140px] flex-1 bg-transparent px-1 py-1 text-xs text-rice outline-none placeholder:text-rice/25"
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            } else if (e.key === "Backspace" && !draft && values.length) {
              onChange(values.slice(0, -1));
            }
          }}
          onBlur={add}
        />
      </div>
      <p className="mt-1 text-[11px] text-rice/35">{hint ?? `${values.length}/${max} mục`}</p>
    </div>
  );
};

export const FormRow = ({ children, cols = 2 }: { children: ReactNode; cols?: 1 | 2 | 3 }) => (
  <div className={cx("grid gap-4", cols === 1 ? "grid-cols-1" : cols === 2 ? "md:grid-cols-2" : "md:grid-cols-3")}>
    {children}
  </div>
);

export const InlineIconButton = ({
  label,
  onClick,
  children,
  tone = "default",
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  tone?: "default" | "danger" | "gold";
}) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    onClick={onClick}
    className={cx(
      "rounded-lg border p-1.5 transition",
      tone === "danger"
        ? "border-lacquer-500/20 text-lacquer-300 hover:bg-lacquer-600/15"
        : tone === "gold"
          ? "border-gold-400/20 text-gold-300 hover:bg-gold-400/10"
          : "border-white/10 text-rice/50 hover:bg-white/5 hover:text-rice",
    )}
  >
    {children}
  </button>
);

export const AddButton = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button type="button" onClick={onClick} className="btn-secondary btn-xs">
    <Plus className="h-3.5 w-3.5" /> {children}
  </button>
);
