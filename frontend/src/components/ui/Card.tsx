'use client';
import { cn } from '@/lib/cn';

type CardVariant = 'default' | 'hover' | 'navy' | 'gradient' | 'interactive';

const CARD_VARIANTS: Record<CardVariant, string> = {
  default:     'bg-white border border-slate-200 rounded-2xl shadow-card',
  hover:       'bg-white border border-slate-200 rounded-2xl shadow-card hover:shadow-card-hover hover:border-teal/30 hover:-translate-y-px transition-all duration-200 cursor-pointer',
  navy:        'bg-[rgb(var(--nr-navy))] rounded-2xl text-white',
  gradient:    'bg-gradient-to-br from-[rgb(var(--nr-navy))] via-[rgb(var(--nr-navy-mid))] to-[rgb(var(--nr-teal))/0.8] rounded-2xl text-white',
  interactive: 'bg-white border border-slate-200 rounded-2xl shadow-sm hover:shadow-md hover:border-slate-300 transition-all duration-200 cursor-pointer',
};

interface CardProps {
  variant?: CardVariant;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  className?: string;
  onClick?: () => void;
  children: React.ReactNode;
}

const CARD_PADDING = { none: '', sm: 'p-4', md: 'p-5', lg: 'p-6 sm:p-8' };

export function Card({ variant = 'default', padding = 'md', className = '', onClick, children }: CardProps) {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp className={cn(CARD_VARIANTS[variant], CARD_PADDING[padding], className)} onClick={onClick}>
      {children}
    </Comp>
  );
}
