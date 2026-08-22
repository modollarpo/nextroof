'use client';
import { cn } from '@/lib/cn';

type PageHeaderVariant = 'default' | 'card' | 'gradient';

const PAGE_HEADER_VARIANTS: Record<PageHeaderVariant, string> = {
  default:  '',
  card:     'bg-white border border-slate-200 rounded-2xl p-4 sm:p-5',
  gradient: 'bg-gradient-to-r from-blue-600 to-indigo-700 p-5 sm:p-6 rounded-2xl text-white',
};

export function PageHeader({
  title, subtitle, actions, children, variant = 'default', className = '',
}: {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  variant?: PageHeaderVariant;
  className?: string;
}) {
  const isDark = variant === 'gradient';
  return (
    <div className={cn('page-header', PAGE_HEADER_VARIANTS[variant], className)}>
      {(title || subtitle) && (
        <div>
          {title && <h1 className={cn('page-title', isDark && 'text-white')}>{title}</h1>}
          {subtitle && <p className={cn('text-sm mt-0.5', isDark ? 'text-white/70' : 'text-slate-500')}>{subtitle}</p>}
        </div>
      )}
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
      {children}
    </div>
  );
}
