import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export function Sheet({ open, onClose, title, children, footer }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button className="absolute inset-0 bg-[#0F172A]/30 backdrop-blur-[6px] animate-[enter_240ms_ease-out_both]" aria-label="Close" onClick={onClose} tabIndex={-1} />
      <div data-liquid="panel" className="glass-strong relative flex max-h-[92dvh] w-full max-w-lg animate-sheet-in flex-col rounded-t-[32px] sm:rounded-[28px]">
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-outline-variant sm:hidden" />
        <div className="flex items-center justify-between px-5 pb-2 pt-3">
          <h2 className="text-title-lg">{title}</h2>
          <button data-sheet-close onClick={onClose} aria-label="Close" data-liquid="button" className="glass relative flex size-10 items-center justify-center rounded-full transition-transform duration-300 ease-[var(--ease-spring)] active:scale-110">
            <X className="size-5" strokeWidth={1.75} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pb-4">{children}</div>
        {footer && <div className="border-t border-white/60 px-5 pt-3 pb-[max(env(safe-area-inset-bottom),16px)]">{footer}</div>}
        {!footer && <div className="pb-[max(env(safe-area-inset-bottom),8px)]" />}
      </div>
    </div>,
    document.body,
  );
}
