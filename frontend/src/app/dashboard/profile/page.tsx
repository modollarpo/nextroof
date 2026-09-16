'use client';

import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import Image from 'next/image';
import { User, Mail, Phone, MapPin, Camera, Save, Loader2, Shield, Bell } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { useAuthStore } from '@/stores/auth.store';
import { api, uploadAvatar } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function ProfilePage() {
  const user = useAuthStore(s => s.user);
  const setUser = useAuthStore(s => s.setUser);
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(user?.avatarUrl);
  const [form, setForm] = useState({
    firstName: user?.firstName ?? '', lastName: user?.lastName ?? '',
    phone: (user as any)?.phone ?? '', bio: '', city: '', country: 'United Kingdom',
  });
  const [tab, setTab] = useState<'personal' | 'notifications' | 'security'>('personal');

  useEffect(() => {
    if (!user) return;
    setAvatarUrl(prev => prev ?? user.avatarUrl ?? undefined);
    setForm(f => ({
      firstName:  (f.firstName  || user.firstName)  ?? '',
      lastName:   (f.lastName   || user.lastName)   ?? '',
      phone:      (f.phone      || (user as any)?.phone) ?? '',
      bio:        (f.bio        || ''),
      city:       (f.city       || ''),
      country:    (f.country    || 'United Kingdom'),
    }));
  }, [user]);

  const save = useMutation({
    mutationFn: () => api.patch('/auth/profile', form),
    onSuccess: () => toast.success('Profile updated'),
    onError: () => toast.error('Failed to update profile'),
  });

  const avatarUpload = useMutation({
    mutationFn: (file: File) => uploadAvatar(file),
    onSuccess: (data) => {
      setAvatarUrl(data.url);
      if (user) setUser({ ...user, avatarUrl: data.url });
      qc.setQueryData(['profile'], (old: any) => old ? { ...old, avatarUrl: data.url } : old);
      toast.success('Profile picture updated');
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Failed to upload picture'),
  });

  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const changePassword = useMutation({
    mutationFn: () => api.post('/auth/change-password', { currentPassword: pw.currentPassword, newPassword: pw.newPassword }),
    onSuccess: () => {
      toast.success('Password updated');
      setPw({ currentPassword: '', newPassword: '', confirmPassword: '' });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Failed to update password'),
  });

  return (
    <DashboardShell title="My Profile" subtitle="Manage your account details and preferences">
      <div className="page-container max-w-3xl">
        {/* Avatar & name header */}
        <div className="card p-6 mb-6 flex items-center gap-5">
          <div className="relative">
            {avatarUrl ? (
              <Image src={avatarUrl} alt="Profile" width={80} height={80} className="w-20 h-20 rounded-2xl object-cover" unoptimized />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-navy to-teal-600 flex items-center justify-center text-white text-2xl font-extrabold">
                {(form.firstName[0] ?? user?.email?.[0] ?? 'U').toUpperCase()}
              </div>
            )}
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) avatarUpload.mutate(f); e.target.value = ''; }} />
            <button
              className="absolute -bottom-1 -right-1 w-7 h-7 bg-white border-2 border-slate-200 rounded-lg flex items-center justify-center hover:bg-slate-50 disabled:opacity-60"
              onClick={() => fileInputRef.current?.click()}
              disabled={avatarUpload.isPending}
              title="Change profile picture"
            >
              {avatarUpload.isPending ? <Loader2 className="w-3.5 h-3.5 text-slate-500 animate-spin" /> : <Camera className="w-3.5 h-3.5 text-slate-500" />}
            </button>
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">{form.firstName} {form.lastName}</h2>
            <p className="text-sm text-slate-500">{user?.email}</p>
            <span className="badge badge-teal mt-1">{user?.role?.replace(/_/g, ' ')}</span>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6">
          {[['personal', User, 'Personal'], ['notifications', Bell, 'Notifications'], ['security', Shield, 'Security']].map(([id, Icon, label]: any) => (
            <button key={id} onClick={() => setTab(id)} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab === id ? 'bg-navy text-white' : 'text-slate-500 hover:bg-slate-100'}`}>
              <Icon className="w-4 h-4" />{label}
            </button>
          ))}
        </div>

        {tab === 'personal' && (
          <div className="card p-6 space-y-5">
            <div className="grid grid-cols-2 gap-5">
              {[['firstName', 'First name', 'text', User], ['lastName', 'Last name', 'text', User], ['phone', 'Phone number', 'tel', Phone], ['city', 'City', 'text', MapPin]].map(([k, l, t, Icon]: any) => (
                <div key={k}>
                  <label className="label">{l}</label>
                  <div className="relative">
                    <Icon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input type={t} className="input w-full pl-9" value={(form as any)[k]} onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))} />
                  </div>
                </div>
              ))}
            </div>
            <div>
              <label className="label">Bio</label>
              <textarea className="input w-full min-h-[100px] resize-none" placeholder="A brief professional bio..." value={form.bio} onChange={e => setForm(f => ({ ...f, bio: e.target.value }))} />
            </div>
            <div className="flex justify-end">
              <button onClick={() => save.mutate()} disabled={save.isPending} className="btn-teal gap-2">
                {save.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}Save Changes
              </button>
            </div>
          </div>
        )}

        {tab === 'notifications' && (
          <div className="card p-6 space-y-4">
            {[['Rent reminders', 'Get notified when rent is due or overdue'], ['Maintenance updates', 'Status changes on maintenance requests'], ['New leads', 'When a new lead enquires about your properties'], ['Viewing confirmations', 'When viewings are confirmed or cancelled'], ['Document signatures', 'When documents are signed by all parties'], ['Arrears alerts', 'When a tenancy enters arrears']].map(([title, desc]) => (
              <div key={title as string} className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0">
                <div><p className="font-semibold text-sm text-slate-900">{title as string}</p><p className="text-xs text-slate-500">{desc as string}</p></div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" defaultChecked className="sr-only peer" />
                  <div className="w-10 h-6 bg-slate-200 peer-focus:ring-2 peer-focus:ring-teal-400 rounded-full peer peer-checked:bg-teal-600 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-4" />
                </label>
              </div>
            ))}
          </div>
        )}

        {tab === 'security' && (
          <div className="card p-6 space-y-5">
            <div>
              <h3 className="font-bold text-slate-900 mb-4">Change Password</h3>
              <div className="mb-4"><label htmlFor="current-password" className="label">Current password</label><input id="current-password" type="password" className="input w-full" autoComplete="current-password" value={pw.currentPassword} onChange={e => setPw(p => ({ ...p, currentPassword: e.target.value }))} /></div>
              <div className="mb-4"><label htmlFor="new-password" className="label">New password</label><input id="new-password" type="password" className="input w-full" autoComplete="new-password" value={pw.newPassword} onChange={e => setPw(p => ({ ...p, newPassword: e.target.value }))} /></div>
              <div className="mb-4"><label htmlFor="confirm-password" className="label">Confirm new password</label><input id="confirm-password" type="password" className="input w-full" autoComplete="new-password" value={pw.confirmPassword} onChange={e => setPw(p => ({ ...p, confirmPassword: e.target.value }))} /></div>
              <button
                onClick={() => {
                  if (!pw.currentPassword || !pw.newPassword) return toast.error('Fill in all password fields');
                  if (pw.newPassword !== pw.confirmPassword) return toast.error('New passwords do not match');
                  changePassword.mutate();
                }}
                disabled={changePassword.isPending}
                className="btn-teal gap-2"
              >
                {changePassword.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : null}Update Password
              </button>
            </div>
            <div className="pt-5 border-t border-slate-200">
              <h3 className="font-bold text-slate-900 mb-2">Two-factor authentication</h3>
              <p className="text-sm text-slate-500 mb-3">Add an extra layer of security to your account.</p>
              <Link href="/dashboard/settings/security" className="btn-secondary gap-2"><Shield className="w-4 h-4" />Enable 2FA</Link>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
