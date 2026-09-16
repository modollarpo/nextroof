'use client';
import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bot, Send, Plus, Trash2, MessageSquare, User, X, Clock, CheckCircle, Home, Loader2, ChevronLeft } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Badge, EmptyState, Modal, Spinner, Input, Select, StatCard } from '@/components/ui/index';
import { createChatSession, listChatSessions, getChatSession, deleteChatSession, closeChatSession, reopenChatSession, sendChatMessage, getChatHistory, getChatStats } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function KikiChatPage() {
  const qc = useQueryClient();
  const [activeSession, setActiveSession] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [tenantId, setTenantId] = useState('');
  const [tenancyId, setTenancyId] = useState('');
  const [role, setRole] = useState('agent');
  const [page, setPage] = useState(1);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: sessionsData, isLoading: sessionsLoading } = useQuery({
    queryKey: ['kiki-chat-sessions', page],
    queryFn: () => listChatSessions({ page, limit: 30 }),
    staleTime: 10_000,
  });

  const { data: stats } = useQuery({
    queryKey: ['kiki-chat-stats'],
    queryFn: getChatStats,
    staleTime: 60_000,
  });

  const { data: session } = useQuery({
    queryKey: ['kiki-chat-session', activeSession],
    queryFn: () => getChatSession(activeSession!),
    enabled: !!activeSession,
    staleTime: 5_000,
  });

  const { data: history, isLoading: historyLoading } = useQuery({
    queryKey: ['kiki-chat-history', activeSession],
    queryFn: () => getChatHistory(activeSession!),
    enabled: !!activeSession,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (Array.isArray(data) && data.length > 0 && data[data.length - 1]?.role === 'user') return 2000;
      return false;
    },
  });

  const messages: any[] = Array.isArray(history) ? history : [];
  const sessions: any[] = sessionsData?.results ?? [];

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length]);

  const createMut = useMutation({
    mutationFn: () => createChatSession({ tenantId: tenantId || undefined, tenancyId: tenancyId || undefined, role }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['kiki-chat-sessions'] });
      qc.invalidateQueries({ queryKey: ['kiki-chat-stats'] });
      setActiveSession(data.id);
      setCreateOpen(false);
      toast.success('Session created');
    },
    onError: () => toast.error('Failed to create session'),
  });

  const sendMut = useMutation({
    mutationFn: () => sendChatMessage(activeSession!, input),
    onSuccess: () => {
      setInput('');
      qc.invalidateQueries({ queryKey: ['kiki-chat-history', activeSession] });
      qc.invalidateQueries({ queryKey: ['kiki-chat-session', activeSession] });
      qc.invalidateQueries({ queryKey: ['kiki-chat-sessions'] });
    },
    onError: () => toast.error('Failed to send message'),
  });

  const closeMut = useMutation({
    mutationFn: () => closeChatSession(activeSession!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kiki-chat-sessions'] });
      qc.invalidateQueries({ queryKey: ['kiki-chat-stats'] });
      setActiveSession(null);
      toast.success('Session closed');
    },
  });

  const reopenMut = useMutation({
    mutationFn: () => reopenChatSession(activeSession!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kiki-chat-sessions'] });
      qc.invalidateQueries({ queryKey: ['kiki-chat-stats'] });
      toast.success('Session reopened');
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteChatSession(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kiki-chat-sessions'] });
      qc.invalidateQueries({ queryKey: ['kiki-chat-stats'] });
      if (activeSession && !sessions.find((s: any) => s.id === activeSession)) setActiveSession(null);
      toast.success('Session deleted');
    },
  });

  function handleSend() {
    if (!input.trim() || !activeSession || sendMut.isPending) return;
    sendMut.mutate();
  }

  return (
    <DashboardShell title="Kiki AI Chat" subtitle="Intelligent tenant & property assistant">
      <div className="flex gap-4">
        {/* Session sidebar */}
        <div className="flex-shrink-0 flex flex-col bg-white rounded-lg border border-slate-200 overflow-hidden w-64 sm:w-80">
          <div className="p-3 border-b border-slate-100 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-700">
              Sessions {stats ? `(${stats.active})` : ''}
            </span>
            <button onClick={() => setCreateOpen(true)} className="p-1.5 rounded text-slate-500 hover:text-blue-500 hover:bg-blue-50 transition-colors" title="New session">
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            {sessionsLoading ? <Spinner className="my-8" /> : sessions.length === 0 ? (
              <div className="text-center text-xs text-slate-500 py-8">No sessions yet</div>
            ) : sessions.map((s: any) => (
              <button
                key={s.id}
                onClick={() => setActiveSession(s.id)}
                className={`w-full text-left p-3 border-b border-slate-50 hover:bg-slate-50 transition-colors ${activeSession === s.id ? 'bg-blue-50 border-l-2 border-l-blue-500' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700 truncate">{s.tenant_name || `Session ${s.id.slice(0, 8)}`}</span>
                  <Badge color={s.status === 'active' ? 'green' : 'slate'}>{s.status}</Badge>
                </div>
                {s.tenant_email && <span className="text-[10px] text-slate-500 block truncate">{s.tenant_email}</span>}
                <span className="text-[10px] text-slate-500 mt-1 block">{s.message_count} messages &middot; {new Date(s.updated_at).toLocaleDateString()}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Chat area */}
        <div className="flex-1 flex flex-col bg-white rounded-lg border border-slate-200 overflow-hidden">
          {activeSession ? (
            <>
              <div className="p-3 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bot className="w-5 h-5 text-blue-500" />
                  <span className="text-sm font-medium text-slate-700">{session?.tenant_name || `Chat ${activeSession.slice(0, 8)}`}</span>
                  <Badge color={session?.status === 'active' ? 'green' : 'slate'}>{session?.status}</Badge>
                  {session?.message_count && <span className="text-xs text-slate-500">{session.message_count} msgs</span>}
                </div>
                <div className="flex items-center gap-1">
                  {session?.status === 'active' && (
                    <button onClick={() => closeMut.mutate()} className="p-1.5 rounded text-slate-500 hover:text-amber-500 hover:bg-amber-50 transition-colors text-xs" title="Close session">
                      <CheckCircle className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button onClick={() => { if (confirm('Delete this session?')) deleteMut.mutate(activeSession); }} className="p-1.5 rounded text-slate-500 hover:text-red-500 hover:bg-red-50 transition-colors" title="Delete">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {historyLoading ? (
                  <div className="flex items-center justify-center h-full"><Spinner /></div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center">
                    <Bot className="w-10 h-10 text-slate-300 mb-2" />
                    <p className="text-sm text-slate-500">Send a message to start chatting with Kiki</p>
                    <p className="text-xs text-slate-500 mt-1">Kiki can answer questions about rent, leases, maintenance, and more</p>
                  </div>
                ) : messages.map((msg: any, i: number) => (
                  <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`flex gap-2 max-w-[75%] ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-1 ${msg.role === 'user' ? 'bg-blue-100' : 'bg-slate-100'}`}>
                        {msg.role === 'user' ? <User className="w-3.5 h-3.5 text-blue-600" /> : <Bot className="w-3.5 h-3.5 text-slate-600" />}
                      </div>
                      <div className={`rounded-lg px-3 py-2 text-sm ${msg.role === 'user' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-800'}`}>
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                        {msg.tokensUsed && msg.role === 'assistant' && (
                          <span className="text-[10px] text-slate-500 mt-1 block">{msg.tokensUsed} tokens{msg.cached ? ' (cached)' : ''}</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              <div className="p-3 border-t border-slate-100">
                {session?.status === 'active' ? (
                  <div className="flex gap-2">
                    <input
                      value={input} onChange={e => setInput(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                      placeholder="Ask Kiki about this tenant, their rent, lease, maintenance..."
                      className="input flex-1 text-sm"
                      disabled={sendMut.isPending}
                    />
                    <Button variant="primary" onClick={handleSend} disabled={!input.trim() || sendMut.isPending} loading={sendMut.isPending}>
                      {sendMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    </Button>
                  </div>
                ) : (
                  <div className="text-center text-sm text-slate-500 py-2">Session is closed. <button onClick={() => reopenMut.mutate()} className="text-blue-500 hover:underline">Reopen?</button></div>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <Bot className="w-16 h-16 text-slate-200 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-slate-600 mb-1">Kiki AI Chat</h3>
                <p className="text-sm text-slate-500 mb-4">Select a session or create a new one to start</p>
                <Button variant="primary" onClick={() => setCreateOpen(true)} leftIcon={<Plus className="w-4 h-4" />}>New Session</Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Chat Session" size="sm">
        <div className="space-y-4">
          <Input label="Tenant ID" value={tenantId} onChange={e => setTenantId(e.target.value)} placeholder="Optional — link to a tenant" />
          <Input label="Tenancy ID" value={tenancyId} onChange={e => setTenancyId(e.target.value)} placeholder="Optional — link to a tenancy" />
          <Select label="Role" value={role} onChange={e => setRole(e.target.value)} options={[
            { value: 'agent', label: 'Agent' },
            { value: 'landlord', label: 'Landlord' },
          ]} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => createMut.mutate()} loading={createMut.isPending}>Create</Button>
          </div>
        </div>
      </Modal>
    </DashboardShell>
  );
}
