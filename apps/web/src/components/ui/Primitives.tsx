import React, { useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/cn';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--vx-violet)] text-white hover:brightness-110 border border-transparent shadow-sm',
  secondary:
    'bg-[var(--vx-surface-2)] text-[var(--vx-text)] border border-[var(--vx-border)] hover:border-[var(--vx-border-strong)] hover:bg-[var(--vx-surface-3)]',
  outline:
    'bg-transparent text-[var(--vx-text)] border border-[var(--vx-border-strong)] hover:bg-[var(--vx-surface-2)]',
  ghost:
    'bg-transparent text-[var(--vx-text-muted)] border border-transparent hover:text-[var(--vx-text)] hover:bg-[var(--vx-surface-2)]',
  danger:
    'bg-red-600/15 text-[var(--vx-red)] border border-red-500/35 hover:bg-red-600/25',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-8 px-2.5 py-1 text-xs gap-1.5 rounded-[var(--vx-radius-sm)]',
  md: 'min-h-9 px-3.5 py-1.5 text-sm gap-2 rounded-[var(--vx-radius-md)]',
  lg: 'min-h-11 px-5 py-2.5 text-sm font-semibold gap-2 rounded-[var(--vx-radius-md)]',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed select-none',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...props}
    />
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'violet' | 'cyan' | 'green' | 'amber' | 'red';
  className?: string;
}) {
  const tones = {
    neutral: 'bg-[var(--vx-surface-2)] text-[var(--vx-text-muted)] border-[var(--vx-border)]',
    violet: 'bg-violet-500/12 text-[var(--vx-violet)] border-violet-500/30',
    cyan: 'bg-cyan-500/12 text-[var(--vx-cyan)] border-cyan-500/30',
    green: 'bg-emerald-500/12 text-[var(--vx-green)] border-emerald-500/30',
    amber: 'bg-amber-500/12 text-[var(--vx-amber)] border-amber-500/30',
    red: 'bg-red-500/12 text-[var(--vx-red)] border-red-500/30',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-full border',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Panel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'vx-panel bg-[var(--vx-surface-1)] border border-[var(--vx-border)] rounded-[var(--vx-radius-lg)]',
        className
      )}
    >
      {children}
    </div>
  );
}

/**
 * Accessible modal using the native <dialog> element with showModal().
 * Follows Modern Web Guidance: no redundant role="dialog" or manual focus trap.
 */
export function ModalDialog({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) {
          dialogRef.current.returnValue = '';
        }
        onClose();
      }}
      onClick={(e) => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        const rect = dialog.getBoundingClientRect();
        const outside =
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom;
        if (outside) onClose();
      }}
    >
      <div className="p-5">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[var(--vx-border)]">
          <h2 id={titleId} className="text-base font-semibold text-[var(--vx-text)] m-0">
            {title}
          </h2>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close dialog">
            Close
          </Button>
        </div>
        <div className="pt-4">{children}</div>
      </div>
    </dialog>
  );
}
