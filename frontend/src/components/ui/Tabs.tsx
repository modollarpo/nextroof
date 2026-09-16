'use client';
import { useId } from 'react';
import { cn } from '@/lib/cn';

interface TabsProps {
  tabs: { key: string; label: string; count?: number }[];
  active: string;
  onChange: (key: string) => void;
}

/** ARIA tabs pattern: role="tablist"/"tab", aria-selected, roving tabindex, arrow-key navigation. */
export function Tabs({ tabs, active, onChange }: TabsProps) {
  const gid = useId();

  function handleKeyDown(e: React.KeyboardEvent, idx: number) {
    let next: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    else return;
    e.preventDefault();
    const target = tabs[next];
    onChange(target.key);
    document.getElementById(`${gid}-tab-${target.key}`)?.focus();
  }

  return (
    <div role="tablist" className="flex gap-1 border-b border-slate-200 mb-6">
      {tabs.map((tab, i) => {
        const selected = active === tab.key;
        return (
          <button
            key={tab.key}
            id={`${gid}-tab-${tab.key}`}
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.key)}
            onKeyDown={e => handleKeyDown(e, i)}
            className={cn(
              'px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors min-h-[40px]',
              selected
                ? 'border-teal text-teal'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300',
            )}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className={cn('ml-2 badge', selected ? 'bg-teal-100 text-teal-700' : 'badge-slate')}>
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}