'use client';
import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Settings, Save, BarChart3, Building } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner, Button } from '@/components/ui/index';
import { toast } from 'react-hot-toast';
import { getAdminConfig, updateAdminConfig } from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';

export default function ConfigPage() {
  const user = useAuthStore(s => s.user);
  const qc = useQueryClient();
  const isSuperAdmin = user?.role === 'super_admin';
  const { data, isLoading } = useQuery({ queryKey: ['admin-config'], queryFn: getAdminConfig });
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (data && !dirty) {
      setFlags({
        maintenanceMode: data.maintenanceMode ?? false,
        mfaRequired: data.mfaRequired ?? false,
        registrationOpen: data.registrationOpen ?? true,
      });
    }
  }, [data, dirty]);

  const updateMut = useMutation({
    mutationFn: (d: any) => updateAdminConfig(d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-config'] }); setDirty(false); toast.success('Config saved'); },
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  if (!['admin', 'super_admin'].includes(user?.role ?? '')) return <DashboardShell><div className="p-20 text-center text-slate-500">Access denied</div></DashboardShell>;

  const signups7d: any[] = data?.signups7d ?? [];
  const topAgencies: any[] = data?.topAgencies ?? [];
  const totalSignups = signups7d.reduce((sum, d) => sum + (d.count ?? 0), 0);

  const toggleFlag = (key: string) => { setFlags(f => ({ ...f, [key]: !f[key] })); setDirty(true); };

  return (
    <DashboardShell title="Platform Configuration" subtitle={isSuperAdmin ? 'System-wide settings' : 'View-only configuration'}>
      <div className="page-container space-y-6">
        {isLoading ? <Spinner /> : (
          <>
            {/* Platform flags */}
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-4 flex items-center gap-2"><Settings className="w-4 h-4 text-slate-500" /> Platform Flags</h3>
              <div className="space-y-3">
                {[
                  { key: 'registrationOpen', label: 'Open Registration', desc: 'Allow new users to sign up' },
                  { key: 'mfaRequired', label: 'Require MFA', desc: 'Enforce multi-factor authentication for all users' },
                  { key: 'maintenanceMode', label: 'Maintenance Mode', desc: 'Put the platform into maintenance mode' },
                ].map(({ key, label, desc }) => (
                  <label key={key} className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors">
                    <div className={`relative w-10 h-5 rounded-full transition-colors ${flags[key] ? 'bg-teal' : 'bg-slate-300'}`}>
                      <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${flags[key] ? 'translate-x-5' : 'translate-x-0.5'}`} />
                    </div>
                    <input type="checkbox" className="sr-only" checked={!!flags[key]} onChange={() => toggleFlag(key)} disabled={!isSuperAdmin} />
                    <div><p className="text-sm font-medium text-slate-900">{label}</p><p className="text-xs text-slate-500">{desc}</p></div>
                  </label>
                ))}
              </div>
              {isSuperAdmin && dirty && (
                <div className="flex justify-end mt-4">
                  <Button onClick={() => updateMut.mutate(flags)}><Save className="w-4 h-4 mr-1" />Save Flags</Button>
                </div>
              )}
            </div>

            {/* Signups last 7 days */}
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-slate-500" /> Signups — Last 7 Days ({totalSignups} total)</h3>
              {signups7d.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-xs text-slate-500 border-b"><th className="py-2 pr-3">Date</th><th className="py-2 pr-3 text-right">Total</th><th className="py-2 pr-3 text-right">Agents</th><th className="py-2 pr-3 text-right">Tenants</th><th className="py-2 text-right">Landlords</th></tr></thead>
                    <tbody>{signups7d.map((d: any) => (
                      <tr key={d.date} className="border-b last:border-0"><td className="py-2 pr-3 text-slate-700">{d.date}</td><td className="py-2 pr-3 text-right font-medium text-slate-900">{d.count}</td><td className="py-2 pr-3 text-right text-blue-600">{d.agents}</td><td className="py-2 pr-3 text-right text-amber-600">{d.tenants}</td><td className="py-2 text-right text-teal-600">{d.landlords}</td></tr>
                    ))}</tbody>
                  </table>
                </div>
              ) : <p className="text-sm text-slate-500 py-4 text-center">No signups in the last 7 days</p>}
            </div>

            {/* Top agencies */}
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2"><Building className="w-4 h-4 text-slate-500" /> Top Agencies by User Count</h3>
              {topAgencies.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-xs text-slate-500 border-b"><th className="py-2 pr-3">Agency</th><th className="py-2 pr-3">Plan</th><th className="py-2 text-right">Users</th></tr></thead>
                    <tbody>{topAgencies.map((a: any) => (
                      <tr key={a.id} className="border-b last:border-0"><td className="py-2 pr-3 font-medium text-slate-900">{a.name}</td><td className="py-2 pr-3"><span className="text-xs font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 capitalize">{a.plan}</span></td><td className="py-2 text-right text-slate-700">{a.user_count}</td></tr>
                    ))}</tbody>
                  </table>
                </div>
              ) : <p className="text-sm text-slate-500 py-4 text-center">No agencies found</p>}
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
