import type { ButtonHTMLAttributes, ReactNode } from 'react';

/** Compact spinner used in buttons and inline status rows */
export function Spinner({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
      <path
        className="opacity-90"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V2C5.373 2 2 5.373 2 12h2zm2 5.291A7.962 7.962 0 014 12H2c0 3.042 1.135 5.824 3 7.938l1-1.647z"
      />
    </svg>
  );
}

/** Full-viewport boot / route fallback — feels active, not blank */
export function BootLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div
      className="min-h-dvh flex flex-col items-center justify-center gap-3 bg-[#0E1F1A]/[0.02]"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="relative flex h-11 w-11 items-center justify-center">
        <span className="absolute inset-0 rounded-full border-2 border-[#0E1F1A]/12" />
        <span className="absolute inset-0 rounded-full border-2 border-transparent border-t-[#0E1F1A] animate-spin" />
        <span className="h-2 w-2 rounded-full bg-[#D3F36B]" />
      </div>
      <p className="text-xs font-bold tracking-wide text-[#5A6B7D]">{label}</p>
    </div>
  );
}

/** Soft portal section shimmer while a page chunk loads */
export function RouteFallback() {
  return (
    <div className="portal-page animate-fade-in p-4 space-y-3" role="status" aria-label="Loading page">
      <div className="h-7 w-48 rounded-lg bg-[#0E1F1A]/8 animate-pulse" />
      <div className="h-3 w-72 max-w-full rounded bg-[#0E1F1A]/6 animate-pulse" />
      <div className="mt-4 space-y-2 rounded-xl border border-[#0E1F1A]/8 bg-white p-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-10 rounded-lg bg-[#0E1F1A]/[0.05] animate-pulse" style={{ animationDelay: `${i * 60}ms` }} />
        ))}
      </div>
    </div>
  );
}

type BusyButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  busy?: boolean;
  busyLabel?: string;
  children: ReactNode;
};

/** Primary/secondary button that swaps to spinner + label while busy */
export function BusyButton({
  busy,
  busyLabel,
  children,
  disabled,
  className = '',
  ...rest
}: BusyButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`inline-flex items-center justify-center gap-2 disabled:opacity-60 disabled:pointer-events-none ${className}`}
    >
      {busy && <Spinner className="h-3.5 w-3.5 shrink-0" />}
      <span>{busy && busyLabel ? busyLabel : children}</span>
    </button>
  );
}
