'use client';
import { useState } from 'react';
import { ChevronDown, ChevronUp, TrendingUp, Shield, AlertTriangle, BarChart2, Wrench } from 'lucide-react';
import { ProgressBar } from '@/components/ui/atoms';

export type KikiVariant = 'avm' | 'fraud' | 'arrears' | 'lead' | 'maintenance';

interface KikiInsightCardProps {
  variant: KikiVariant;
  title: string;
  body: string;
  confidence?: number;
  expandedContent?: React.ReactNode;
  className?: string;
}

const VARIANT_CONFIG: Record<KikiVariant, { icon: React.ReactNode; accent: string; bg: string; bar: 'teal' | 'red' | 'amber' | 'navy' | 'green' }> = {
  avm:         { icon: <TrendingUp className="w-4 h-4" />,   accent: 'text-[rgb(var(--nr-teal))]', bg: 'bg-teal-50 border-teal-100',     bar: 'teal' },
  fraud:       { icon: <Shield className="w-4 h-4" />,        accent: 'text-red-600',               bg: 'bg-red-50 border-red-100',       bar: 'red' },
  arrears:     { icon: <AlertTriangle className="w-4 h-4" />, accent: 'text-amber-600',             bg: 'bg-amber-50 border-amber-100',   bar: 'amber' },
  lead:        { icon: <BarChart2 className="w-4 h-4" />,     accent: 'text-blue-600',              bg: 'bg-blue-50 border-blue-100',     bar: 'navy' },
  maintenance: { icon: <Wrench className="w-4 h-4" />,        accent: 'text-purple-600',            bg: 'bg-purple-50 border-purple-100', bar: 'navy' },
};

export function KikiInsightCard({ variant, title, body, confidence, expandedContent, className = '' }: KikiInsightCardProps) {
  const [expanded, setExpanded] = useState(false);
  const cfg = VARIANT_CONFIG[variant];

  return (
    <div className={`rounded-2xl border p-4 ${cfg.bg} ${className}`}>
      <div className="flex items-start gap-3">
        <div className={`flex-shrink-0 mt-0.5 ${cfg.accent}`}>{cfg.icon}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <p className={`text-sm font-semibold ${cfg.accent}`}>{title}</p>
            {expandedContent && (
              <button onClick={() => setExpanded(o => !o)}
                className={`flex items-center gap-1 text-xs font-medium ${cfg.accent} opacity-70 hover:opacity-100 flex-shrink-0`}>
                {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                {expanded ? 'Less' : 'How?'}
              </button>
            )}
          </div>
          <p className="text-xs text-txt-muted mt-1 leading-relaxed">{body}</p>

          {confidence !== undefined && (
            <div className="mt-2.5">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-txt-muted font-medium">Confidence</span>
                <span className={`text-xs font-bold tabular-nums ${cfg.accent}`}>{confidence}%</span>
              </div>
              <ProgressBar value={confidence} color={cfg.bar} />
            </div>
          )}

          {expanded && expandedContent && (
            <div className="mt-3 pt-3 border-t border-current/10 animate-fade-in">
              {expandedContent}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
