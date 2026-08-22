'use client';
import { cn } from '@/lib/cn';

type AlertVariant = 'info' | 'success' | 'warning' | 'error';

const ALERT_STYLES: Record<AlertVariant, { bg: string; border: string; text: string; icon: string }> = {
  info:    { bg: 'bg-teal-50', border: 'border-teal-200', text: 'text-teal-800',  icon: '' },
  success: { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-800', icon: '✅' },
  warning: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-800', icon: '⚠️' },
  error:   { bg: 'bg-red-50',   border: 'border-red-200',   text: 'text-red-800',   icon: '❌' },
};

export function Alert({ variant = 'info', title, children }: {
  variant?: AlertVariant; title?: string; children: React.ReactNode;
}) {
  const s = ALERT_STYLES[variant];
  return (
    <div className={cn('rounded-xl border px-4 py-3', s.bg, s.border)}>
      {title && <p className={cn('text-sm font-semibold mb-0.5', s.text)}>{s.icon} {title}</p>}
      <p className={cn('text-sm', s.text)}>{children}</p>
    </div>
  );
}
