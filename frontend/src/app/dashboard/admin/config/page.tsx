'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Settings, Save } from 'lucide-react';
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
  const [form, setForm] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);

  const updateMut = useMutation({
    mutationFn: (d: any) => updateAdminConfig(d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-config'] }); setDirty(false); toast.success('Config saved'); },
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  if (!['admin', 'super_admin'].includes(user?.role ?? '')) return <DashboardShell><div className="p-20 text-center text-slate-400">Access denied</div></DashboardShell>;

  if (data && Object.keys(form).length === 0) {
    const initial: Record<string, string> = {};
    Object.entries(data).forEach(([k, v]) => { initial[k] = String(v ?? ''); });
    if (!dirty) setForm(initial);
  }

  const setVal = (key: string, val: string) => { setForm(f => ({ ...f, [key]: val })); setDirty(true); };

  const sections = [
    { key: 'general', label: 'General', fields: ['platformName', 'supportEmail', 'defaultCurrency'] },
    { key: 'limits', label: 'Limits', fields: ['maxListingsPerAgency', 'maxTeamMembers', 'maxImageUploadMb'] },
    { key: 'ai', label: 'AI & Features', fields: ['aiSuggestionsEnabled', 'automatedValuationEnabled', 'maintenanceAlertsEnabled'] },
    { key: 'maintenance', label: 'Maintenance', fields: ['maintenanceWindow', 'maintenanceMode'] },
  ];

  return (
    <DashboardShell title="Platform Configuration" subtitle={isSuperAdmin ? 'System-wide settings' : 'View-only configuration'}>
      <div className="page-container space-y-6">
        {isLoading ? <Spinner /> : (
          <>
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-2">{isSuperAdmin ? <><Settings className="w-3.5 h-3.5" /> Editable</> : <><Settings className="w-3.5 h-3.5" /> View only</>}</div>
            {sections.map(section => (
              <div key={section.key} className="card p-5">
                <h3 className="text-sm font-semibold text-slate-900 mb-4 capitalize">{section.label}</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  {section.fields.map(field => (
                    <div key={field}>
                      <label className="block text-xs font-medium text-slate-500 mb-1 capitalize">{field.replace(/([A-Z])/g, ' $1')}</label>
                      <input className="input-sm w-full" value={form[field] ?? ''} onChange={e => setVal(field, e.target.value)}
                        disabled={!isSuperAdmin}
                        placeholder={field.includes('Enabled') ? 'true / false' : field.includes('Mode') ? 'active / maintenance' : ''}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {isSuperAdmin && dirty && (
              <div className="flex justify-end">
                <Button onClick={() => updateMut.mutate(form)}><Save className="w-4 h-4 mr-1" />Save Configuration</Button>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardShell>
  );
}
