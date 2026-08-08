'use client';
import { forwardRef, Fragment } from 'react';
import { X, AlertTriangle, Loader2, ChevronLeft, ChevronRight, InboxIcon, AlertCircle, RefreshCw } from 'lucide-react';
import { NRLogoFull } from './Logos';

// ── Button ─────────────────────────────────────────────────────
type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'link';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:   'bg-navy text-white hover:bg-navy-mid focus-visible:ring-teal shadow-sm disabled:opacity-50',
  secondary: 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 focus-visible:ring-slate-400',
  danger:    'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-600',
  ghost:     'text-slate-600 hover:bg-slate-100 focus-visible:ring-slate-400',
  link:      'text-teal hover:text-teal-light hover:underline p-0 h-auto',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs gap-1.5',
  md: 'px-4 py-2.5 text-sm gap-2',
  lg: 'px-6 py-3 text-base gap-2.5',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({
  variant = 'primary', size = 'md', loading = false,
  leftIcon, rightIcon, children, disabled, className = '', ...props
}, ref) => (
  <button
    ref={ref}
    disabled={disabled || loading}
    className={`inline-flex items-center justify-center rounded-lg font-medium transition-all duration-150
      focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2
      disabled:opacity-50 disabled:pointer-events-none
      ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
    {...props}
  >
    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : leftIcon}
    {children}
    {!loading && rightIcon}
  </button>
));
Button.displayName = 'Button';

// ── Input ──────────────────────────────────────────────────────
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftAddon?: React.ReactNode;
  rightAddon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(({
  label, error, hint, leftAddon, rightAddon, className = '', id, ...props
}, ref) => {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="w-full">
      {label && <label htmlFor={inputId} className="label">{label}</label>}
      <div className="relative flex items-center">
        {leftAddon && (
          <div className="absolute left-3 text-slate-400 pointer-events-none">{leftAddon}</div>
        )}
        <input
          ref={ref}
          id={inputId}
          className={`input ${error ? 'input-error' : ''} ${leftAddon ? 'pl-9' : ''} ${rightAddon ? 'pr-9' : ''} ${className}`}
          {...props}
        />
        {rightAddon && (
          <div className="absolute right-3 text-slate-400">{rightAddon}</div>
        )}
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
});
Input.displayName = 'Input';

// ── Select ─────────────────────────────────────────────────────
interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: { label: string; value: string }[];
  placeholder?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(({
  label, error, options, placeholder, className = '', ...props
}, ref) => (
  <div className="w-full">
    {label && <label className="label">{label}</label>}
    <select
      ref={ref}
      className={`input appearance-none ${error ? 'input-error' : ''} ${className}`}
      {...props}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
    {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
  </div>
));
Select.displayName = 'Select';

// ── Badge ──────────────────────────────────────────────────────
export type BadgeColor = 'green' | 'blue' | 'amber' | 'red' | 'slate' | 'purple' | 'orange';

const BADGE_COLORS: Record<BadgeColor, string> = {
  green:  'bg-green-100 text-green-800',
  blue:   'bg-teal-100 text-teal-800',
  amber:  'bg-amber-100 text-amber-800',
  red:    'bg-red-100 text-red-800',
  slate:  'bg-slate-100 text-slate-700',
  purple: 'bg-purple-100 text-purple-800',
  orange: 'bg-orange-100 text-orange-800',
};

export function Badge({ children, color = 'slate', className = '' }: {
  children: React.ReactNode; color?: BadgeColor; className?: string;
}) {
  return (
    <span className={`badge ${BADGE_COLORS[color]} ${className}`}>{children}</span>
  );
}

// ── Spinner ────────────────────────────────────────────────────
export function Spinner({ size = 'md', className = '' }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const sizes = { sm: 'w-4 h-4', md: 'w-6 h-6', lg: 'w-8 h-8' };
  return <Loader2 className={`animate-spin text-teal ${sizes[size]} ${className}`} />;
}

export function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="text-center">
        <Spinner size="lg" className="mx-auto mb-3" />
        <p className="text-sm text-slate-500">Loading…</p>
      </div>
    </div>
  );
}

// ── Modal ──────────────────────────────────────────────────────
interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  footer?: React.ReactNode;
}

const MODAL_SIZES = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-xl' };

export function Modal({ open, onClose, title, description, children, size = 'md', footer }: ModalProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative bg-white rounded-2xl shadow-xl w-full ${MODAL_SIZES[size]} animate-slide-up`}>
        <div className="flex items-start justify-between p-6 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            {description && <p className="text-sm text-slate-500 mt-0.5">{description}</p>}
          </div>
          <button onClick={onClose} className="p-1.5 -mr-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
        {footer && <div className="px-6 pb-6 -mt-2">{footer}</div>}
      </div>
    </div>
  );
}

