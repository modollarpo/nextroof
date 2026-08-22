'use client';
import { cn } from '@/lib/cn';

type SectionHeaderVariant = 'light' | 'dark' | 'document';

export function SectionHeader({
  preheading, title, subtitle, variant = 'light', className = '', children,
}: {
  preheading?: string;
  title: string;
  subtitle?: string;
  variant?: SectionHeaderVariant;
  className?: string;
  children?: React.ReactNode;
}) {
  const isDark = variant === 'dark';

  if (variant === 'document') {
    return (
      <div className={cn('mb-10', className)}>
        <h1 className="text-3xl font-bold text-slate-900 mb-3">{title}</h1>
        {subtitle && <p className="text-slate-500 text-sm">{subtitle}</p>}
        {children}
      </div>
    );
  }

  return (
    <section className={isDark ? 'sec sec-dark -mt-16 sm:-mt-20 pt-24 pb-16' : 'sec'}>
      <div className={cn('w', isDark && 'text-white', variant === 'light' && 'text-center', className)}>
        {preheading && (
          <p className={cn('text-sm font-semibold uppercase tracking-widest mb-3', isDark ? 'text-[rgb(var(--nr-teal-light))]' : 'text-[rgb(var(--nr-teal))]')}>
            {preheading}
          </p>
        )}
        <h1 className={cn('text-4xl font-bold mb-3', !isDark && 'text-slate-900')}>{title}</h1>
        {subtitle && <p className={cn('text-lg', isDark ? 'text-white/60' : 'text-slate-600')}>{subtitle}</p>}
        {children}
      </div>
    </section>
  );
}
