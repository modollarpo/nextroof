'use client';
import { cn } from '@/lib/cn';
import { NRLogoFull } from './Logos';

export function DocumentHeader({
  title, subtitle, reference, date, dark = false,
}: {
  title: string;
  subtitle?: string;
  reference?: string;
  date?: string;
  dark?: boolean;
}) {
  return (
    <div className={cn('doc-header', dark && 'border-white/20')}>
      <div>
        <NRLogoFull white={dark} />
        {subtitle && (
          <p className={cn('text-xs mt-1', dark ? 'text-white/50' : 'text-slate-400')}>{subtitle}</p>
        )}
      </div>
      <div className="text-right">
        <p className={cn('text-lg font-bold', dark ? 'text-white' : 'text-slate-900')}>{title}</p>
        {reference && (
          <p className={cn('text-xs font-mono mt-0.5', dark ? 'text-white/60' : 'text-slate-500')}>{reference}</p>
        )}
        {date && (
          <p className={cn('text-xs mt-0.5', dark ? 'text-white/50' : 'text-slate-400')}>{date}</p>
        )}
      </div>
    </div>
  );
}
