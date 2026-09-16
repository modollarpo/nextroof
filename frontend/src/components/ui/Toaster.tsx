'use client';
import { useState, useEffect, useCallback } from 'react';
import { CheckCircle, AlertTriangle, XCircle, Info, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'warning' | 'info';

interface Toast {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  duration?: number;
}

// ── Global toast emitter ───────────────────────────────────────
type ToastListener = (toast: Toast) => void;
const listeners: Set<ToastListener> = new Set();

export const toast = {
  success: (title: string, message?: string, duration = 4000) =>
    emit({ id: uid(), type: 'success', title, message, duration }),
  error: (title: string, message?: string, duration = 6000) =>
    emit({ id: uid(), type: 'error', title, message, duration }),
  warning: (title: string, message?: string, duration = 5000) =>
    emit({ id: uid(), type: 'warning', title, message, duration }),
  info: (title: string, message?: string, duration = 4000) =>
    emit({ id: uid(), type: 'info', title, message, duration }),
};

function emit(t: Toast) { listeners.forEach(fn => fn(t)); }
function uid() { return Math.random().toString(36).slice(2); }

// ── Config ─────────────────────────────────────────────────────
const TOAST_CONFIG: Record<ToastType, { icon: any; classes: string; iconClass: string }> = {
  success: { icon: CheckCircle,   classes: 'border-emerald-200 bg-white',    iconClass: 'text-emerald-500' },
  error:   { icon: XCircle,       classes: 'border-red-200 bg-white',        iconClass: 'text-red-500'     },
  warning: { icon: AlertTriangle, classes: 'border-amber-200 bg-white',      iconClass: 'text-amber-500'   },
  info:    { icon: Info,          classes: 'border-blue-200 bg-white',       iconClass: 'text-blue-500'    },
};

// ── Toaster component ──────────────────────────────────────────
export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const remove = useCallback((id: string) => {
    setToasts(ts => ts.filter(t => t.id !== id));
  }, []);

  useEffect(() => {
    const add = (t: Toast) => {
      setToasts(ts => [...ts.slice(-4), t]); // max 5
      if (t.duration && t.duration > 0) {
        setTimeout(() => remove(t.id), t.duration);
      }
    };
    listeners.add(add);
    return () => { listeners.delete(add); };
  }, [remove]);

  if (!toasts.length) return null;

  return (
    <div
      className="fixed top-4 right-4 z-[100] flex flex-col gap-2 w-full max-w-sm no-print"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map(t => {
        const cfg  = TOAST_CONFIG[t.type];
        const Icon = cfg.icon;
        return (
          <div
            key={t.id}
            role="alert"
            className={`flex items-start gap-3 p-4 rounded-2xl border shadow-lg animate-slide-down
              ${cfg.classes}`}
            style={{ boxShadow: '0 8px 24px rgba(0,0,0,0.10), 0 0 0 1px rgba(0,0,0,0.04)' }}
          >
            <Icon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${cfg.iconClass}`} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-900 leading-tight">{t.title}</p>
              {t.message && (
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{t.message}</p>
              )}
            </div>
            <button
              onClick={() => remove(t.id)}
              className="flex-shrink-0 p-1.5 rounded-md text-slate-500 hover:text-slate-700 transition-colors"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
