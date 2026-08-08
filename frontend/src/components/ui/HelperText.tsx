// =============================================================================
// frontend/src/components/ui/HelperText.tsx
// Contextual help, tooltips, field guidance, and inline hints
// Used across all dashboard pages for onboarding and discoverability
// =============================================================================
'use client';
import { useState, useRef, useEffect } from 'react';
import {
  Info, HelpCircle, AlertCircle, CheckCircle,
  ExternalLink, X, ChevronRight,
} from 'lucide-react';

// ─── FieldHelp ────────────────────────────────────────────────────────────────
// Small ? icon with hover/click tooltip — attach next to any form label or heading
export function FieldHelp({
  text,
  link,
  position = 'top',
}: {
  text: string;
  link?: { href: string; label: string };
  position?: 'top' | 'right' | 'bottom' | 'left';
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const pos = {
    top:    'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    right:  'left-full top-1/2 -translate-y-1/2 ml-2',
    left:   'right-full top-1/2 -translate-y-1/2 mr-2',
  }[position];

  return (
    <div ref={ref} className="relative inline-flex items-center">
      <button
        type="button"
        aria-label="More information"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onClick={() => setOpen(v => !v)}
        className="text-slate-400 hover:text-teal-600 transition-colors focus:outline-none"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div
          className={`absolute z-[60] w-60 px-3 py-2.5 rounded-xl shadow-xl
            text-xs text-white bg-slate-900 leading-relaxed
            pointer-events-none ${pos}`}
          role="tooltip"
        >
          {text}
          {link && (
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 mt-1.5 text-teal-300 font-semibold pointer-events-auto"
            >
              {link.label} <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}
          {/* Arrow */}
          {position === 'top'    && <div className="absolute left-1/2 -translate-x-1/2 top-full border-4 border-transparent border-t-slate-900" />}
          {position === 'bottom' && <div className="absolute left-1/2 -translate-x-1/2 bottom-full border-4 border-transparent border-b-slate-900" />}
          {position === 'right'  && <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-900" />}
          {position === 'left'   && <div className="absolute left-full top-1/2 -translate-y-1/2 border-4 border-transparent border-l-slate-900" />}
        </div>
      )}
    </div>
  );
}

// ─── InlineHint ───────────────────────────────────────────────────────────────
// Contextual hint line below a field
const HINT = {
  info:    { icon: Info,        bg: 'bg-blue-50 text-blue-800',   ic: 'text-blue-500' },
  warning: { icon: AlertCircle, bg: 'bg-amber-50 text-amber-800', ic: 'text-amber-500' },
  success: { icon: CheckCircle, bg: 'bg-green-50 text-green-800', ic: 'text-green-500' },
  error:   { icon: AlertCircle, bg: 'bg-red-50 text-red-800',     ic: 'text-red-500' },
};
export function InlineHint({
  text,
  type = 'info',
}: {
  text: string;
  type?: 'info' | 'warning' | 'success' | 'error';
}) {
  const { icon: Icon, bg, ic } = HINT[type];
  return (
    <p className={`flex items-start gap-1.5 text-xs mt-1.5 px-2.5 py-1.5 rounded-lg ${bg}`}>
      <Icon className={`w-3.5 h-3.5 flex-shrink-0 mt-px ${ic}`} />
      {text}
    </p>
  );
}

// ─── SectionGuide ─────────────────────────────────────────────────────────────
// Dismissible contextual help banner — shown once, remembered via localStorage
export function SectionGuide({
  title,
  body,
  storageKey,
  link,
}: {
  title: string;
  body: string;
  storageKey: string;
  link?: { href: string; label: string };
}) {
  const lsKey = `nextroof:guide:${storageKey}`;
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return true;
    return !localStorage.getItem(lsKey);
  });

  if (!visible) return null;

  return (
    <div className="flex gap-3 p-4 bg-teal-50 border border-teal-100 rounded-2xl mb-5">
      <div className="w-8 h-8 rounded-xl bg-white/80 flex items-center justify-center flex-shrink-0 border border-teal-100">
        <Info className="w-4 h-4 text-teal-600" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-teal-900 mb-0.5">{title}</p>
        <p className="text-sm text-teal-800 leading-relaxed">{body}</p>
        {link && (
          <a
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 mt-1.5"
          >
            {link.label} <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
      <button
        onClick={() => {
          localStorage.setItem(lsKey, '1');
          setVisible(false);
        }}
        className="text-teal-400 hover:text-teal-600 flex-shrink-0 mt-0.5"
        aria-label="Dismiss"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

// ─── KikiExplainer ────────────────────────────────────────────────────────────
// "Why?" button that explains what Kiki AI did for a given score/insight
export function KikiExplainer({
  score,
  label,
  explanation,
  action,
}: {
  score?: number;
  label: string;
  explanation: string;
  action?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="inline-flex items-center gap-1.5">
        {score !== undefined && (
          <span className="font-mono text-sm font-bold text-teal-700">{score}/100</span>
        )}
        <span className="text-sm text-slate-700">{label}</span>
        <button
          onClick={() => setOpen(true)}
          className="text-xs text-teal-600 font-semibold hover:text-teal-700 underline underline-offset-2"
        >
          Why?
        </button>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 max-w-sm w-full"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-xl bg-teal-50 flex items-center justify-center">
                <span className="text-xs font-black text-teal-700">K</span>
              </div>
              <div>
                <p className="font-bold text-sm text-slate-900">Kiki AI</p>
                <p className="text-xs text-slate-500">{label}</p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="ml-auto text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed mb-4">{explanation}</p>
            {action && (
              <div className="flex items-start gap-2 bg-teal-50 rounded-xl px-3 py-2.5 text-sm text-teal-800">
                <ChevronRight className="w-4 h-4 flex-shrink-0 mt-0.5 text-teal-500" />
                {action}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

// ─── FormLabel ────────────────────────────────────────────────────────────────
export function FormLabel({
  htmlFor,
  required,
  help,
  children,
}: {
  htmlFor?: string;
  required?: boolean;
  help?: string;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 mb-1.5"
    >
      {children}
      {required && (
        <span className="text-red-500 text-xs leading-none" aria-label="required">*</span>
      )}
      {help && <FieldHelp text={help} />}
    </label>
  );
}

// ─── StatusBadgeWithHelp ──────────────────────────────────────────────────────
// Standard status badge + contextual explanation of what that status means
const STATUS_HELP: Record<string, string> = {
  active:         'The tenancy/contract is live and running.',
  pending:        'Awaiting confirmation or signature from one or more parties.',
  draft:          'Not yet submitted. Only visible to you.',
  executed:       'All parties have signed. Legally binding and blockchain-verified.',
  void:           'Cancelled — no longer valid.',
  overdue:        'Payment due date passed without receipt. Action required.',
  at_risk:        'Kiki AI has detected risk signals. Review within 24 hours.',
  compliant:      'All obligations are current. No action needed.',
  expiring_soon:  'Expires within 90 days. Book renewal now.',
  expired:        'Expired — legally required to renew before re-letting.',
  processing:     'Transaction in progress. Typically completes within minutes.',
  completed:      'Successfully completed. No further action required.',
  failed:         'Transaction failed. Check payment details and retry.',
};

export function StatusBadgeWithHelp({
  status,
  label,
  className = '',
}: {
  status: string;
  label?: string;
  className?: string;
}) {
  const help = STATUS_HELP[status];
  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      <span className={`badge badge-${status}`}>
        {label ?? status.replace(/_/g, ' ')}
      </span>
      {help && <FieldHelp text={help} position="right" />}
    </div>
  );
}
