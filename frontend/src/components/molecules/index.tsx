'use client';
import { useState } from 'react';
import { ChevronDown, ChevronUp, Download, Edit, TrendingUp, Shield, AlertTriangle, BarChart2, Wrench, ExternalLink, ArrowUpRight, ArrowDownLeft, Send } from 'lucide-react';
import { ProgressBar } from '@/components/ui/atoms';

// ── KikiInsightCard ───────────────────────────────────────────
type KikiVariant = 'avm' | 'fraud' | 'arrears' | 'lead' | 'maintenance';

interface KikiInsightCardProps {
  variant: KikiVariant;
  title: string;
  body: string;
  confidence?: number; // 0–100
  expandedContent?: React.ReactNode;
  className?: string;
}

const VARIANT_CONFIG: Record<KikiVariant, { icon: React.ReactNode; accent: string; bg: string; bar: 'teal' | 'red' | 'amber' | 'navy' | 'green' }> = {
  avm:         { icon: <TrendingUp className="w-4 h-4" />,  accent: 'text-[rgb(var(--nr-teal))]',  bg: 'bg-teal-50 border-teal-100',   bar: 'teal' },
  fraud:       { icon: <Shield className="w-4 h-4" />,       accent: 'text-red-600',                bg: 'bg-red-50 border-red-100',     bar: 'red' },
  arrears:     { icon: <AlertTriangle className="w-4 h-4" />, accent: 'text-amber-600',             bg: 'bg-amber-50 border-amber-100', bar: 'amber' },
  lead:        { icon: <BarChart2 className="w-4 h-4" />,    accent: 'text-blue-600',               bg: 'bg-blue-50 border-blue-100',   bar: 'navy' },
  maintenance: { icon: <Wrench className="w-4 h-4" />,       accent: 'text-purple-600',             bg: 'bg-purple-50 border-purple-100', bar: 'navy' },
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
            <div className="mt-3 pt-3 border-t border-current border-opacity-10 animate-fade-in">
              {expandedContent}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── ContractPreviewCard ───────────────────────────────────────
interface ContractParty {
  name: string;
  initials: string;
  signed: boolean;
}

interface ContractPreviewCardProps {
  contract: {
    id: string;
    type: string;
    parties: ContractParty[];
    status: string;
    blockchainStatus?: 'mined' | 'pending' | 'not_anchored';
    createdAt: string;
  };
  onSign?: () => void;
  onDownload?: () => void;
}

const BLOCKCHAIN_CONFIG = {
  mined:        { badge: 'badge-green', label: '⛓ Mined' },
  pending:      { badge: 'badge-amber', label: '⏳ Pending' },
  not_anchored: { badge: 'badge-slate', label: 'Not anchored' },
};

export function ContractPreviewCard({ contract, onSign, onDownload }: ContractPreviewCardProps) {
  const signedCount = contract.parties.filter(p => p.signed).length;
  const needsMySignature = contract.parties.some(p => !p.signed);
  const blockchainCfg = contract.blockchainStatus ? BLOCKCHAIN_CONFIG[contract.blockchainStatus] : null;

  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="badge badge-navy capitalize">{contract.type.replace(/_/g, ' ')}</span>
            {blockchainCfg && <span className={`badge ${blockchainCfg.badge}`}>{blockchainCfg.label}</span>}
          </div>
          <p className="text-xs text-txt-faint mt-1.5">
            Created {new Date(contract.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
          </p>
        </div>
        <span className={`badge ${contract.status === 'signed' ? 'badge-green' : contract.status === 'pending' ? 'badge-amber' : 'badge-slate'} flex-shrink-0`}>
          {contract.status}
        </span>
      </div>

      {/* Parties */}
      <div className="flex items-center gap-2 mb-3">
        {contract.parties.map((party, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white ${party.signed ? '' : 'opacity-50'}`}
              style={{ background: party.signed ? 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' : '#cbd5e1' }}
              title={party.name}>
              {party.initials}
            </div>
            {party.signed && <span className="text-emerald-500 text-xs">✓</span>}
          </div>
        ))}
        <span className="text-xs text-txt-muted ml-1">
          {signedCount}/{contract.parties.length} signed
        </span>
      </div>

      {/* Progress */}
      <ProgressBar value={signedCount} max={contract.parties.length} color="teal" showLabel={false} />

      {/* Actions */}
      <div className="flex gap-2 mt-4">
        {needsMySignature && onSign && (
          <button onClick={onSign} className="btn btn-teal btn-sm flex-1 justify-center">
            <Edit className="w-3.5 h-3.5" />
            Sign now
          </button>
        )}
        {onDownload && (
          <button onClick={onDownload} aria-label="Download PDF"
            className="btn btn-secondary btn-sm btn-icon">
            <Download className="w-4 h-4" />
          </button>
        )}
        <a href={`/dashboard/contracts?id=${contract.id}`}
          className="btn btn-secondary btn-sm btn-icon" aria-label="View contract">
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    </div>
  );
}

// ── WalletSummaryCard ─────────────────────────────────────────
interface WalletSummaryCardProps {
  wallet: {
    id: string;
    balance: number;
    currency: string;
    pendingIn?: number;
    pendingOut?: number;
  };
  onTopUp?: () => void;
  onSend?: () => void;
}

export function WalletSummaryCard({ wallet, onTopUp, onSend }: WalletSummaryCardProps) {
  const CURRENCY_SYMBOLS: Record<string, string> = {
    GBP: '£', NGN: '₦', GHS: '₵', KES: 'KSh', ZAR: 'R', USD: '$',
  };
  const sym = CURRENCY_SYMBOLS[wallet.currency] ?? wallet.currency;

  return (
    <div className="card-gradient p-5 text-white rounded-2xl">
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-sm text-white/60 font-medium mb-1">Available balance</p>
          <p className="text-3xl font-bold tabular-nums" style={{ fontFamily: 'var(--font-dm-mono, monospace)' }}>
            {sym}{Number(wallet.balance).toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </p>
          <span className="badge badge-teal mt-2 text-white bg-white/15 border-transparent">{wallet.currency}</span>
        </div>
        <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
          <svg className="w-5 h-5 text-white/80" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
          </svg>
        </div>
      </div>

      {/* Pending stats */}
      {(wallet.pendingIn !== undefined || wallet.pendingOut !== undefined) && (
        <div className="grid grid-cols-2 gap-3 mb-4">
          {wallet.pendingIn !== undefined && (
            <div className="bg-white/10 rounded-xl px-3 py-2">
              <div className="flex items-center gap-1.5 mb-0.5">
                <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-300" />
                <span className="text-xs text-white/60">Pending in</span>
              </div>
              <p className="text-sm font-bold tabular-nums">{sym}{Number(wallet.pendingIn).toLocaleString()}</p>
            </div>
          )}
          {wallet.pendingOut !== undefined && (
            <div className="bg-white/10 rounded-xl px-3 py-2">
              <div className="flex items-center gap-1.5 mb-0.5">
                <ArrowUpRight className="w-3.5 h-3.5 text-red-300" />
                <span className="text-xs text-white/60">Pending out</span>
              </div>
              <p className="text-sm font-bold tabular-nums">{sym}{Number(wallet.pendingOut).toLocaleString()}</p>
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        {onTopUp && (
          <button onClick={onTopUp}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-white/15 hover:bg-white/25 rounded-xl text-sm font-semibold text-white transition-colors">
            <ArrowDownLeft className="w-4 h-4" />
            Top up
          </button>
        )}
        {onSend && (
          <button onClick={onSend}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-white/15 hover:bg-white/25 rounded-xl text-sm font-semibold text-white transition-colors">
            <Send className="w-4 h-4" />
            Send
          </button>
        )}
      </div>
    </div>
  );
}
