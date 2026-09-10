'use client';
import { cn } from '@/lib/cn';

export type BadgeColor = 'green' | 'blue' | 'amber' | 'red' | 'slate' | 'purple' | 'orange';

const BADGE_COLORS: Record<BadgeColor, string> = {
  green:  'bg-success-light text-success-dark',
  blue:   'bg-teal-100 text-teal-dark',
  amber:  'bg-warning-light text-warning-dark',
  red:    'bg-danger-light text-danger-dark',
  slate:  'bg-surface-subtle text-txt-secondary',
  purple: 'bg-purple-light text-purple-dark',
  orange: 'bg-orange-light text-orange-dark',
};

export function Badge({ children, color = 'slate', className = '' }: {
  children: React.ReactNode; color?: BadgeColor; className?: string;
}) {
  return (
    <span className={cn('badge', BADGE_COLORS[color], className)}>{children}</span>
  );
}
