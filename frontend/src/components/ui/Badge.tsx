'use client';
import { cn } from '@/lib/cn';

export type BadgeColor = 'green' | 'blue' | 'amber' | 'red' | 'slate' | 'purple' | 'orange';

const BADGE_COLORS: Record<BadgeColor, string> = {
  green:  'bg-green-100 text-green-800',
  blue:   'bg-teal-100 text-teal-800',
  amber:  'bg-amber-100 text-amber-800',
  red:    'bg-red-100 text-red-800',
  slate:  'bg-slate-100 text-slate-700',
  purple: 'bg-purple-100 text-purple-800',
  orange: 'bg-orange-100 text-orange-800',
};

export function Badge({ children, color = 'slate', className = '' }: {
  children: React.ReactNode; color?: BadgeColor; className?: string;
}) {
  return (
    <span className={cn('badge', BADGE_COLORS[color], className)}>{children}</span>
  );
}
