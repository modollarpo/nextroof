'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Mail, Send, Inbox, Star, Clock, Search, Plus, Paperclip,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Spinner, Modal, Input } from '@/components/ui/index';
import { getEmailThreads, getEmailStats, sendEmail, getEmailTemplates, createEmailTemplate } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function EmailPage() {
  const [tab, setTab] = useState<'inbox' | 'sent' | 'templates'>('inbox');
  const [selectedThread, setSelectedThread] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [templateName, setTemplateName] = useState('');
  const [templateCategory, setTemplateCategory] = useState('general');
  const [templateOpen, setTemplateOpen] = useState(false);
  const [search, setSearch] = useState('');

  const { data: stats, isLoading: statsLoading, error: statsError } = useQuery({
    queryKey: ['email-stats'],
    queryFn: getEmailStats,
    staleTime: 60_000,
  });

  const { data: templates, isLoading: templatesLoading } = useQuery({
    queryKey: ['email-templates'],
    queryFn: getEmailTemplates,
    staleTime: 30_000,
    enabled: tab === 'templates',
  });

  const { data: threadsData, isLoading: threadsLoading } = useQuery({
    queryKey: ['email-threads', tab],
    queryFn: () => getEmailThreads({ folder: tab, search, limit: 50 }),
    staleTime: 30_000,
  });

  const threads = threadsData?.threads ?? [];

  if (statsError) return <DashboardShell><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-400 mt-1">{(statsError as any)?.message || 'Please try again'}</p></div></DashboardShell>;

  return (
    <DashboardShell title="Email" subtitle="Gmail, Outlook, and IMAP integration">
      <div className="page-container section-gap">

        {/* Stats */}
        <div className="stat-grid">
          {statsLoading ? (
            [...Array(4)].map((_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)
          ) : (
            <>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                    <Inbox className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.totalThreads ?? 0}</p>
                    <p className="stat-label">Total Threads</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.unread ?? 0}</p>
                    <p className="stat-label">Unread</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                    <Send className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.sent ?? 0}</p>
                    <p className="stat-label">Sent</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                    <Star className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.templates ?? 0}</p>
                    <p className="stat-label">Templates</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Compose button */}
        <div className="flex justify-end">
          <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setComposeOpen(true)}>
            Compose
          </Button>
        </div>

        <Tabs
          tabs={[
            { key: 'inbox', label: 'Inbox', count: threads.length },
            { key: 'sent', label: 'Sent' },
            { key: 'templates', label: 'Templates' },
          ]}
          active={tab}
          onChange={(k) => setTab(k as any)}
        />

        {/* Threads list */}
        {tab !== 'templates' && (
          <div className="section-gap">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input className="input pl-9" placeholder="Search emails…" value={search} onChange={e => setSearch(e.target.value)} />
            </div>

            {threadsLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : threads.length === 0 ? (
              <EmptyState icon={<Mail className="w-6 h-6" />} title="No emails" description="Connect your email provider to start syncing messages" />
            ) : (
              <div className="space-y-2">
                {threads.map((thread: any) => (
                  <div key={thread.id}
                    className={`card p-4 cursor-pointer hover:shadow-md transition-all ${!thread.read ? 'border-l-4 border-l-teal-500' : ''}`}
                    onClick={() => setSelectedThread(thread.id)}>
                    <div className="flex items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className={`text-sm ${!thread.read ? 'font-bold text-slate-900' : 'font-medium text-slate-700'}`}>{thread.subject}</p>
                          {thread.category && <Badge color="slate">{thread.category}</Badge>}
                        </div>
                        <p className="text-xs text-slate-500 mt-1 truncate">{thread.preview}</p>
                        <p className="text-xs text-slate-400 mt-1">{thread.from} · {thread.date}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {thread.hasAttachments && <Paperclip className="w-3.5 h-3.5 text-slate-400" />}
                        {!thread.read && <div className="w-2 h-2 rounded-full bg-teal-500" />}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Templates tab */}
        {tab === 'templates' && (
          <div className="section-gap">
            <div className="flex justify-end">
              <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setTemplateOpen(true)}>New Template</Button>
            </div>
            {templatesLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : !templates?.length ? (
              <EmptyState icon={<Mail className="w-6 h-6" />} title="No templates yet"
                description="Create reusable email templates for common responses"
                action={{ label: 'Create Template', onClick: () => setTemplateOpen(true) }} />
            ) : (
              <div className="space-y-3">
                {templates.map((t: any) => (
                  <div key={t.id} className="card p-4 hover:shadow-md transition-all">
                    <div className="flex items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm">{t.name}</p>
                          <Badge color="blue">{t.category}</Badge>
                        </div>
                        <p className="text-sm text-slate-700 mt-1">{t.subject}</p>
                        <p className="text-xs text-slate-400 mt-1">Used {t.usageCount ?? 0} times · Updated {new Date(t.updatedAt).toLocaleDateString()}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Template modal */}
        <Modal open={templateOpen} onClose={() => setTemplateOpen(false)} title="New Email Template" size="md">
          <div className="space-y-4">
            <Input label="Name" placeholder="e.g. Viewing Confirmation" value={templateName} onChange={e => setTemplateName(e.target.value)} />
            <Input label="Subject" placeholder="Template subject" value={composeSubject} onChange={e => setComposeSubject(e.target.value)} />
            <select className="input appearance-none" value={templateCategory} onChange={e => setTemplateCategory(e.target.value)}>
              {['lead', 'viewing', 'offer', 'maintenance', 'compliance', 'marketing', 'general'].map(c => (
                <option key={c} value={c} className="capitalize">{c}</option>
              ))}
            </select>
            <div>
              <label className="label">Body</label>
              <textarea className="textarea h-32" placeholder="Template body…" value={composeBody} onChange={e => setComposeBody(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setTemplateOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={() => {
                createEmailTemplate({ name: templateName, subject: composeSubject, body: composeBody, category: templateCategory })
                  .then(() => { toast.success('Template created'); setTemplateOpen(false); setTemplateName(''); setComposeSubject(''); setComposeBody(''); })
                  .catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || 'Operation failed'); });
              }}>Create</Button>
            </div>
          </div>
        </Modal>

        {/* Compose modal */}
        <Modal open={composeOpen} onClose={() => setComposeOpen(false)} title="Compose Email" size="lg">
          <div className="space-y-4">
            <Input label="To" placeholder="recipient@example.com" value={composeTo} onChange={e => setComposeTo(e.target.value)} />
            <Input label="Subject" placeholder="Email subject" value={composeSubject} onChange={e => setComposeSubject(e.target.value)} />
            <div>
              <label className="label">Body</label>
              <textarea className="textarea h-40" placeholder="Write your email…" value={composeBody} onChange={e => setComposeBody(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setComposeOpen(false)}>Cancel</Button>
              <Button variant="primary" leftIcon={<Send className="w-4 h-4" />}
                onClick={() => {
                  sendEmail({ to: [composeTo], subject: composeSubject, body: composeBody })
                    .then(() => { toast.success('Email sent'); setComposeOpen(false); setComposeTo(''); setComposeSubject(''); setComposeBody(''); })
                    .catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || 'Operation failed'); });
                }}>
                Send
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    </DashboardShell>
  );
}
