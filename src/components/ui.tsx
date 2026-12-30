import React from 'react';
import { WarningCircle, X } from '@phosphor-icons/react';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'error';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg border transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55';
  const sizes: Record<ButtonSize, string> = {
    sm: 'px-3 py-2 button-sm min-h-[36px]',
    md: 'px-3 py-2 button-md min-h-[40px]',
    lg: 'px-6 py-3 button-lg min-h-[48px]',
  };
  const variants: Record<ButtonVariant, string> = {
    primary:
      'bg-[var(--action-primary)] text-[var(--text-inverted)] border-[var(--action-primary)] hover:bg-[var(--action-primary-hover)] hover:border-[var(--action-primary-hover)]',
    secondary:
      'bg-[var(--action-secondary)] text-[var(--text-primary)] border-[var(--border-primary)] hover:bg-[var(--action-secondary-hover)]',
    tertiary:
      'bg-transparent text-[var(--text-primary)] border-transparent hover:bg-[var(--surface-secondary)]',
    error:
      'bg-[var(--action-error)] text-[var(--text-inverted)] border-[var(--action-error)] hover:bg-[var(--action-error-hover)]',
  };
  return (
    <button
      type={type}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-primary)] p-6 ${className}`}
    >
      {children}
    </div>
  );
}

export function StatusLabel({
  status,
  tone = 'neutral',
}: {
  status: string;
  tone?: 'success' | 'warning' | 'error' | 'info' | 'neutral';
}) {
  const colors: Record<string, string> = {
    success: 'text-[var(--text-success)]',
    warning: 'text-[var(--text-warning)]',
    error: 'text-[var(--text-error)]',
    info: 'text-[var(--text-brand)]',
    neutral: 'text-[var(--text-secondary)]',
  };
  return (
    <span className={`caption-3 whitespace-nowrap ${colors[tone]}`}>
      {status}
    </span>
  );
}

export function statusTone(
  value: string
): 'success' | 'warning' | 'error' | 'info' | 'neutral' {
  const v = value.toLowerCase();
  if (
    ['active', 'approved', 'completed', 'paid', 'present', 'hired', 'acknowledged', 'on track'].includes(v)
  ) {
    return 'success';
  }
  if (
    ['pending', 'onboarding', 'in progress', 'late', 'draft', 'screening', 'paused', 'submitted', 'reviewed', 'interview', 'offer', 'remote'].includes(v)
  ) {
    return 'warning';
  }
  if (
    ['rejected', 'absent', 'declined', 'offboarded', 'cancelled', 'closed', 'at risk'].includes(v)
  ) {
    return 'error';
  }
  if (['on leave', 'enrolled', 'open'].includes(v)) {
    return 'info';
  }
  return 'neutral';
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="body-5 text-[var(--text-primary)]">
        {label}
      </label>
      {children}
      {hint && !error && (
        <span className="caption-5 text-[var(--text-tertiary)]">{hint}</span>
      )}
      {error && (
        <span className="caption-4 text-[var(--text-error)] flex items-center gap-1">
          <WarningCircle size={14} weight="regular" aria-hidden="true" />
          {error}
        </span>
      )}
    </div>
  );
}

export const inputClass =
  'w-full rounded-lg border border-[var(--border-primary)] bg-[var(--surface-primary)] px-3 py-2 body-6 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] transition-colors duration-200 hover:border-[var(--border-strong)] focus:border-[var(--border-focus)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]/30 disabled:bg-[var(--surface-secondary)] disabled:opacity-60 min-h-[40px]';

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-primary-subtle)] px-6 py-12 text-center">
      <h3 className="title-2 text-[var(--text-primary)]">{title}</h3>
      <p className="body-6 mt-2 max-w-[440px] text-[var(--text-secondary)]">
        {description}
      </p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorBanner({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-4 rounded-xl border border-[var(--border-error)] bg-[var(--surface-error-subtle)] px-4 py-3 text-[var(--text-error)]"
    >
      <div className="flex items-start gap-2">
        <WarningCircle size={18} weight="regular" className="mt-0.5 shrink-0" />
        <p className="body-5">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss error"
          className="rounded-md p-1 hover:bg-[var(--core-red-100)]"
        >
          <X size={16} weight="regular" />
        </button>
      )}
    </div>
  );
}

export function SuccessBanner({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss?: () => void;
}) {
  return (
    <div
      role="status"
      className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border-success)] bg-[var(--surface-success-subtle)] px-4 py-3 text-[var(--text-success)]"
    >
      <p className="body-5">{message}</p>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="rounded-md p-1 hover:bg-[var(--core-green-100)]"
        >
          <X size={16} weight="regular" />
        </button>
      )}
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-primary)] p-6">
      <div className="flex flex-col gap-4">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div key={rIdx} className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {Array.from({ length: cols }).map((__, cIdx) => (
              <div key={cIdx} className="skeleton-bar h-5 w-full" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  maxWidth = 'max-w-[560px]',
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#292d2a]/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-heading"
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-primary)] p-6`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-secondary)] pb-4">
          <div>
            <h2 id="modal-heading" className="heading-6 text-[var(--text-primary)]">
              {title}
            </h2>
            {description && (
              <p className="body-6 mt-1 text-[var(--text-secondary)]">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-transparent text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
          >
            <X size={20} weight="regular" />
          </button>
        </div>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-[680px]">
        <h1 className="heading-4 text-[var(--text-primary)]">{title}</h1>
        <p className="body-6 mt-1 text-[var(--text-secondary)]">{description}</p>
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          {actions}
        </div>
      )}
    </div>
  );
}

export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="8" fill="#315C49" />
      <circle cx="16" cy="12" r="4.5" fill="#F3F0E7" />
      <path
        d="M8.5 23.5c1.2-3.7 4.2-5.5 7.5-5.5s6.3 1.8 7.5 5.5"
        fill="none"
        stroke="#B7C68B"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
// Blueprint PR #080: verified module slice
// Blueprint PR #081: verified module slice
// Blueprint PR #082: verified module slice
// Blueprint PR #083: verified module slice
// Blueprint PR #084: verified module slice
