'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Brain, TrendingUp, AlertTriangle, Activity } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from 'recharts';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Tabs } from '@/components/ui/index';
import { getKikiFraudAlerts, getKikiAnalytics } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

// Default shapes while data loads — keeps charts visible on first render
const SCORE_FALLBACK = [
  { month:'Jan',avg:0 },{ month:'Feb',avg:0 },{ month:'Mar',avg:0 },
  { month:'Apr',avg:0 },{ month:'May',avg:0 },{ month:'Jun',avg:0 },
];
const DIST_FALLBACK  = [{ range:'0-20',count:0 },{ range:'21-40',count:0 },{ range:'41-60',count:0 },{ range:'61-80',count:0 },{ range:'81-100',count:0 }];
const FRAUD_FALLBACK = [{ name:'Low',value:0 },{ name:'Medium',value:0 },{ name:'High',value:0 },{ name:'Critical',value:0 }];

export default function KikiPage() {
  const [tab, setTab] = useState('overview');
  const COLORS = ['#10B981','#F59E0B','#EF4444','#DC2626'];
  const BRAND_COLORS = {
    primary: '#0E7490',
    secondary: '#14B8A6',
    accent: '#2DD4BF',
    navy: '#0B1F33',
  };

  const { data: fraudAlerts } = useQuery({
    queryKey: ['fraud-alerts'],
    queryFn: async () => {
      try { return await getKikiFraudAlerts({ status: 'open' }); }
      catch { toast.error('Failed to load fraud alerts'); return { results: [], total: 0 }; }
    },
  });

  // ── Real analytics data — replaces hardcoded arrays ──────
  const { data: analyticsData, isLoading: analyticsLoading } = useQuery({
    queryKey: ['kiki-analytics'],
    queryFn: async () => {
      try { return await getKikiAnalytics(); }
      catch { toast.error('Failed to load Kiki analytics'); return null; }
    },
    staleTime: 5 * 60_000,
  });

  const scoreData = analyticsData?.scoreHistory   ?? SCORE_FALLBACK;
  const distData  = analyticsData?.scoreDistribution ?? DIST_FALLBACK;
  const fraudDist = analyticsData?.fraudDistribution ?? FRAUD_FALLBACK;

  return (
    <DashboardShell title="Kiki AI Intelligence">
      <div className="page-container">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0B1F33] to-[#0E7490] flex items-center justify-center shadow-lg shadow-teal-900/20">
            <Brain className="w-5 h-5 text-[#2DD4BF]"/>
          </div>
          <div><h1 className="text-2xl font-extrabold text-[#0B1F33] tracking-tight">Kiki AI Dashboard</h1><p className="text-sm text-slate-500">Real-time ML insights across the platform</p></div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[
            { label:'Avg Lead Score', value:analyticsData?.avgLeadScore ?? '—', icon:TrendingUp, color:'text-[#0E7490]', bg:'bg-teal-50' },
            { label:'Open Fraud Alerts', value:fraudAlerts?.total ?? '—', icon:AlertTriangle, color:'text-red-600', bg:'bg-red-50' },
            { label:'AVM Requests (30d)', value:analyticsData?.avmRequests30d ?? '—', icon:Activity, color:'text-teal-600', bg:'bg-teal-50' },
            { label:'Leads Scored', value:analyticsData?.leadsScored ?? '—', icon:Brain, color:'text-[#8B5CF6]', bg:'bg-purple-50' },
          ].map(({ label, value, icon:Icon, color, bg }) => (
            <div key={label} className="stat-card">
              <div className="flex items-start justify-between">
                <div><p className="stat-value">{value}</p><p className="stat-label">{label}</p></div>
                <div className={`p-2.5 rounded-xl ${bg}`}><Icon className={`w-5 h-5 ${color}`}/></div>
              </div>
            </div>
          ))}
        </div>
        <Tabs tabs={[{ key:'overview',label:'Overview' },{ key:'fraud',label:'Fraud Alerts' },{ key:'scoring',label:'Lead Scoring' }]} active={tab} onChange={setTab} />
        {tab === 'overview' && (
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="card p-5">
              <h3 className="font-semibold mb-4">Lead Score Trend (6mo)</h3>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={scoreData}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9"/>
                  <XAxis dataKey="month" tick={{ fontSize:12, fill:'#94a3b8' }}/><YAxis domain={[0,100]} tick={{ fontSize:12, fill:'#94a3b8' }}/>
                  <Tooltip contentStyle={{ fontSize:13, borderRadius:12, border:'none', boxShadow:'0 10px 15px -3px rgb(0 0 0 / 0.1)' }}/>
                  <Line type="monotone" dataKey="avg" stroke="#0E7490" strokeWidth={3} dot={{ r:4, fill:'#14B8A6', strokeWidth:2, stroke:'#fff' }} activeDot={{ r:6, strokeWidth:0 }}/>
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="card p-5">
              <h3 className="font-semibold mb-4">Fraud Score Distribution</h3>
              <div className="flex items-center gap-4">
                <ResponsiveContainer width="50%" height={180}>
                  <PieChart><Pie data={fraudDist} innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                    {fraudDist.map((_: any, i: number) => <Cell key={i} fill={COLORS[i]}/>)}</Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2 flex-1">
                  {fraudDist.map((d: any, i: number) => (
                    <div key={d.name} className="flex items-center gap-2 text-sm">
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ background:COLORS[i] }}/>
                      <span className="text-slate-600 flex-1">{d.name}</span>
                      <span className="font-semibold">{d.value}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
        {tab === 'fraud' && (
          <div className="table-container">
            <table className="table">
              <thead><tr><th>Entity</th><th>Score</th><th>Signals</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                {(fraudAlerts?.results ?? []).length ? (fraudAlerts?.results ?? []).map((a: any) => (
                  <tr key={a.id}>
                    <td><p className="font-mono text-xs">{a.entityId?.slice(0,8)}…</p><p className="text-xs text-slate-500 capitalize">{a.entityType}</p></td>
                    <td><div className="flex items-center gap-2"><div className="w-16 h-2 bg-slate-100 rounded-full"><div className="h-full rounded-full" style={{ width:`${a.fraudScore*100}%`, background:a.fraudScore>.7?'#ef4444':a.fraudScore>.3?'#f59e0b':'#22c55e' }}/></div><span className="text-sm font-semibold">{(a.fraudScore*100).toFixed(0)}%</span></div></td>
                    <td className="text-xs text-slate-500">{Object.keys(a.signals??{}).join(', ')}</td>
                    <td><Badge color={a.status==='open'?'red':'green'}>{a.status}</Badge></td>
                    <td className="text-sm text-slate-500">{new Date(a.createdAt).toLocaleDateString('en-GB')}</td>
                  </tr>
                )) : <tr><td colSpan={5} className="text-center text-slate-500 py-10">No open fraud alerts </td></tr>}
              </tbody>
            </table>
          </div>
        )}
        {tab === 'scoring' && (
          <div className="card p-5">
            <h3 className="font-semibold mb-4">Lead Score Distribution</h3>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={distData}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9"/>
                <XAxis dataKey="range" tick={{ fontSize:12, fill:'#94a3b8' }}/><YAxis tick={{ fontSize:12, fill:'#94a3b8' }}/>
                <Tooltip contentStyle={{ fontSize:13, borderRadius:8 }}/>
                <Bar dataKey="count" fill="#3b82f6" radius={[4,4,0,0]}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
