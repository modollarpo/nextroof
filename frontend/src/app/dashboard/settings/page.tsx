'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { Shield, Key, Bell, ArrowRight } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Tabs, Button, Input } from '@/components/ui/index';
import { useAuthStore } from '@/stores/auth.store';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';
import { getUserCurrency, CURRENCY_SYMBOLS } from '@/lib/currency';

export default function SettingsPage() {
  const user = useAuthStore(s => s.user);
  const [tab, setTab] = useState('profile');
  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [currency, setCurrency] = useState(getUserCurrency(user?.regionCode, user?.preferences));

  const updateProfile = useMutation({
    mutationFn: async (d: any) => { await api.patch('/auth/profile', d); },
    onSuccess: () => toast.success('Profile updated'),
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Update failed'),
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
              <Input label="Phone" value={phone} onChange={e => setPhone(e.target.value)} />
            </div>
            <Button variant="primary" onClick={() => updateProfile.mutate({ firstName, lastName, phone })} loading={updateProfile.isPending}>Save Changes</Button>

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
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center flex-shrink-0">
                  <Shield className="w-5 h-5 text-teal-600" />
                </div>
                <div>
                  <h3 className="font-semibold">Password, MFA & sessions</h3>
                  <p className="text-sm text-slate-500 mt-0.5">Change your password, enable two-factor authentication and manage active sessions.</p>
                </div>
              </div>
            </div>
            <Link href="/dashboard/settings/security" className="btn-teal w-full justify-center gap-2">
              Open Security Center <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
        {tab === 'notifications' && (
          <div className="card p-6 space-y-6">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center flex-shrink-0">
                <Bell className="w-5 h-5 text-teal-600" />
              </div>
              <div>
                <h3 className="font-semibold">Notification preferences</h3>
                <p className="text-sm text-slate-500 mt-0.5">Control which emails and alerts you receive, and read your full notification history.</p>
              </div>
            </div>
            <Link href="/dashboard/notifications" className="btn-teal w-full justify-center gap-2">
              Open Notification Centre <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
        {tab === 'api' && (
          <div className="card p-6 space-y-6">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center flex-shrink-0">
                <Key className="w-5 h-5 text-teal-600" />
              </div>
              <div>
                <h3 className="font-semibold">API keys & webhooks</h3>
                <p className="text-sm text-slate-500 mt-0.5">Generate scoped API keys, view usage and configure webhook endpoints for programmatic access.</p>
              </div>
            </div>
            <Link href="/dashboard/public-api" className="btn-teal w-full justify-center gap-2">
              Manage API Keys <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
