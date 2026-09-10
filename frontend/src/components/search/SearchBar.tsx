'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { Search, X, MapPin, Loader2 } from 'lucide-react';
import { api } from '@/lib/api/index';

interface Suggestion {
  id: string;
  label: string;
  subLabel?: string;
  type: 'postcode' | 'city' | 'neighbourhood' | 'address';
}

interface PropertySearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSuggestionSelect?: (suggestion: Suggestion) => void;
  placeholder?: string;
  className?: string;
  size?: 'md' | 'lg';
}

const TYPE_LABELS: Record<Suggestion['type'], string> = {
  postcode:     'Postcode',
  city:         'City',
  neighbourhood: 'Area',
  address:      'Address',
};

export function PropertySearchBar({
  value, onChange, onSuggestionSelect,
  placeholder = 'Enter city, postcode or area…',
  className = '',
  size = 'md',
}: PropertySearchBarProps) {
  const [suggestions, setSuggestions]   = useState<Suggestion[]>([]);
  const [loading, setLoading]           = useState(false);
  const [open, setOpen]                 = useState(false);
  const [activeIdx, setActiveIdx]       = useState(-1);
  const inputRef  = useRef<HTMLInputElement>(null);
  const listRef   = useRef<HTMLUListElement>(null);
  const timerRef  = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchSuggestions = useCallback(async (q: string) => {
    if (q.length < 2) { setSuggestions([]); return; }
    setLoading(true);
    try {
      const r = await api.get(`/search/autocomplete?q=${encodeURIComponent(q)}`);
      setSuggestions((r as any).data?.results ?? []);
      setOpen(true);
    } catch {
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const q = e.target.value;
    onChange(q);
    setActiveIdx(-1);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => fetchSuggestions(q), 300);
  }

  function handleSelect(s: Suggestion) {
    onChange(s.label);
    setSuggestions([]);
    setOpen(false);
    setActiveIdx(-1);
    onSuggestionSelect?.(s);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!open || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx(i => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx(i => Math.max(i - 1, -1));
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault();
      handleSelect(suggestions[activeIdx]);
    } else if (e.key === 'Enter') {
      const v = value.trim();
      if (v) {
        e.preventDefault();
        setOpen(false);
        setActiveIdx(-1);
        onSuggestionSelect?.({
          id: `addr-${v}`,
          label: v,
          type: 'address',
        });
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActiveIdx(-1);
    }
  }

  useEffect(() => {
    if (activeIdx >= 0 && listRef.current) {
      const item = listRef.current.children[activeIdx] as HTMLElement;
      item?.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIdx]);

  const sizeClasses = size === 'lg'
    ? 'h-14 text-base pl-12 pr-10'
    : 'h-12 text-sm pl-10 pr-9';

  const iconSize = size === 'lg' ? 'w-5 h-5' : 'w-4 h-4';
  const iconLeft = size === 'lg' ? 'left-4' : 'left-3';

  return (
    <div className={`relative ${className}`}>
      <div className="relative">
        <div className={`absolute ${iconLeft} top-1/2 -translate-y-1/2 pointer-events-none`}>
          {loading
            ? <Loader2 className={`${iconSize} text-teal-500 animate-spin`} />
            : <Search className={`${iconSize} text-txt-faint`} />
          }
        </div>

        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onFocus={() => { if (suggestions.length > 0) setOpen(true); }}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder={placeholder}
          autoComplete="off"
          aria-label="Property location search"
          aria-autocomplete="list"
          aria-controls="search-suggestions"
          aria-activedescendant={activeIdx >= 0 ? `suggestion-${activeIdx}` : undefined}
          className={`input ${sizeClasses} font-medium`}
        />

        {value && (
          <button
            onClick={() => { onChange(''); setSuggestions([]); setOpen(false); inputRef.current?.focus(); }}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-txt-faint hover:text-txt-secondary hover:bg-surface-muted transition-colors min-h-[28px] min-w-[28px] flex items-center justify-center"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Suggestions dropdown */}
      {open && suggestions.length > 0 && (
        <ul
          id="search-suggestions"
          ref={listRef}
          role="listbox"
          aria-label="Location suggestions"
          className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-2xl border border-border shadow-modal overflow-hidden z-50 max-h-72 overflow-y-auto scrollbar-thin animate-slide-down"
        >
          {suggestions.map((s, i) => (
            <li
              key={s.id}
              id={`suggestion-${i}`}
              role="option"
              aria-selected={i === activeIdx}
              onMouseDown={() => handleSelect(s)}
              onMouseEnter={() => setActiveIdx(i)}
              className={[
                'flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors',
                i === activeIdx ? 'bg-surface-muted' : 'hover:bg-surface-muted',
                i > 0 ? 'border-t border-surface-muted' : '',
              ].join(' ')}
            >
              <div className="w-8 h-8 rounded-xl bg-brand-50 flex items-center justify-center flex-shrink-0">
                <MapPin className="w-4 h-4 text-teal-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-txt truncate">{s.label}</p>
                {s.subLabel && <p className="text-xs text-txt-muted truncate">{s.subLabel}</p>}
              </div>
              <span className="text-[10px] font-semibold text-txt-faint uppercase tracking-wide flex-shrink-0">
                {TYPE_LABELS[s.type]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
