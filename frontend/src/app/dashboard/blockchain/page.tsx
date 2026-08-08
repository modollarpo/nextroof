'use client';

import { useState, useEffect } from 'react';
import { Shield, Link, CheckCircle, XCircle, Clock, Upload, ExternalLink, AlertTriangle } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { api } from '@/lib/api/index';
import { SectionGuide } from '@/components/ui/index';
import { toast } from 'react-hot-toast';

interface TitleAnchor {
  id: string; propertyId: string; documentType: string; documentHash: string;
  ipfsCid: string; txHash: string; tokenId: string; blockNumber: number;
  status: 'pending' | 'submitted' | 'confirmed' | 'failed';
  anchoredAt: string; verifiedCount: number; chain: string;
}

const STATUS_CONFIG = {
  confirmed: { icon: CheckCircle, color: 'text-emerald-600', bg: 'bg-emerald-50', label: 'Confirmed' },
  submitted: { icon: Clock,       color: 'text-blue-600',    bg: 'bg-blue-50',    label: 'Pending' },
  pending:   { icon: Clock,       color: 'text-amber-600',   bg: 'bg-amber-50',   label: 'Queued' },
  failed:    { icon: XCircle,     color: 'text-red-600',     bg: 'bg-red-50',     label: 'Failed' },
};

const DOC_TYPES = [
  { value: 'title_deed',          label: 'Title Deed' },
  { value: 'coc',                 label: 'Certificate of Occupancy' },
  { value: 'governors_consent',   label: "Governor's Consent" },
  { value: 'survey_plan',         label: 'Survey Plan' },
  { value: 'building_approval',   label: 'Building Approval' },
  { value: 'indenture',           label: 'Indenture / Deed of Assignment' },
  { value: 'epc',                 label: 'EPC Certificate' },
  { value: 'full_bundle',         label: 'Full Document Bundle' },
];

