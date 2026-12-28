import { ReactNode, useEffect } from 'react';
import { X } from 'lucide-react';

interface ActionModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * High-visibility centered modal (slides up comfortably on mobile) so every
 * action row tap gives immediate, unmistakable on-screen feedback.
 */
export function ActionModal({ open, title, subtitle, onClose, children }: ActionModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[88vh] w-full overflow-y-auto rounded-t-3xl border border-[#0d7279]/20 bg-white shadow-2xl dark:border-teal-500/20 dark:bg-[#0f1f24] sm:max-w-lg sm:rounded-3xl">
        <div className="olax-teal-header flex items-start justify-between gap-3 px-5 py-4 text-white">
          <div className="min-w-0">
            <h3 className="truncate font-display text-base font-bold text-white sm:text-lg">
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-teal-100/90">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
