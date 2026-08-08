'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Shield, Key } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Tabs, Button, Input, Alert } from '@/components/ui/index';
import { useAuthStore } from '@/stores/auth.store';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';
import { getUserCurrency, CURRENCY_SYMBOLS } from '@/lib/currency';

export default function SettingsPage() {
  const user = useAuthStore(s => s.user);
  const [tab, setTab] = useState('profile');
  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [currency, setCurrency] = useState(getUserCurrency(user?.regionCode, user?.preferences));

  const updateProfile = useMutation({
    mutationFn: async (d: any) => { await (api as any).patch('/auth/me', d); },
    onSuccess: () => toast.success('Profile updated'),
    onError: () => toast.error('Update failed'),
  });

  const updateCurrency = useMutation({
    mutationFn: async (newCurrency: string) => { await api.patch('/auth/preferences', { currency: newCurrency }); },
    onSuccess: () => toast.success('Currency preference updated'),
    onError: () => toast.error('Failed to update currency'),
  });

  return (
    <DashboardShell title="Settings">
      <div className="page-container max-w-3xl">
        <Tabs tabs={[{ key:'profile',label:'Profile' },{ key:'security',label:'Security' },{ key:'notifications',label:'Notifications' },{ key:'api',label:'API Keys' }]} active={tab} onChange={setTab} />
        {tab === 'profile' && (
          <div className="card p-6 space-y-5">
            <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
              <div className="w-16 h-16 rounded-full bg-blue-100 text-blue-700 text-xl font-bold flex items-center justify-center">{user?.firstName?.[0]}{user?.lastName?.[0]}</div>
              <div><p className="font-semibold">{user?.firstName} {user?.lastName}</p><p className="text-sm text-slate-500">{user?.email}</p><p className="text-xs text-blue-600 capitalize mt-0.5">{user?.role}</p></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input label="First Name" value={firstName} onChange={e => setFirstName(e.target.value)} />
              <Input label="Last Name" value={lastName} onChange={e => setLastName(e.target.value)} />
            </div>
            <Button variant="primary" onClick={() => updateProfile.mutate({ firstName, lastName })} loading={updateProfile.isPending}>Save Changes</Button>

            <div className="mt-6 pt-4 border-t border-slate-100">
              <p className="text-sm font-semibold text-slate-700 mb-2">Currency</p>
              <div className="flex items-center gap-3">
                <select
                  className="input w-32"
                  value={currency}
                  onChange={e => { setCurrency(e.target.value); updateCurrency.mutate(e.target.value); }}
                >
                  {Object.entries(CURRENCY_SYMBOLS).map(([code, symbol]) => (
                    <option key={code} value={code}>{symbol} {code}</option>
                  ))}
                </select>
                <span className="text-xs text-slate-500">Display currency for prices</span>
              </div>
            </div>
          </div>
        )}
        {tab === 'security' && (
          <div className="card p-6 space-y-6">
            <div>
              <h3 className="font-semibold mb-3">Change Password</h3>
              <div className="space-y-3"><Input label="Current Password" type="password" /><Input label="New Password" type="password" /><Input label="Confirm" type="password" /><Button variant="primary">Update Password</Button></div>
            </div>
            <div className="border-t border-slate-100 pt-5">
              <h3 className="font-semibold mb-3">Two-Factor Authentication</h3>
              <Button variant="secondary"><Shield className="w-4 h-4 mr-2"/>Enable MFA</Button>
            </div>
          </div>
        )}
        {tab === 'notifications' && (
          <div className="card p-6 space-y-3">
            {['New lead assigned','Viewing reminders','Offer received','Rent overdue','Contract signed','Fraud alert','Weekly digest'].map((label, i) => (
              <div key={label} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                <p className="text-sm font-medium text-slate-900">{label}</p>
                <div className={`w-10 h-5 rounded-full transition-colors relative cursor-pointer ${i < 6 ? 'bg-blue-600' : 'bg-slate-200'}`}>
                  <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${i < 6 ? 'translate-x-5' : ''}`}/>
                </div>
              </div>
            ))}
          </div>
        )}
        {tab === 'api' && (
          <div className="card p-6 space-y-4">
            <Alert variant="info">API keys provide programmatic access. Never expose them in client-side code.</Alert>
            <Button variant="secondary"><Key className="w-4 h-4 mr-2"/>Generate API Key</Button>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
