import type { ReactNode } from 'react';
import ModalShell, { type ModalSize } from '@/components/shared/ModalShell';
import { Spinner } from '@/components/shared/BusyIndicator';

interface ConfirmationModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  confirmingLabel?: string;
  cancelLabel?: string;
  variant?: 'default' | 'destructive';
  size?: ModalSize;
  onConfirm: () => void;
  onCancel: () => void;
  /** Scrollable body content */
  children?: ReactNode;
  /** Always-visible strip above actions (OTP fields, checkboxes) */
  sticky?: ReactNode;
  busy?: boolean;
}

export default function ConfirmationModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  confirmingLabel = 'Confirming…',
  cancelLabel = 'Cancel',
  variant = 'default',
  size = 'md',
  onConfirm,
  onCancel,
  children,
  sticky,
  busy = false,
}: ConfirmationModalProps) {
  return (
    <ModalShell
      open={open}
      onClose={busy ? () => undefined : onCancel}
      title={title}
      description={description}
      size={size}
      titleId="confirm-modal-title"
      sticky={sticky}
      actions={(
        <div className="space-y-2">
          {busy && (
            <p className="flex items-center gap-2 text-xs font-semibold text-[#5A6B7D] sm:justify-end">
              <Spinner className="h-3.5 w-3.5" />
              Working on it — usually just a moment
            </p>
          )}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="min-h-[44px] sm:min-h-[40px] px-4 text-sm font-medium rounded-xl border border-[#0E1F1A]/15 bg-white hover:bg-[#f7faf6] transition-colors disabled:opacity-50"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy}
              className={`min-h-[44px] sm:min-h-[40px] px-4 text-sm font-semibold rounded-xl transition-all active:scale-[0.985] inline-flex items-center justify-center gap-2 disabled:opacity-70 disabled:pointer-events-none ${
                variant === 'destructive'
                  ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                  : 'btn-primary shadow-md'
              }`}
            >
              {busy && <Spinner className="h-3.5 w-3.5" />}
              {busy ? confirmingLabel : confirmLabel}
            </button>
          </div>
        </div>
      )}
    >
      {children}
    </ModalShell>
  );
}
