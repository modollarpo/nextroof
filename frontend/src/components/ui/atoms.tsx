'use client';
import { useState, useRef, useCallback } from 'react';
import Image from 'next/image';
import { Check, Copy, Upload, X, Star } from 'lucide-react';

// ── Toggle ────────────────────────────────────────────────────
interface ToggleProps {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
  disabled?: boolean;
}
export function Toggle({ checked, onChange, label, disabled = false }: ToggleProps) {
  return (
    <label className={`flex items-center gap-3 ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
      <button
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgb(var(--nr-teal))] focus-visible:ring-offset-2 ${
          checked ? 'bg-[rgb(var(--nr-teal))]' : 'bg-border'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
      {label && <span className="text-sm font-medium text-txt-secondary">{label}</span>}
    </label>
  );
}

// ── Tooltip ───────────────────────────────────────────────────
interface TooltipProps {
  content: string;
  children: React.ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
}
export function Tooltip({ content, children, position = 'top' }: TooltipProps) {
  const posClasses = {
    top:    'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left:   'right-full top-1/2 -translate-y-1/2 mr-2',
    right:  'left-full top-1/2 -translate-y-1/2 ml-2',
  };
  return (
    <div className="relative inline-flex group">
      {children}
      <div className={`pointer-events-none absolute z-50 px-2.5 py-1.5 text-xs font-medium text-white bg-navy-dark rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-150 ${posClasses[position]}`}>
        {content}
      </div>
    </div>
  );
}

// ── ProgressBar ───────────────────────────────────────────────
interface ProgressBarProps {
  value: number;
  max?: number;
  color?: 'teal' | 'navy' | 'amber' | 'red' | 'green';
  showLabel?: boolean;
  className?: string;
}
const PROGRESS_COLORS = {
  teal:  'bg-[rgb(var(--nr-teal))]',
  navy:  'bg-[rgb(var(--nr-navy))]',
  amber: 'bg-amber-400',
  red:   'bg-red-500',
  green: 'bg-emerald-500',
};
export function ProgressBar({ value, max = 100, color = 'teal', showLabel = false, className = '' }: ProgressBarProps) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="flex-1 h-2 bg-surface-subtle rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${PROGRESS_COLORS[color]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showLabel && <span className="text-xs font-medium text-txt-muted w-9 text-right tabular-nums">{Math.round(pct)}%</span>}
    </div>
  );
}

// ── AvatarWithStatus ──────────────────────────────────────────
interface AvatarWithStatusProps {
  src?: string;
  initials: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  status?: 'online' | 'away' | 'offline';
}
const AVATAR_SIZES = { sm: 'w-7 h-7 text-[10px]', md: 'w-9 h-9 text-xs', lg: 'w-11 h-11 text-sm', xl: 'w-14 h-14 text-base' };
const STATUS_DOT = { online: 'bg-emerald-500', away: 'bg-amber-400', offline: 'bg-surface-sunken' };
const AVATAR_DIMS = { sm: 28, md: 36, lg: 44, xl: 56 };
export function AvatarWithStatus({ src, initials, size = 'md', status }: AvatarWithStatusProps) {
  const dim = AVATAR_DIMS[size];
  return (
    <div className="relative inline-flex flex-shrink-0">
      {src ? (
        <Image src={src} alt={initials} className={`rounded-full object-cover ${AVATAR_SIZES[size]}`} width={dim} height={dim} unoptimized />
      ) : (
        <div className={`rounded-full flex items-center justify-center font-semibold text-white ${AVATAR_SIZES[size]}`}
          style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' }}>
          {initials}
        </div>
      )}
      {status && (
        <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${STATUS_DOT[status]}`} />
      )}
    </div>
  );
}

