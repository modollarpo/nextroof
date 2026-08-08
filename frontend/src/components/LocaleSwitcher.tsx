'use client';
import { useLocale } from '@/i18n/context';
import { Globe } from 'lucide-react';

export function LocaleSwitcher({ compact }: { compact?: boolean }) {
  const { locale, setLocale, locales } = useLocale();

  return (
    <div className="relative group">
      <button className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors text-sm">
        <Globe className="w-4 h-4" />
        {!compact && <span>{locales.find(l => l.value === locale)?.label || locale}</span>}
      </button>
      <div className="absolute right-0 top-full mt-1 bg-white rounded-lg shadow-lg border border-slate-200 py-1 min-w-[140px] opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
        {locales.map(l => (
          <button
            key={l.value}
            onClick={() => setLocale(l.value)}
            className={`w-full text-left px-3 py-1.5 text-sm flex items-center gap-2 hover:bg-slate-50 transition-colors ${locale === l.value ? 'text-blue-600 font-medium' : 'text-slate-600'}`}
          >
            <span className="text-base">{l.flag}</span>
            <span>{l.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
