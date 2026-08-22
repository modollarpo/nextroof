'use client';
import { cn } from '@/lib/cn';

interface TabsProps {
  tabs: { key: string; label: string; count?: number }[];
  active: string;
  onChange: (key: string) => void;
}

export function Tabs({ tabs, active, onChange }: TabsProps) {
  return (
    <div className="flex gap-1 border-b border-slate-200 mb-6">
      {tabs.map(tab => (
        <button
          key={tab.key}
          onClick={() => onChange(tab.key)}
          className={cn(
            'px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors',
            active === tab.key
              ? 'border-teal text-teal'
              : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300',
          )}
        >
          {tab.label}
          {tab.count !== undefined && (
            <span className={cn('ml-2 badge', active === tab.key ? 'bg-teal-100 text-teal-700' : 'badge-slate')}>
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
