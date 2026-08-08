'use client';

import { useState } from 'react';
import { TrendingDown, AlertTriangle, CheckCircle, Clock, RefreshCw, ChevronRight, Wifi } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { SectionGuide } from '@/components/ui/index';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

interface RiskAssessment {
  assessmentId: string; tenancyId: string; riskLevel: 'low' | 'medium' | 'high' | 'critical';
  probability30d: number; probability60d: number; probability90d: number;
  compositeScore: number; signals: any[]; recommendedAction: string;
  actionDeadline: string; agentMessage: string;
}

const RISK_CONFIG = {
  critical: { color: 'text-red-700',    bg: 'bg-red-50',     border: 'border-red-200',   dot: 'bg-red-500' },
  high:     { color: 'text-orange-700', bg: 'bg-orange-50',  border: 'border-orange-200',dot: 'bg-orange-500' },
  medium:   { color: 'text-amber-700',  bg: 'bg-amber-50',   border: 'border-amber-200', dot: 'bg-amber-500' },
  low:      { color: 'text-emerald-700',bg: 'bg-emerald-50', border: 'border-emerald-200',dot: 'bg-emerald-500' },
};

export default function ArrearsPage() {
  const [tenancyId, setTenancyId]       = useState('');
  const [assessment, setAssessment]     = useState<RiskAssessment | null>(null);
  const [loading, setLoading]           = useState(false);
  const [obStatus, setObStatus]         = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [selectedSignal, setSelectedSignal] = useState<any | null>(null);

  const assess = async () => {
    if (!tenancyId.trim()) return;
    setLoading(true);
    try {
      const { data } = await api.get('/arrears/tenancy/' + tenancyId + '/assessment');
      setAssessment(data);
    } catch { setAssessment(null); toast.error('Failed to load assessment'); } finally { setLoading(false); }
  };

  const connectOpenBanking = async () => {
    setObStatus('connecting');
    const { data: { consentUrl } } = await api.post('/arrears/open-banking/initiate', { tenancyId, provider: 'truelayer' });
    window.open(consentUrl, '_blank');
    setObStatus('connected');
  };

  const cfg = assessment ? RISK_CONFIG[assessment.riskLevel] : null;
  return (
    <DashboardShell title="Predictive Arrears Engine" subtitle="AI-powered rent default prediction — up to 90 days early warning">
      <div className="page-container">
      
      <SectionGuide
        title="About Kiki arrears prediction"
        body="Kiki AI monitors payment patterns, open banking signals, and tenancy data to flag tenants at risk up to 30 days before a missed payment. An 'At Risk' flag means contact the tenant now — not after payment is missed."
        storageKey="arrears-intro"
      />

      {/* Search */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 mb-6">
        <label className="block text-sm font-medium text-slate-700 mb-2">Tenancy ID</label>
        <div className="flex gap-3">
          <input
            value={tenancyId} onChange={e => setTenancyId(e.target.value)}
            placeholder="Enter tenancy UUID…"
            className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
            onKeyDown={e => e.key === 'Enter' && assess()}
          />
          <button onClick={assess} disabled={loading}
            className="px-5 py-2.5 bg-orange-600 text-white rounded-xl font-medium hover:bg-orange-700 disabled:opacity-50 transition-colors flex items-center gap-2">
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : null}
            {loading ? 'Analysing…' : 'Assess Risk'}
          </button>
        </div>
      </div>

      {assessment && cfg && (
        <>
          {/* Risk summary card */}
          <div className={`${cfg.bg} ${cfg.border} border rounded-2xl p-6 mb-6`}>
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <div className={`w-3 h-3 rounded-full ${cfg.dot} animate-pulse`} />
                  <span className={`font-bold text-xl uppercase tracking-wide ${cfg.color}`}>
                    {assessment.riskLevel} Risk
                  </span>
                </div>
                <p className={`text-sm ${cfg.color} opacity-80 max-w-lg`}>{assessment.agentMessage}</p>
              </div>
              <div className={`text-4xl font-black ${cfg.color}`}>
                {Math.round(assessment.compositeScore * 100)}
                <span className="text-xl font-normal">/100</span>
              </div>
            </div>

            {/* Probability bars */}
            <div className="mt-5 grid grid-cols-3 gap-4">
              {[
                { label: '30 days', value: assessment.probability30d },
                { label: '60 days', value: assessment.probability60d },
                { label: '90 days', value: assessment.probability90d },
              ].map(p => (
                <div key={p.label}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className={`font-medium ${cfg.color}`}>{p.label}</span>
                    <span className={`font-bold ${cfg.color}`}>{Math.round(p.value * 100)}%</span>
                  </div>
                  <div className="h-2 bg-white/60 rounded-full overflow-hidden">
                    <div className={`h-full ${cfg.dot} rounded-full transition-all`} style={{ width: `${p.value * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>

            {/* Action */}
            <div className="mt-5 p-4 bg-white/70 rounded-xl flex items-start gap-3">
              <AlertTriangle className={`w-5 h-5 ${cfg.color} flex-shrink-0 mt-0.5`} />
              <div>
                <p className="text-sm font-semibold text-slate-900">Recommended Action</p>
                <p className="text-sm text-slate-700 mt-0.5">{assessment.recommendedAction}</p>
                {assessment.actionDeadline && (
                  <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Deadline: {new Date(assessment.actionDeadline).toLocaleDateString()}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Risk signals */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden mb-6">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Risk Signals</h2>
              <span className="text-sm text-slate-500">{assessment.signals.length} signals detected</span>
            </div>
            <div className="divide-y divide-slate-100">
              {assessment.signals.map((signal, i) => (
                <button key={i} onClick={() => setSelectedSignal(selectedSignal?.type === signal.type ? null : signal)}
                  className="w-full px-6 py-4 text-left hover:bg-slate-50 transition-colors flex items-center gap-4">
                  <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-slate-700">{Math.round(signal.score * 100)}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900">{signal.label}</p>
                    <p className="text-xs text-slate-500 truncate">{signal.detail}</p>
                  </div>
                  {/* Score bar */}
                  <div className="w-32 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${signal.score > 0.7 ? 'bg-red-500' : signal.score > 0.4 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                      style={{ width: `${signal.score * 100}%` }} />
                  </div>
                  <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${selectedSignal?.type === signal.type ? 'rotate-90' : ''}`} />
                </button>
              ))}
            </div>
          </div>

          {/* Open Banking */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Wifi className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900">Open Banking — Enhanced Signals</h3>
                  <p className="text-sm text-slate-500 mt-0.5">Connect tenant&apos;s bank to analyse income stability, spending patterns, and rent-to-income ratio</p>
                  {!assessment.signals.some(s => s.type === 'income_stability') && (
                    <p className="text-xs text-amber-600 mt-1 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> Income signals unavailable — connect Open Banking for higher accuracy
                    </p>
                  )}
                </div>
              </div>
              {obStatus === 'connected'
                ? <span className="flex items-center gap-1.5 text-sm text-emerald-600 font-medium"><CheckCircle className="w-4 h-4" /> Connected</span>
                : <button onClick={connectOpenBanking} disabled={obStatus === 'connecting'}
                    className="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors">
                    {obStatus === 'connecting' ? 'Connecting…' : 'Connect TrueLayer'}
                  </button>
              }
            </div>
          </div>
        </>
      )}
    </div></DashboardShell>
  );
}
