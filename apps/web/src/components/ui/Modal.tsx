import { useEffect } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, X } from "lucide-react";
import { cx } from "../../lib/cx";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}

const SIZES = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
} as const;

export const Modal = ({ open, onClose, title, description, children, footer, size = "md" }: ModalProps) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.button
            type="button"
            aria-label="Đóng"
            className="absolute inset-0 cursor-default bg-ink-950/80 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.99 }}
            transition={{ duration: 0.2 }}
            className={cx("panel-solid relative z-10 max-h-[90vh] w-full overflow-hidden", SIZES[size])}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
              <div>
                {title && <h2 className="font-display text-lg font-semibold text-rice">{title}</h2>}
                {description && <p className="mt-1 text-xs leading-relaxed text-rice/50">{description}</p>}
              </div>
              <button type="button" onClick={onClose} className="btn-ghost btn-xs -mr-1" aria-label="Đóng hộp thoại">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="scroll-thin max-h-[calc(90vh-8.5rem)] px-5 py-4">{children}</div>
            {footer && <div className="flex justify-end gap-2 border-t border-white/[0.06] bg-ink-950/40 px-5 py-3.5">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
};

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog = ({
  open,
  title,
  message,
  confirmLabel = "Xác nhận",
  cancelLabel = "Huỷ",
  tone = "danger",
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) => (
  <Modal
    open={open}
    onClose={onCancel}
    title={
      <span className="flex items-center gap-2">
        <AlertTriangle className={cx("h-5 w-5", tone === "danger" ? "text-lacquer-400" : "text-gold-400")} />
        {title}
      </span>
    }
    size="sm"
    footer={
      <>
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </button>
        <button
          type="button"
          className={tone === "danger" ? "btn-danger" : "btn-primary"}
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? "Đang xử lý..." : confirmLabel}
        </button>
      </>
    }
  >
    <div className="text-sm leading-relaxed text-rice/70">{message}</div>
  </Modal>
);