// ── StatDelta ─────────────────────────────────────────────────
interface StatDeltaProps {
  value: number;
  unit?: string;
  positive?: boolean; // override auto-detect
}
export function StatDelta({ value, unit = '%', positive }: StatDeltaProps) {
  const isPos = positive !== undefined ? positive : value >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${isPos ? 'text-emerald-600' : 'text-red-500'}`}>
      <span>{isPos ? '↑' : '↓'}</span>
      <span className="tabular-nums">{Math.abs(value)}{unit}</span>
    </span>
  );
}

// ── CopyButton ────────────────────────────────────────────────
interface CopyButtonProps {
  text: string;
  label?: string;
}
export function CopyButton({ text, label }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [text]);
  return (
    <button
      onClick={copy}
      aria-label={`Copy ${label ?? text}`}
      className="inline-flex items-center gap-1.5 text-xs font-medium text-txt-muted hover:text-[rgb(var(--nr-teal))] transition-colors px-2 py-1 rounded-md hover:bg-surface-muted"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
      {label && <span>{copied ? 'Copied!' : label}</span>}
    </button>
  );
}

// ── FileUploadZone ────────────────────────────────────────────
interface FileUploadZoneProps {
  onFiles: (files: File[]) => void;
  accept?: string;
  maxSizeMB?: number;
  multiple?: boolean;
  label?: string;
}
export function FileUploadZone({ onFiles, accept = 'image/*,application/pdf', maxSizeMB = 10, multiple = true, label }: FileUploadZoneProps) {
  const ref = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState('');

  const validate = (files: File[]) => {
    const oversized = files.filter(f => f.size > maxSizeMB * 1024 * 1024);
    if (oversized.length) { setError(`${oversized[0].name} exceeds ${maxSizeMB}MB limit`); return false; }
    setError('');
    return true;
  };

  const handle = (files: FileList | null) => {
    if (!files) return;
    const arr = Array.from(files);
    if (validate(arr)) onFiles(arr);
  };

  return (
    <div>
      <div
        onClick={() => ref.current?.click()}
        onDragOver={e => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files); }}
        className={`flex flex-col items-center justify-center gap-3 p-8 border-2 border-dashed rounded-2xl cursor-pointer transition-colors ${
          drag ? 'border-[rgb(var(--nr-teal))] bg-teal-50' : 'border-border hover:border-border-strong bg-surface-muted hover:bg-white'
        }`}
      >
        <div className="w-10 h-10 rounded-xl bg-white border border-border flex items-center justify-center shadow-sm">
          <Upload className="w-5 h-5 text-txt-faint" />
        </div>
        <div className="text-center">
          <p className="text-sm font-medium text-txt-secondary">{label ?? 'Drop files here or click to browse'}</p>
          <p className="text-xs text-txt-faint mt-0.5">Max {maxSizeMB}MB per file · {accept.replace(/\*/g, 'all').replace(/,/g, ', ')}</p>
        </div>
      </div>
      {error && <p className="input-error-msg">{error}</p>}
      <input ref={ref} type="file" accept={accept} multiple={multiple} className="hidden"
        onChange={e => handle(e.target.files)} />
    </div>
  );
}

// ── StarRating ────────────────────────────────────────────────
interface StarRatingProps {
  value: number;
  max?: number;
  size?: 'sm' | 'md' | 'lg';
}
export function StarRating({ value, max = 5, size = 'md' }: StarRatingProps) {
  const sizes = { sm: 'w-3 h-3', md: 'w-4 h-4', lg: 'w-5 h-5' };
  return (
    <div className="flex items-center gap-0.5" aria-label={`${value} out of ${max} stars`}>
      {Array.from({ length: max }).map((_, i) => (
        <Star
          key={i}
          className={`${sizes[size]} ${i < value ? 'text-amber-400 fill-amber-400' : 'text-txt-light fill-slate-200'}`}
        />
      ))}
    </div>
  );
}

// ── TagInput ──────────────────────────────────────────────────
interface TagInputProps {
  tags: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
}
export function TagInput({ tags, onChange, placeholder = 'Add tag…' }: TagInputProps) {
  const [input, setInput] = useState('');
  const add = () => {
    const v = input.trim();
    if (v && !tags.includes(v)) onChange([...tags, v]);
    setInput('');
  };
  return (
    <div className="flex flex-wrap gap-1.5 p-2.5 border-1.5 border-border rounded-[var(--radius)] bg-white min-h-[48px] focus-within:border-[rgb(var(--nr-teal))] focus-within:shadow-[0_0_0_3px_rgb(var(--nr-teal)/0.12)] transition-all" style={{ border: '1.5px solid rgb(var(--border))' }}>
      {tags.map(t => (
        <span key={t} className="inline-flex items-center gap-1 px-2 py-0.5 bg-surface-subtle text-txt-secondary text-xs font-medium rounded-md">
          {t}
          <button onClick={() => onChange(tags.filter(x => x !== t))} aria-label={`Remove ${t}`} className="p-1.5 rounded-md -m-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400">
            <X className="w-3 h-3" />
          </button>
        </span>
      ))}
      <input
        value={input}
        onChange={e => setInput(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } }}
        onBlur={add}
        placeholder={tags.length === 0 ? placeholder : ''}
        className="flex-1 min-w-[120px] text-sm outline-none bg-transparent text-txt placeholder:text-txt-faint"
      />
    </div>
  );
}

// ── StepIndicator ─────────────────────────────────────────────
interface StepIndicatorProps {
  steps: string[];
  current: number;
}
export function StepIndicator({ steps, current }: StepIndicatorProps) {
  return (
    <div className="flex items-center w-full">
      {steps.map((label, i) => {
        const done    = i < current;
        const active  = i === current;
        const future  = i > current;
        return (
          <div key={i} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-all duration-200 ${
                done   ? 'bg-[rgb(var(--nr-teal))] text-white' :
                active ? 'bg-[rgb(var(--nr-navy))] text-white ring-4 ring-[rgb(var(--nr-navy)/0.15)]' :
                         'bg-surface-subtle text-txt-faint'
              }`}>
                {done ? <Check className="w-4 h-4" /> : i + 1}
              </div>
              <span className={`text-xs font-medium whitespace-nowrap ${active ? 'text-[rgb(var(--nr-navy))]' : future ? 'text-txt-faint' : 'text-[rgb(var(--nr-teal))]'}`}>
                {label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div className={`flex-1 h-0.5 mx-3 mt-[-18px] rounded-full transition-colors duration-200 ${done ? 'bg-[rgb(var(--nr-teal))]' : 'bg-border'}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}
