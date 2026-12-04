import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export type ModalSize = 'sm' | 'md' | 'lg';

const SIZE_CLASS: Record<ModalSize, string> = {
  // Wider + shorter on laptop so forms (OTP) stay on-screen without tall scrolling.
  sm: 'sm:max-w-md lg:max-w-lg',
  md: 'sm:max-w-xl lg:max-w-2xl',
  lg: 'sm:max-w-2xl lg:max-w-3xl xl:max-w-4xl',
};

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: ModalSize;
  /** Sticky zone above action buttons (OTP, checkboxes, etc.) — always visible */
  sticky?: ReactNode;
  /** Primary / secondary actions — always visible at bottom */
  actions?: ReactNode;
  children?: ReactNode;
  /** Optional id for aria-labelledby */
  titleId?: string;
  zIndexClass?: string;
}

/**
 * Device-aware dialog shell:
 * - Mobile: bottom sheet
 * - Laptop/desktop: centered, wider than tall, capped height, sticky footer
 */
export default function ModalShell({
  open,
  onClose,
  title,
  description,
  size = 'md',
  sticky,
  actions,
  children,
  titleId = 'modal-shell-title',
  zIndexClass = 'z-[80]',
}: ModalShellProps) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-end sm:items-center justify-center p-0 sm:p-4 lg:p-6`}
      role="presentation"
    >
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={[
          'modal-panel relative flex w-full flex-col overflow-hidden bg-white shadow-2xl animate-fade-in',
          'rounded-t-2xl sm:rounded-2xl',
          'max-h-[min(92dvh,100%)] sm:max-h-[min(82dvh,34rem)] lg:max-h-[min(78dvh,32rem)]',
          SIZE_CLASS[size],
        ].join(' ')}
      >
        <div className="mx-auto mt-2 mb-1 h-1 w-10 shrink-0 rounded-full bg-[#0E1F1A]/15 sm:hidden" />

        <header className="shrink-0 border-b border-[#0E1F1A]/08 px-4 pt-2 pb-3 sm:px-5 sm:pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id={titleId} className="text-base sm:text-lg font-semibold text-[#0E1F1A] leading-snug">
                {title}
              </h2>
              {description ? (
                <p className="mt-1 text-xs sm:text-sm text-[#5A6B7D] leading-relaxed">{description}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-[#5A6B7D] hover:bg-[#f7faf6] hover:text-[#0E1F1A]"
            >
              Close
            </button>
          </div>
        </header>

        {children != null ? (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-touch px-4 py-3 sm:px-5">
            {children}
          </div>
        ) : null}

        {(sticky != null || actions != null) ? (
          <footer className="shrink-0 border-t border-[#0E1F1A]/08 bg-white px-4 pt-3 pb-4 sm:px-5 safe-pad-bottom space-y-3">
            {sticky}
            {actions}
          </footer>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
