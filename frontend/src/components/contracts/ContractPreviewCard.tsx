'use client';
import { Download, Edit, ExternalLink } from 'lucide-react';
import { ProgressBar } from '@/components/ui/atoms';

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
  const needsSignature = contract.parties.some(p => !p.signed);
  const blockchainCfg = contract.blockchainStatus ? BLOCKCHAIN_CONFIG[contract.blockchainStatus] : null;

  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="badge badge-navy capitalize">{contract.type.replace(/_/g, ' ')}</span>
            {blockchainCfg && <span className={`badge ${blockchainCfg.badge}`}>{blockchainCfg.label}</span>}
          </div>
          <p className="text-xs text-slate-400 mt-1.5">
            {new Date(contract.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
          </p>
        </div>
        <span className={`badge flex-shrink-0 ${
          contract.status === 'signed' ? 'badge-green' :
          contract.status === 'pending' ? 'badge-amber' : 'badge-slate'
        }`}>
          {contract.status}
        </span>
      </div>

      <div className="flex items-center gap-2 mb-3 flex-wrap">
        {contract.parties.map((party, i) => (
          <div key={i} className="flex items-center gap-1">
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white ${party.signed ? '' : 'opacity-50'}`}
              style={{ background: party.signed ? 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' : '#cbd5e1' }}
              title={party.name}>
              {party.initials}
            </div>
            {party.signed && <span className="text-emerald-500 text-xs">✓</span>}
          </div>
        ))}
        <span className="text-xs text-slate-500 ml-1">{signedCount}/{contract.parties.length} signed</span>
      </div>

      <ProgressBar value={signedCount} max={contract.parties.length} color="teal" />

      <div className="flex gap-2 mt-4">
        {needsSignature && onSign && (
          <button onClick={onSign} className="btn btn-teal btn-sm flex-1 justify-center">
            <Edit className="w-3.5 h-3.5" />Sign now
          </button>
        )}
        {onDownload && (
          <button onClick={onDownload} aria-label="Download PDF" className="btn btn-secondary btn-sm btn-icon">
            <Download className="w-4 h-4" />
          </button>
        )}
        <a href={`/dashboard/contracts`} className="btn btn-secondary btn-sm btn-icon" aria-label="View contract">
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    </div>
  );
}