// ── Confirm Dialog ─────────────────────────────────────────────
interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
}

export function ConfirmDialog({
  open, onClose, onConfirm, title, message,
  confirmLabel = 'Confirm', cancelLabel = 'Cancel',
  variant = 'danger', loading = false,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <div className="flex gap-3 mb-5">
        {variant === 'danger' && (
          <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-red-600" />
          </div>
        )}
        <p className="text-sm text-slate-600 mt-2">{message}</p>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={loading}>{cancelLabel}</Button>
        <Button variant={variant} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}

// ── Tabs ───────────────────────────────────────────────────────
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
          className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
            active === tab.key
              ? 'border-teal text-teal'
              : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
          }`}
        >
          {tab.label}
          {tab.count !== undefined && (
            <span className={`ml-2 badge ${active === tab.key ? 'bg-teal-100 text-teal-700' : 'badge-slate'}`}>
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

// ── Pagination ─────────────────────────────────────────────────
interface PaginationProps {
  page: number;
  total: number;
  limit: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, total, limit, onPageChange }: PaginationProps) {
  const totalPages = Math.ceil(total / limit);
  if (totalPages <= 1) return null;

  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  const pages: (number | '…')[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push('…');
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
    if (page < totalPages - 2) pages.push('…');
    pages.push(totalPages);
  }

  return (
    <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-100">
      <p className="text-sm text-slate-500">{start}–{end} of {total.toLocaleString()}</p>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page === 1}
          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 disabled:opacity-40 disabled:pointer-events-none"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        {pages.map((p, i) =>
          p === '…' ? (
            <span key={`ellipsis-${i}`} className="px-2 text-slate-400 text-sm">…</span>
          ) : (
            <button
              key={p}
              onClick={() => onPageChange(p as number)}
              className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${
                page === p ? 'bg-navy text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {p}
            </button>
          )
        )}
        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page === totalPages}
          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 disabled:opacity-40 disabled:pointer-events-none"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

// ── Empty State ────────────────────────────────────────────────
interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mb-4 text-slate-400">
        {icon ?? <InboxIcon className="w-6 h-6" />}
      </div>
      <h3 className="text-sm font-semibold text-slate-900 mb-1">{title}</h3>
      {description && <p className="text-sm text-slate-500 max-w-xs">{description}</p>}
      {action && (
        <Button variant="primary" size="sm" className="mt-4" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}

// ── Alert / Toast Banner ───────────────────────────────────────
type AlertVariant = 'info' | 'success' | 'warning' | 'error';

const ALERT_STYLES: Record<AlertVariant, { bg: string; border: string; text: string; icon: string }> = {
  info:    { bg: 'bg-teal-50', border: 'border-teal-200', text: 'text-teal-800',  icon: '' },
  success: { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-800', icon: '✅' },
  warning: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-800', icon: '⚠️' },
  error:   { bg: 'bg-red-50',   border: 'border-red-200',   text: 'text-red-800',   icon: '❌' },
};

export function Alert({ variant = 'info', title, children }: {
  variant?: AlertVariant; title?: string; children: React.ReactNode;
}) {
  const s = ALERT_STYLES[variant];
  return (
    <div className={`rounded-xl border px-4 py-3 ${s.bg} ${s.border}`}>
      {title && <p className={`text-sm font-semibold mb-0.5 ${s.text}`}>{s.icon} {title}</p>}
      <p className={`text-sm ${s.text}`}>{children}</p>
    </div>
  );
}

// ── Brand Logo re-exports (for use in receipts, contracts, PDFs) ──
// Import directly from canonical source to avoid circular resolution through Sidebar
export { NRLogoFull, NRLogoMark } from '@/components/ui/Logos';

// ── PageHeader (standardised dashboard page headers) ──────────────
type PageHeaderVariant = 'default' | 'card' | 'gradient';

const PAGE_HEADER_VARIANTS: Record<PageHeaderVariant, string> = {
  default:  '',
  card:     'bg-white border border-slate-200 rounded-2xl p-4 sm:p-5',
  gradient: 'bg-gradient-to-r from-blue-600 to-indigo-700 p-5 sm:p-6 rounded-2xl text-white',
};

export function PageHeader({
  title,
  subtitle,
  actions,
  children,
  variant = 'default',
  className = '',
}: {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  variant?: PageHeaderVariant;
  className?: string;
}) {
  const isDark = variant === 'gradient';
  return (
    <div className={`page-header ${PAGE_HEADER_VARIANTS[variant]} ${className}`}>
      {(title || subtitle) && (
        <div>
          {title && <h1 className={`page-title ${isDark ? 'text-white' : ''}`}>{title}</h1>}
          {subtitle && <p className={`text-sm mt-0.5 ${isDark ? 'text-white/70' : 'text-slate-500'}`}>{subtitle}</p>}
        </div>
      )}
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
      {children}
    </div>
  );
}

// ── SectionHeader (standardised public/content page headers) ──────
type SectionHeaderVariant = 'light' | 'dark' | 'document';

export function SectionHeader({
  preheading,
  title,
  subtitle,
  variant = 'light',
  className = '',
  children,
}: {
  preheading?: string;
  title: string;
  subtitle?: string;
  variant?: SectionHeaderVariant;
  className?: string;
  children?: React.ReactNode;
}) {
  const isDark = variant === 'dark';

  if (variant === 'document') {
    return (
      <div className={`mb-10 ${className}`}>
        <h1 className="text-3xl font-bold text-slate-900 mb-3">{title}</h1>
        {subtitle && <p className="text-slate-500 text-sm">{subtitle}</p>}
        {children}
      </div>
    );
  }

  return (
    <section className={isDark ? 'sec sec-dark -mt-16 sm:-mt-20 pt-24 pb-16' : 'sec'}>
      <div className={`w ${isDark ? 'text-white' : ''} ${variant === 'light' ? 'text-center' : ''} ${className}`}>
        {preheading && (
          <p className={`text-sm font-semibold uppercase tracking-widest mb-3 ${isDark ? 'text-[rgb(var(--nr-teal-light))]' : 'text-[rgb(var(--nr-teal))]'}`}>
            {preheading}
          </p>
        )}
        <h1 className={`text-4xl font-bold mb-3 ${isDark ? '' : 'text-slate-900'}`}>{title}</h1>
        {subtitle && <p className={`text-lg ${isDark ? 'text-white/60' : 'text-slate-600'}`}>{subtitle}</p>}
        {children}
      </div>
    </section>
  );
}

// ── Document Header (for receipts, contracts, statements) ────────
export function DocumentHeader({
  title,
  subtitle,
  reference,
  date,
  dark = false,
}: {
  title: string;
  subtitle?: string;
  reference?: string;
  date?: string;
  dark?: boolean;
}) {
  return (
    <div className={`doc-header ${dark ? 'border-white/20' : ''}`}>
      <div>
        <NRLogoFull white={dark} />
        {subtitle && (
          <p className={`text-xs mt-1 ${dark ? 'text-white/50' : 'text-slate-400'}`}>{subtitle}</p>
        )}
      </div>
      <div className="text-right">
        <p className={`text-lg font-bold ${dark ? 'text-white' : 'text-slate-900'}`}>{title}</p>
        {reference && (
          <p className={`text-xs font-mono mt-0.5 ${dark ? 'text-white/60' : 'text-slate-500'}`}>{reference}</p>
        )}
        {date && (
          <p className={`text-xs mt-0.5 ${dark ? 'text-white/50' : 'text-slate-400'}`}>{date}</p>
        )}
      </div>
    </div>
  );
}

// ── Card ────────────────────────────────────────────────────────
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

const CARD_PADDING = {
  none: '',
  sm:   'p-4',
  md:   'p-5',
  lg:   'p-6 sm:p-8',
};

export function Card({ variant = 'default', padding = 'md', className = '', onClick, children }: CardProps) {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp className={`${CARD_VARIANTS[variant]} ${CARD_PADDING[padding]} ${className}`} onClick={onClick}>
      {children}
    </Comp>
  );
}

// ── Textarea ────────────────────────────────────────────────────
interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(({
  label, error, hint, className = '', id, ...props
}, ref) => {
  const textareaId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="w-full">
      {label && <label htmlFor={textareaId} className="label">{label}</label>}
      <textarea
        ref={ref}
        id={textareaId}
        className={`textarea ${error ? 'input-error' : ''} ${className}`}
        {...props}
      />
      {error && <p className="input-error-msg">{error}</p>}
      {hint && !error && <p className="input-hint">{hint}</p>}
    </div>
  );
});
Textarea.displayName = 'Textarea';

// ── FormField ───────────────────────────────────────────────────
interface FormFieldProps {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function FormField({ label, error, hint, required, children, className = '' }: FormFieldProps) {
  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label className="label">
          {label}
          {required && <span className="text-red-500 ml-0.5">*</span>}
        </label>
      )}
      {children}
      {error && <p className="input-error-msg">{error}</p>}
      {hint && !error && <p className="input-hint">{hint}</p>}
    </div>
  );
}

// ── Skeleton ────────────────────────────────────────────────────
interface SkeletonProps {
  width?: string;
  height?: string;
  radius?: string;
  className?: string;
}

export function Skeleton({ width = '100%', height = '1rem', radius = '8px', className = '' }: SkeletonProps) {
  return (
    <div
      className={`skeleton ${className}`}
      style={{ width, height, borderRadius: radius }}
    />
  );
}

export function TableSkeleton({ rows = 5, cols = 4, className = '' }: { rows?: number; cols?: number; className?: string }) {
  return (
    <div className={`table-container ${className}`}>
      <table className="table">
        <thead>
          <tr>
            {Array.from({ length: cols }).map((_, i) => (
              <th key={i}><Skeleton width="80%" height="0.75rem" /></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }).map((_, r) => (
            <tr key={r}>
              {Array.from({ length: cols }).map((_, c) => (
                <td key={c}><Skeleton width={c === 0 ? '60%' : '40%'} height="0.875rem" /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CardSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid-cards">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card p-5 space-y-3">
          <Skeleton width="40%" height="0.75rem" />
          <Skeleton width="100%" height="2rem" />
          <Skeleton width="60%" height="0.75rem" />
        </div>
      ))}
    </div>
  );
}

// ── StatCard ────────────────────────────────────────────────────
interface StatCardProps {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  change?: { value: string; positive: boolean };
  className?: string;
}

export function StatCard({ label, value, icon, change, className = '' }: StatCardProps) {
  return (
    <div className={`stat-card ${className}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="stat-value">{value}</p>
          <p className="stat-label">{label}</p>
          {change && (
            <p className={change.positive ? 'stat-change-pos' : 'stat-change-neg'}>
              {change.positive ? '↑' : '↓'} {change.value}
            </p>
          )}
        </div>
        {icon && (
          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Table ───────────────────────────────────────────────────────
interface Column<T> {
  key: string;
  header: string;
  render: (item: T) => React.ReactNode;
  className?: string;
  hideOnMobile?: boolean;
}

interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (item: T) => string | number;
  loading?: boolean;
  emptyState?: React.ReactNode;
  className?: string;
}

export function DataTable<T>({ columns, data, keyExtractor, loading, emptyState, className = '' }: TableProps<T>) {
  if (loading) return <TableSkeleton rows={5} cols={columns.length} />;

  if (data.length === 0) {
    return emptyState ? <>{emptyState}</> : null;
  }

  return (
    <div className={`table-container ${className}`}>
      <table className="table">
        <thead>
          <tr>
            {columns.map(col => (
              <th key={col.key} className={col.hideOnMobile ? 'hidden sm:table-cell' : ''}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map(item => (
            <tr key={keyExtractor(item)}>
              {columns.map(col => (
                <td key={col.key} className={`${col.className ?? ''} ${col.hideOnMobile ? 'hidden sm:table-cell' : ''}`}>
                  {col.render(item)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── QueryBoundary ───────────────────────────────────────────────
interface QueryBoundaryProps<T> {
  query: { data?: T; isLoading: boolean; isError: boolean; error?: Error | null };
  loadingFallback?: React.ReactNode;
  errorFallback?: (retry: () => void) => React.ReactNode;
  emptyFallback?: React.ReactNode;
  isEmpty?: (data: T) => boolean;
  children: (data: T) => React.ReactNode;
}

export function QueryBoundary<T>({
  query, loadingFallback, errorFallback, emptyFallback, isEmpty, children,
}: QueryBoundaryProps<T>) {
  if (query.isLoading) {
    return loadingFallback ?? (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-teal" />
      </div>
    );
  }

  if (query.isError) {
    if (errorFallback) return errorFallback(() => {});
    return (
      <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-red-50 flex items-center justify-center mb-3">
          <AlertCircle className="w-6 h-6 text-red-600" />
        </div>
        <p className="text-sm font-medium text-slate-900 mb-1">Failed to load data</p>
        <p className="text-sm text-slate-500 mb-4 max-w-xs">{query.error?.message ?? 'An unexpected error occurred.'}</p>
        <Button variant="secondary" size="sm" onClick={() => window.location.reload()}>
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </Button>
      </div>
    );
  }

  if (!query.data || (isEmpty && isEmpty(query.data))) {
    return emptyFallback ?? null;
  }

  return <>{children(query.data)}</>;
}

// HelperText components
export { FieldHelp, InlineHint, SectionGuide, KikiExplainer, FormLabel, StatusBadgeWithHelp } from './HelperText';
