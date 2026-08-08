'use client';
import Link from 'next/link';
import Image from 'next/image';
import { Calendar, MessageSquare, ExternalLink, XCircle, CreditCard, Building2, Clock, AlertCircle } from 'lucide-react';
import { CopyButton } from '@/components/ui/atoms';
import { DEFAULT_CURRENCY } from '@/lib/currency';

// ── TenancyStatusCard ─────────────────────────────────────────
interface TenancyStatusCardProps {
  tenancy: {
    id: string;
    property?: { addressLine1?: string; city?: string; media?: { url: string; isPrimary?: boolean }[] };
    tenant?: { firstName?: string; lastName?: string; avatarUrl?: string; email?: string };
    status: string;
    endDate?: string;
    rentAmount?: number;
    currency?: string;
    nextPaymentDate?: string;
  };
  onMessage?: () => void;
  onEnd?: () => void;
}

const STATUS_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  active:   { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700', label: 'Active' },
  ending:   { bg: 'bg-amber-50 border-amber-200',   text: 'text-amber-700',   label: 'Ending Soon' },
  expired:  { bg: 'bg-slate-50 border-slate-200',   text: 'text-slate-600',   label: 'Expired' },
  pending:  { bg: 'bg-blue-50 border-blue-200',     text: 'text-blue-700',    label: 'Pending' },
};

export function TenancyStatusCard({ tenancy, onMessage, onEnd }: TenancyStatusCardProps) {
  const status = STATUS_STYLES[tenancy.status] ?? STATUS_STYLES.active;
  const primaryPhoto = tenancy.property?.media?.find(m => m.isPrimary) ?? tenancy.property?.media?.[0];
  const tenantInitials = `${tenancy.tenant?.firstName?.[0] ?? ''}${tenancy.tenant?.lastName?.[0] ?? ''}`.toUpperCase() || '?';

  const daysLeft = tenancy.endDate
    ? Math.ceil((new Date(tenancy.endDate).getTime() - Date.now()) / 86400000)
    : null;

  return (
    <div className="card overflow-hidden">
      {/* Property thumbnail strip */}
      <div className="relative h-24 bg-slate-100 overflow-hidden">
        {primaryPhoto ? (
          <Image src={primaryPhoto.url} alt={tenancy.property?.addressLine1 ?? 'Property'}
            fill className="object-cover" sizes="(max-width: 768px) 100vw, 400px" unoptimized />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200">
            <Building2 className="w-8 h-8 text-slate-300" />
          </div>
        )}
        {/* Status badge */}
        <div className={`absolute top-2 right-2 px-2.5 py-1 rounded-full text-xs font-semibold border ${status.bg} ${status.text}`}>
          {status.label}
        </div>
      </div>

      <div className="p-4">
        {/* Address */}
        <div>
          <p className="text-sm font-semibold text-slate-900 truncate">
            {tenancy.property?.addressLine1 ?? 'Unknown address'}
          </p>
          <p className="text-xs text-slate-500">{tenancy.property?.city}</p>
        </div>

        {/* Tenant */}
        {tenancy.tenant && (
          <div className="flex items-center gap-2 mt-3">
            {tenancy.tenant.avatarUrl ? (
              <Image src={tenancy.tenant.avatarUrl} alt={tenantInitials}
                width={28} height={28} className="rounded-full object-cover" unoptimized />
            ) : (
              <div className="avatar avatar-sm text-[rgb(var(--nr-navy))]" style={{ background: 'rgb(var(--nr-navy)/0.08)' }}>
                {tenantInitials}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-800 truncate">
                {tenancy.tenant.firstName} {tenancy.tenant.lastName}
              </p>
              <p className="text-xs text-slate-400 truncate">{tenancy.tenant.email}</p>
            </div>
          </div>
        )}

        {/* Stats row */}
        <div className="flex items-center gap-3 mt-3">
          {tenancy.rentAmount !== undefined && (
            <div className="flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-xs font-semibold text-slate-700 tabular-nums">
                {tenancy.currency ?? DEFAULT_CURRENCY} {Number(tenancy.rentAmount).toLocaleString()}/mo
              </span>
            </div>
          )}
          {daysLeft !== null && (
            <div className={`flex items-center gap-1.5 ${daysLeft <= 30 ? 'text-amber-600' : 'text-slate-500'}`}>
              <Clock className="w-3.5 h-3.5" />
              <span className="text-xs font-medium">
                {daysLeft > 0 ? `${daysLeft}d left` : 'Ended'}
              </span>
            </div>
          )}
        </div>

        {/* Next payment */}
        {tenancy.nextPaymentDate && (
          <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-500">
            <Calendar className="w-3.5 h-3.5" />
            Next rent: {new Date(tenancy.nextPaymentDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2 mt-4">
          <Link href={`/dashboard/tenancies/${tenancy.id}`}
            className="btn btn-primary btn-sm flex-1 justify-center">
            <ExternalLink className="w-3.5 h-3.5" />
            View
          </Link>
          {onMessage && (
            <button onClick={onMessage} aria-label="Message tenant"
              className="btn btn-secondary btn-sm btn-icon">
              <MessageSquare className="w-4 h-4" />
            </button>
          )}
          {onEnd && tenancy.status === 'active' && (
            <button onClick={onEnd} aria-label="End tenancy"
              className="btn btn-sm btn-icon text-red-400 hover:text-red-600 hover:bg-red-50">
              <XCircle className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── RentPaymentRow ────────────────────────────────────────────
interface RentPaymentRowProps {
  payment: {
    id?: string;
    dueDate: string;
    amount: number;
    currency?: string;
    status: 'paid' | 'due' | 'overdue' | 'failed' | 'pending';
    transactionId?: string;
    paymentMethod?: 'card' | 'bank' | 'wallet' | 'unknown';
    lateFee?: number;
  };
}

const STATUS_BADGE: Record<string, string> = {
  paid:    'badge-green',
  due:     'badge-blue',
  overdue: 'badge-red',
  failed:  'badge-red',
  pending: 'badge-amber',
};

const METHOD_ICON: Record<string, string> = {
  card:    '',
  bank:    '',
  wallet:  '',
  unknown: '',
};

export function RentPaymentRow({ payment }: RentPaymentRowProps) {
  return (
    <tr>
      <td>
        <p className="text-sm font-medium text-slate-900">
          {new Date(payment.dueDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
        </p>
      </td>
      <td>
        <span className="text-sm font-semibold tabular-nums text-slate-900">
          {payment.currency ?? DEFAULT_CURRENCY} {Number(payment.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
        </span>
        {payment.lateFee && payment.lateFee > 0 && (
          <span className="ml-1.5 text-xs text-red-500 flex items-center gap-0.5 inline-flex">
            <AlertCircle className="w-3 h-3" />+{payment.currency ?? DEFAULT_CURRENCY} {payment.lateFee} late fee
          </span>
        )}
      </td>
      <td>
        <span className={`badge ${STATUS_BADGE[payment.status] ?? 'badge-slate'}`}>
          {payment.status}
        </span>
      </td>
      <td>
        {payment.paymentMethod && (
          <span className="text-sm text-slate-500" title={payment.paymentMethod}>
            {METHOD_ICON[payment.paymentMethod] ?? ''}
          </span>
        )}
      </td>
      <td>
        {payment.transactionId && (
          <div className="flex items-center gap-1">
            <span className="text-xs font-mono text-slate-400 truncate max-w-[80px]">
              {payment.transactionId.slice(-8)}
            </span>
            <CopyButton text={payment.transactionId} />
          </div>
        )}
      </td>
    </tr>
  );
}
