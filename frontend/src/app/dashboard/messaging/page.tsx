'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  MessageSquare, Send, Search, Check, CheckCheck,
  Circle, Plus, Phone, Video,
  Loader2, Users, Building2, Wrench, FileText, ChevronLeft,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner, EmptyState, Badge, Modal, Button } from '@/components/ui/index';
import {
  getConversations, getMessages,
  markConversationRead, getUserPresence,
  getOrCreateConversation, getTeamMembers,
} from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';
import { WS_URL } from '@/lib/config';
import { io, Socket } from 'socket.io-client';
import { toast } from 'react-hot-toast';
import { CallOverlay, CallState } from '@/components/messaging/CallOverlay';

// ── Context type icons ─────────────────────────────────────
const CONTEXT_ICON: Record<string, any> = {
  lead:        Users,
  tenancy:     Building2,
  maintenance: Wrench,
  contract:    FileText,
  general:     MessageSquare,
};

function formatTime(iso: string) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  if (diff < 86400000) return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (diff < 604800000) return d.toLocaleDateString('en-GB', { weekday: 'short' });
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function formatMessageTime(iso: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

// ── Message bubble ─────────────────────────────────────────
function MessageBubble({ msg, isMine }: { msg: any; isMine: boolean }) {
  const isDeleted = msg.content === '[Message deleted]';
  return (
    <div className={`flex gap-2 max-w-[78%] ${isMine ? 'ml-auto flex-row-reverse' : ''}`}>
      {!isMine && (
        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-teal-500 to-teal-600 flex items-center justify-center flex-shrink-0 mt-auto">
          <span className="text-white text-[10px] font-bold">
            {(msg.senderName ?? msg.senderId ?? '?').slice(0, 1).toUpperCase()}
          </span>
        </div>
      )}
      <div className={`group relative`}>
        <div className={`px-3.5 py-2 rounded-2xl text-sm leading-relaxed ${
          isMine
            ? 'bg-gradient-to-br from-teal-500 to-teal-600 text-white rounded-br-sm'
            : 'bg-white border border-slate-100 text-slate-800 shadow-sm rounded-bl-sm'
        } ${isDeleted ? 'opacity-50 italic' : ''}`}>
          {msg.content}
        </div>
        <span className={`text-[10px] text-slate-400 mt-0.5 block ${isMine ? 'text-right' : ''}`}>
          {formatMessageTime(msg.createdAt)}
          {isMine && (
            <span className="ml-1">
              {msg.readBy?.length > 1
                ? <CheckCheck className="w-3 h-3 inline text-teal-500" />
                : <Check className="w-3 h-3 inline" />}
            </span>
          )}
        </span>
      </div>
    </div>
  );
}

// ── Conversation item ──────────────────────────────────────
function ConvItem({ conv, active, onClick }: { conv: any; active: boolean; onClick: () => void }) {
  const CtxIcon = CONTEXT_ICON[conv.context?.type] ?? MessageSquare;
  return (
    <button onClick={onClick}
      className={`w-full text-left px-4 py-3 flex gap-3 items-start hover:bg-slate-50 transition-colors border-b border-slate-100 ${active ? 'bg-teal-50 border-l-2 border-l-teal-500' : ''}`}>
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${active ? 'bg-teal-100' : 'bg-slate-100'}`}>
        <CtxIcon className={`w-4.5 h-4.5 ${active ? 'text-teal-600' : 'text-slate-500'}`} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <p className={`text-sm font-semibold truncate ${active ? 'text-teal-700' : 'text-slate-900'}`}>
            {conv.title ?? conv.context?.title ?? `${conv.context?.type ?? 'Chat'}`}
          </p>
          <span className="text-[10px] text-slate-400 flex-shrink-0">{formatTime(conv.lastAt)}</span>
        </div>
        <div className="flex items-center justify-between mt-0.5">
          <p className="text-xs text-slate-500 truncate pr-2">
            {conv.lastMessage ?? 'No messages yet'}
          </p>
          {(conv.unreadCount ?? 0) > 0 && (
            <span className="text-[10px] font-bold bg-teal-500 text-white rounded-full px-1.5 py-0.5 flex-shrink-0">
              {conv.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

// ── Main component ─────────────────────────────────────────
export default function MessagingPage() {
  const user           = useAuthStore(s => s.user);
  const qc             = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef       = useRef<HTMLInputElement>(null);
  const socketRef      = useRef<Socket | null>(null);

  const [activeConvId, setActiveConvId]   = useState<string | null>(null);
  const [messages,     setMessages]       = useState<any[]>([]);
  const [inputText,    setInputText]      = useState('');
  const [sending,      setSending]        = useState(false);
  const [typingUsers,  setTypingUsers]    = useState<string[]>([]);
  const [search,       setSearch]       = useState('');
  const [mobileView,   setMobileView]   = useState<'list' | 'chat'>('list');
  const typingTimer                       = useRef<NodeJS.Timeout>();
  const [showNew,       setShowNew]       = useState(false);
  const [newParticipant, setNewParticipant] = useState('');
  const [newContext,     setNewContext]     = useState('general');
  const [newTitle,       setNewTitle]       = useState('');
  const [call,           setCall]           = useState<CallState | null>(null);
  const callRef = useRef<CallState | null>(null);
  useEffect(() => { callRef.current = call; }, [call]);

  // ── Fetch conversations ───────────────────────────────────
  const { data: convData, isLoading: convsLoading } = useQuery({
    queryKey: ['conversations'],
    queryFn:  () => getConversations(1, 50),
    staleTime: 10_000,
    refetchInterval: 30_000,
  });
  const conversations: any[] = convData?.results ?? [];
  const filtered = search
    ? conversations.filter((c: any) =>
        (c.title ?? c.context?.type ?? '').toLowerCase().includes(search.toLowerCase()) ||
        (c.lastMessage ?? '').toLowerCase().includes(search.toLowerCase()))
    : conversations;

  const activeConv = conversations.find((c: any) => c.id === activeConvId);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  // ── WebSocket setup ───────────────────────────────────────
  useEffect(() => {
    const token = typeof window !== 'undefined'
      ? sessionStorage.getItem('nr:at') : null;
    if (!token) return;

    const socket = io(
      WS_URL,
      { auth: { token }, transports: ['websocket'] },
    );
    socketRef.current = socket;

    socket.on('chat:message', (msg: any) => {
      if (msg.conversationId === activeConvId) {
        setMessages(prev => [...prev, msg]);
        scrollToBottom();
      }
      qc.invalidateQueries({ queryKey: ['conversations'] });
    });

    socket.on('chat:typing', ({ userId, typing, convId }: any) => {
      if (convId !== activeConvId || userId === user?.id) return;
      setTypingUsers(prev => typing
        ? [...new Set([...prev, userId])]
        : prev.filter(u => u !== userId));
    });

    socket.on('notifications:queued', (notifs: any[]) => {
      if (notifs.length) toast(`${notifs.length} new notification${notifs.length > 1 ? 's' : ''}`, { icon: '' });
    });

    socket.on('call:incoming', (payload: any) => {
      if (callRef.current) {
        socket.emit('call:decline', { to: payload.from });
        return;
      }
      setCall({
        id: payload.callId,
        status: 'incoming',
        direction: 'incoming',
        callType: payload.callType ?? 'audio',
        peerId: payload.from,
        conversationId: payload.conversationId,
        offer: payload.offer,
        title: payload.callerName ?? 'Incoming call',
      });
    });

    return () => { socket.disconnect(); };
  }, [activeConvId, user?.id, scrollToBottom, qc]);

  // ── Join/leave conversation rooms ─────────────────────────
  useEffect(() => {
    if (!activeConvId || !socketRef.current) return;

    socketRef.current.emit('chat:join', { conversationId: activeConvId }, (res: any) => {
      if (res?.messages) {
        setMessages(res.messages);
        setTimeout(scrollToBottom, 50);
      }
    });

    markConversationRead(activeConvId).catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || 'Operation failed'); });
    qc.invalidateQueries({ queryKey: ['conversations'] });

    return () => {
      socketRef.current?.emit('chat:leave', { conversationId: activeConvId });
    };
  }, [activeConvId, scrollToBottom, qc]);

  // ── Send message ──────────────────────────────────────────
  const sendMessage = useCallback(() => {
    const content = inputText.trim();
    if (!content || !activeConvId || !socketRef.current) return;

    setSending(true);
    setInputText('');
    inputRef.current?.focus();

    socketRef.current.emit('chat:send',
      { conversationId: activeConvId, content },
      (res: any) => {
        setSending(false);
        if (!res?.ok) toast.error('Failed to send message');
      },
    );
  }, [inputText, activeConvId]);

  // ── Typing indicator ──────────────────────────────────────
  const handleTyping = useCallback(() => {
    if (!activeConvId || !socketRef.current) return;
    socketRef.current.emit('chat:typing', { conversationId: activeConvId, typing: true });
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      socketRef.current?.emit('chat:typing', { conversationId: activeConvId, typing: false });
    }, 2000);
  }, [activeConvId]);

  const openConv = (convId: string) => {
    setActiveConvId(convId);
    setMessages([]);
    setTypingUsers([]);
    setMobileView('chat');
  };

  const startCall = (callType: 'audio' | 'video') => {
    if (callRef.current || !activeConv || !user) return;
    const peerId = (activeConv.members ?? []).find((m: string) => m !== user.id);
    if (!peerId) { toast.error('No other participant in this conversation'); return; }
    setCall({
      id: `call-${Date.now()}`,
      status: 'ringing',
      direction: 'outgoing',
      callType,
      peerId,
      conversationId: activeConv.id,
      title: activeConv.title ?? activeConv.context?.title ?? 'Call',
    });
  };

  // ── Team members + create conversation ────────────────────
  const { data: teamData, isLoading: teamLoading } = useQuery({
    queryKey: ['team-members'],
    queryFn: () => getTeamMembers({ limit: 100 }),
    staleTime: 60_000,
    enabled: showNew,
  });
  const teamMembers: any[] = teamData?.results ?? [];
  const availableMembers = teamMembers.filter((m: any) => m.id !== user?.id);

  const createConv = useMutation({
    mutationFn: (data: { participantIds: string[]; context: any }) => getOrCreateConversation(data),
    onSuccess: (res: any) => {
      toast.success('Conversation created');
      setShowNew(false);
      setNewParticipant('');
      setNewTitle('');
      openConv(res?.id);
      qc.invalidateQueries({ queryKey: ['conversations'] });
    },
    onError: () => toast.error('Could not create conversation'),
  });

  const newReady = !!newParticipant;

  return (
    <DashboardShell title="Messages" subtitle="Conversations with agents, tenants and contractors">
      <div className="page-container" style={{ padding: 0, maxWidth: '100%' }}>
        <div className="flex h-[calc(100vh-120px)] bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">

          {/* ── Conversation list panel ─────────────────────── */}
          <div className={`w-full md:w-[340px] lg:w-[380px] flex-shrink-0 flex flex-col border-r border-slate-200 bg-slate-50 ${mobileView === 'chat' ? 'hidden md:flex' : 'flex'}`}>

            {/* Header */}
            <div className="px-4 pt-4 pb-3 border-b border-slate-200 bg-white">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-bold text-slate-900 text-base">Messages</h2>
                <button
                  onClick={() => setShowNew(true)}
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-white transition-transform hover:scale-105 active:scale-95"
                  style={{ background: 'linear-gradient(135deg, #0E7490, #14B8A6)' }}
                  title="New conversation">
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  className="w-full pl-8 pr-3 py-2 text-sm bg-slate-100 rounded-xl border-none outline-none focus:bg-white focus:ring-1 focus:ring-teal-500 transition-all"
                  placeholder="Search conversations…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto scrollbar-thin">
              {convsLoading ? (
                <div className="p-4 space-y-3">
                  {[...Array(5)].map((_, i) => <div key={i} className="skeleton h-16 rounded-xl" />)}
                </div>
              ) : filtered.length === 0 ? (
                <EmptyState
                  icon={<MessageSquare className="w-8 h-8" />}
                  title="No conversations yet"
                  description="Messages with agents, tenants and contractors appear here."
                />
              ) : (
                filtered.map((conv: any) => (
                  <ConvItem
                    key={conv.id}
                    conv={conv}
                    active={conv.id === activeConvId}
                    onClick={() => openConv(conv.id)}
                  />
                ))
              )}
            </div>
          </div>

          {/* ── Chat panel ──────────────────────────────────── */}
          <div className={`flex-1 flex flex-col min-w-0 ${mobileView === 'list' ? 'hidden md:flex' : 'flex'}`}>
            {!activeConvId ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-400">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center">
                  <MessageSquare className="w-8 h-8" />
                </div>
                <p className="font-medium text-slate-600">Select a conversation</p>
                <p className="text-sm text-center max-w-xs">Choose from the list on the left to start messaging</p>
              </div>
            ) : (
              <>
                {/* Chat header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-white flex-shrink-0">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setMobileView('list')}
                      className="md:hidden p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    {(() => {
                      const CtxIcon = CONTEXT_ICON[activeConv?.context?.type] ?? MessageSquare;
                      return (
                        <div className="w-9 h-9 rounded-xl bg-teal-100 flex items-center justify-center flex-shrink-0">
                          <CtxIcon className="w-4 h-4 text-teal-600" />
                        </div>
                      );
                    })()}
                    <div>
                      <p className="font-semibold text-sm text-slate-900">
                        {activeConv?.title ?? activeConv?.context?.title ?? 'Conversation'}
                      </p>
                      <p className="text-xs text-slate-400">
                        {activeConv?.members?.length ?? 0} members
                        {typingUsers.length > 0 && (
                          <span className="text-teal-600 ml-2 animate-pulse">typing…</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => startCall('audio')} title="Start audio call"
                      className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-teal-600 transition-colors">
                      <Phone className="w-4 h-4" />
                    </button>
                    <button onClick={() => startCall('video')} title="Start video call"
                      className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-teal-600 transition-colors">
                      <Video className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto scrollbar-thin px-4 py-4 space-y-3 bg-slate-50/50">
                  {messages.length === 0 && (
                    <div className="text-center py-12 text-slate-400">
                      <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">No messages yet. Say hello!</p>
                    </div>
                  )}
                  {messages.map((msg: any) => (
                    <MessageBubble
                      key={msg.id}
                      msg={msg}
                      isMine={msg.senderId === user?.id}
                    />
                  ))}
                  {typingUsers.length > 0 && (
                    <div className="flex gap-2 items-end">
                      <div className="w-7 h-7 rounded-full bg-slate-200 flex-shrink-0" />
                      <div className="bg-white border border-slate-100 rounded-2xl rounded-bl-sm px-4 py-2.5 shadow-sm">
                        <div className="flex gap-1">
                          {[0, 1, 2].map(i => (
                            <div key={i} className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce"
                              style={{ animationDelay: `${i * 150}ms` }} />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <div className="flex-shrink-0 px-4 py-3 border-t border-slate-200 bg-white">
                  <div className="flex items-center gap-2">
                    <input
                      ref={inputRef}
                      className="flex-1 px-4 py-2.5 bg-slate-100 rounded-xl text-sm outline-none focus:bg-white focus:ring-1 focus:ring-teal-500 transition-all placeholder:text-slate-400"
                      placeholder="Type a message…"
                      value={inputText}
                      onChange={e => { setInputText(e.target.value); handleTyping(); }}
                      onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                    />
                    <button
                      onClick={sendMessage}
                      disabled={!inputText.trim() || sending}
                      className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-all disabled:opacity-40"
                      style={{ background: 'linear-gradient(135deg, #0E7490, #14B8A6)' }}>
                      {sending
                        ? <Loader2 className="w-4 h-4 text-white animate-spin" />
                        : <Send className="w-4 h-4 text-white" />}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* New conversation modal */}
      <Modal
        open={showNew}
        onClose={() => setShowNew(false)}
        title="New Conversation"
        description="Start a direct message with a team member"
      >
        <div className="space-y-4">
          <div>
            <label className="label">Participant *</label>
            {teamLoading ? (
              <div className="flex items-center gap-2 text-sm text-slate-500 py-2"><Spinner size="sm" /> Loading team…</div>
            ) : (
              <select className="input" value={newParticipant}
                onChange={e => setNewParticipant(e.target.value)}>
                <option value="">Select a team member…</option>
                {availableMembers.map((m: any) => (
                  <option key={m.id} value={m.id}>
                    {[m.firstName, m.lastName].filter(Boolean).join(' ') || m.email || m.id} ({m.role})
                  </option>
                ))}
              </select>
            )}
            {!teamLoading && availableMembers.length === 0 && (
              <p className="text-xs text-slate-400 mt-1">No other team members available.</p>
            )}
          </div>

          <div>
            <label className="label">Context</label>
            <select className="input" value={newContext}
              onChange={e => setNewContext(e.target.value)}>
              {['general', 'lead', 'tenancy', 'maintenance', 'contract'].map(t => (
                <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Title (optional)</label>
            <input className="input" placeholder="e.g. Spring Grove handover" value={newTitle}
              onChange={e => setNewTitle(e.target.value)} />
          </div>

          <Button variant="primary" className="w-full" disabled={!newReady || createConv.isPending}
            onClick={() => createConv.mutate({
              participantIds: [newParticipant],
              context: { type: newContext, title: newTitle.trim() || undefined },
            })}>
            {createConv.isPending ? 'Creating…' : 'Start Conversation'}
          </Button>
        </div>
      </Modal>

      {/* Call overlay */}
      {call && (
        <CallOverlay
          call={call}
          socket={socketRef.current}
          currentUserId={user?.id}
          onClose={() => setCall(null)}
        />
      )}
    </DashboardShell>
  );
}