export default function BlockchainPage() {
  const [anchors, setAnchors]           = useState<TitleAnchor[]>([]);
  const [verifying, setVerifying]       = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<any>(null);
  const [showAnchorModal, setShowAnchorModal] = useState(false);
  const [anchorForm, setAnchorForm]     = useState({ propertyId: '', documentType: 'title_deed', file: null as File | null });
  const [anchoring, setAnchoring]       = useState(false);
  const [loading, setLoading]           = useState(true);

  useEffect(() => { fetchAnchors(); }, []);

  const fetchAnchors = async () => {
    try {
      // In a real app, would filter by agency
      const data = await api.get('/blockchain/anchors');
      setAnchors(data.data);
    } catch { setAnchors([]); toast.error('Failed to load blockchain anchors'); } finally { setLoading(false); }
  };

  const handleVerify = async (anchorId: string) => {
    setVerifying(anchorId);
    try {
      const result = await api.post(`/blockchain/verify/${anchorId}`);
      setVerifyResult({ anchorId, ...result.data });
    } catch (e: any) {
      setVerifyResult({ anchorId, error: e.message });
    } finally { setVerifying(null); }
  };

  const handleAnchor = async () => {
    if (!anchorForm.propertyId || !anchorForm.file) return;
    setAnchoring(true);
    try {
      const fd = new FormData();
      fd.append('propertyId', anchorForm.propertyId);
      fd.append('documentType', anchorForm.documentType);
      fd.append('document', anchorForm.file);
      await api.post('/blockchain/anchor', fd);
      setShowAnchorModal(false);
      fetchAnchors();
    } finally { setAnchoring(false); }
  };

  const explorerUrl = (txHash: string, chain: string) =>
    chain === 'polygon'
      ? `https://polygonscan.com/tx/${txHash}`
      : `https://amoy.polygonscan.com/tx/${txHash}`;

  return (
    <DashboardShell title="Blockchain Title Registry" subtitle="Immutable on-chain property ownership records — Polygon network"
      actions={<button onClick={() => setShowAnchorModal(true)} className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-xl font-medium hover:bg-violet-700 transition-colors"><Link className="w-4 h-4" /> Anchor Document</button>}>
      <div className="page-container">
      <SectionGuide
        title="Blockchain document verification"
        body="Every signed tenancy agreement, deposit receipt, and compliance certificate is anchored to the Polygon blockchain. Any party can verify the document hash publicly without contacting nextroof — especially valuable in markets with higher fraud risk."
        storageKey="blockchain-intro"
      />

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Anchored', value: anchors.length, color: 'text-violet-600' },
          { label: 'Confirmed On-Chain', value: anchors.filter(a => a.status === 'confirmed').length, color: 'text-emerald-600' },
          { label: 'Avg Verifications', value: anchors.length ? Math.round(anchors.reduce((s, a) => s + a.verifiedCount, 0) / anchors.length) : 0, color: 'text-blue-600' },
          { label: 'Pending', value: anchors.filter(a => ['pending','submitted'].includes(a.status)).length, color: 'text-amber-600' },
        ].map(stat => (
          <div key={stat.label} className="bg-white border border-slate-200 rounded-2xl p-5">
            <div className={`text-3xl font-bold ${stat.color}`}>{stat.value}</div>
            <div className="text-sm text-slate-500 mt-1">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Anchors table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">Anchored Documents</h2>
        </div>
        {loading ? (
          <div className="py-16 text-center text-slate-400">Loading...</div>
        ) : anchors.length === 0 ? (
          <div className="py-16 text-center">
            <Shield className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">No documents anchored yet</p>
            <p className="text-sm text-slate-400 mt-1">Anchor a title deed to create an immutable on-chain record</p>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-slate-50 text-xs text-slate-500 uppercase tracking-wider">
              <tr>
                {['Document Type', 'Status', 'Hash', 'Token', 'Verifications', 'Anchored', 'Actions'].map(h => (
                  <th key={h} className="px-6 py-3 text-left font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {anchors.map(anchor => {
                const cfg = STATUS_CONFIG[anchor.status] ?? STATUS_CONFIG.pending;
                const Icon = cfg.icon;
                return (
                  <tr key={anchor.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      <span className="text-sm font-medium text-slate-900">
                        {DOC_TYPES.find(d => d.value === anchor.documentType)?.label ?? anchor.documentType}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${cfg.bg} ${cfg.color}`}>
                        <Icon className="w-3.5 h-3.5" /> {cfg.label}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-mono text-xs text-slate-500">
                        {anchor.documentHash.slice(0, 12)}…
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {anchor.tokenId ? (
                        <a
                          href={explorerUrl(anchor.txHash, anchor.chain)}
                          target="_blank" rel="noopener noreferrer"
                          className="flex items-center gap-1 text-xs text-violet-600 hover:underline font-mono"
                        >
                          #{anchor.tokenId} <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : <span className="text-xs text-slate-400">—</span>}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-700 font-medium">{anchor.verifiedCount}</td>
                    <td className="px-6 py-4 text-xs text-slate-500">
                      {anchor.anchoredAt ? new Date(anchor.anchoredAt).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        {anchor.status === 'confirmed' && (
                          <button
                            onClick={() => handleVerify(anchor.id)}
                            disabled={verifying === anchor.id}
                            className="px-3 py-1.5 text-xs bg-violet-50 text-violet-700 rounded-lg hover:bg-violet-100 transition-colors disabled:opacity-50"
                          >
                            {verifying === anchor.id ? 'Verifying…' : 'Verify'}
                          </button>
                        )}
                        {anchor.ipfsCid && (
                          <a
                            href={`https://gateway.pinata.cloud/ipfs/${anchor.ipfsCid}`}
                            target="_blank" rel="noopener noreferrer"
                            className="px-3 py-1.5 text-xs bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition-colors"
                          >
                            IPFS
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Verify result modal */}
      {verifyResult && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6">
            <div className={`flex items-center gap-3 mb-4 p-4 rounded-xl ${verifyResult.hashesMatch ? 'bg-emerald-50' : 'bg-red-50'}`}>
              {verifyResult.hashesMatch
                ? <CheckCircle className="w-8 h-8 text-emerald-600 flex-shrink-0" />
                : <XCircle className="w-8 h-8 text-red-600 flex-shrink-0" />}
              <div>
                <h3 className={`font-bold text-lg ${verifyResult.hashesMatch ? 'text-emerald-900' : 'text-red-900'}`}>
                  {verifyResult.hashesMatch ? 'Verification Passed' : 'Verification Failed'}
                </h3>
                <p className={`text-sm ${verifyResult.hashesMatch ? 'text-emerald-700' : 'text-red-700'}`}>
                  {verifyResult.hashesMatch ? 'Document hash matches on-chain record' : 'Hash mismatch detected'}
                </p>
              </div>
            </div>
            {verifyResult.explorerUrl && (
              <a href={verifyResult.explorerUrl} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2 text-sm text-violet-600 hover:underline mb-4">
                <ExternalLink className="w-4 h-4" /> View on Polygonscan
              </a>
            )}
            <button onClick={() => setVerifyResult(null)}
              className="w-full py-2.5 bg-slate-900 text-white rounded-xl font-medium hover:bg-slate-800 transition-colors">
              Close
            </button>
          </div>
        </div>
      )}

      {/* Anchor modal */}
      {showAnchorModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
            <h3 className="font-bold text-lg text-slate-900 mb-5">Anchor Document to Blockchain</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Property ID</label>
                <input value={anchorForm.propertyId}
                  onChange={e => setAnchorForm(f => ({ ...f, propertyId: e.target.value }))}
                  placeholder="Enter property UUID"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Document Type</label>
                <select value={anchorForm.documentType}
                  onChange={e => setAnchorForm(f => ({ ...f, documentType: e.target.value }))}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500">
                  {DOC_TYPES.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Document File</label>
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-6 cursor-pointer hover:border-violet-400 hover:bg-violet-50 transition-colors">
                  <Upload className="w-8 h-8 text-slate-400 mb-2" />
                  <span className="text-sm text-slate-500">{anchorForm.file ? anchorForm.file.name : 'Click to upload PDF'}</span>
                  <input type="file" accept=".pdf,.jpg,.png" className="hidden"
                    onChange={e => setAnchorForm(f => ({ ...f, file: e.target.files?.[0] ?? null }))} />
                </label>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-amber-700">Document hash will be permanently recorded on Polygon blockchain. This action cannot be undone.</p>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowAnchorModal(false)}
                className="flex-1 py-2.5 border border-slate-200 rounded-xl text-sm font-medium hover:bg-slate-50 transition-colors">
                Cancel
              </button>
              <button onClick={handleAnchor} disabled={anchoring || !anchorForm.propertyId || !anchorForm.file}
                className="flex-1 py-2.5 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-700 disabled:opacity-50 transition-colors">
                {anchoring ? 'Anchoring…' : 'Anchor to Blockchain'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div></DashboardShell>
  );
}

