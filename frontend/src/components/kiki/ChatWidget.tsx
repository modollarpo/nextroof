'use client';
import { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, User, ChevronDown, Sparkles, Mic } from 'lucide-react';
import { api } from '@/lib/api/index';
import { useFocusTrap } from '@/lib/use-focus-trap';

interface Message {
  id: string;
  role: 'user' | 'kiki';
  text: string;
  timestamp: Date;
}

const SUGGESTED_PROMPTS = [
  "What's my property worth?",
  "Find me a 2-bed in Lagos",
  "How does blockchain contracts work?",
  "Check my arrears risk",
];

function TypingIndicator() {
  return (
    <div className="flex items-end gap-2">
      <div className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center"
        style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' }}>
        <Sparkles className="w-3.5 h-3.5 text-white" />
      </div>
      <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-surface-subtle flex items-center gap-1">
        {[0, 150, 300].map(delay => (
          <span key={delay} className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce"
            style={{ animationDelay: `${delay}ms`, animationDuration: '0.9s' }} />
        ))}
      </div>
    </div>
  );
}

export function KikiChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'kiki',
      text: "Hi! I'm Kiki, NextRoof's AI property assistant. I can help you find properties, get valuations, or answer questions about buying, renting, or managing property. What can I help you with today?",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [unread, setUnread] = useState(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useFocusTrap(open, () => setOpen(false));

  useEffect(() => {
    if (open) {
      setUnread(0);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading]);

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const context = messages.slice(-6).map(m => ({ role: m.role === 'kiki' ? 'assistant' : 'user', content: m.text }));
      const r = await (api as any).post('/kiki/chat', { message: trimmed, context });
      const reply = r.data?.response ?? r.data?.message ?? "I'm sorry, I couldn't process that. Please try again.";

      const kikiMsg: Message = {
        id: `k-${Date.now()}`,
        role: 'kiki',
        text: reply,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, kikiMsg]);
      if (!open) setUnread(u => u + 1);
    } catch {
      const errMsg: Message = {
        id: `err-${Date.now()}`,
        role: 'kiki',
        text: "I'm having trouble connecting right now. Please try again in a moment.",
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); }
  };

  const formatTime = (d: Date) =>
    d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  return (
    <>
      {/* Chat panel */}
      {open && (
<div
        ref={panelRef}
        className="fixed bottom-24 right-4 sm:bottom-24 sm:right-6 z-50 w-[calc(100%-4rem)] sm:w-[300px] flex flex-col"
        style={{
          maxHeight: 'calc(100dvh - 160px)',
          borderRadius: 'var(--radius-2xl)',
          boxShadow: '0 20px 60px rgba(15,41,66,0.2)',
          overflow: 'hidden',
          width: 'calc(100% - 4rem)',
          maxWidth: '300px',
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Kiki AI Chat"
      >
          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3 text-white flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)/0.8))' }}>
            <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold leading-tight">Kiki AI</p>
              <p className="text-xs text-white/60 leading-tight">Property Assistant</p>
            </div>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-colors"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto scrollbar-thin px-3 py-4 space-y-3 bg-white">
            {messages.map(msg => (
              <div key={msg.id} className={`flex items-end gap-2 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                {msg.role === 'kiki' && (
                  <div className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center"
                    style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' }}>
                    <Sparkles className="w-3.5 h-3.5 text-white" />
                  </div>
                )}
                <div className={`max-w-[80%] ${msg.role === 'user' ? 'items-end' : 'items-start'} flex flex-col gap-0.5`}>
                  <div className={`px-3.5 py-2.5 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'rounded-2xl rounded-br-sm text-white'
                      : 'rounded-2xl rounded-bl-sm bg-surface-subtle text-txt'
                  }`}
                    style={msg.role === 'user' ? {
                      background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-navy-mid)))',
                    } : {}}>
                    {msg.text}
                  </div>
                  <span className="text-[10px] text-txt-faint px-1">{formatTime(msg.timestamp)}</span>
                </div>
              </div>
            ))}

            {loading && <TypingIndicator />}
            <div ref={bottomRef} />
          </div>

          {/* Suggested prompts — only shown when few messages */}
          {messages.length <= 2 && !loading && (
            <div className="px-3 py-2 bg-white border-t border-surface-muted flex gap-1.5 overflow-x-auto scrollbar-hide flex-shrink-0">
              {SUGGESTED_PROMPTS.map(p => (
                <button key={p} onClick={() => send(p)}
                  className="flex-shrink-0 text-xs px-3 py-1.5 rounded-full border border-border text-txt-muted hover:border-[rgb(var(--nr-teal))] hover:text-[rgb(var(--nr-teal))] transition-colors whitespace-nowrap">
                  {p}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <div className="flex items-center gap-2 px-3 py-3 bg-white border-t border-surface-muted flex-shrink-0">
            <input
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask Kiki anything…"
              disabled={loading}
              className="flex-1 text-sm outline-none text-txt placeholder:text-txt-faint min-h-[36px]"
            />
<button
              onClick={() => send(input)}
              disabled={!input.trim() || loading}
              aria-label="Send message"
              className="w-8 h-8 rounded-xl flex items-center justify-center text-white transition-all disabled:opacity-40 flex-shrink-0 absolute right-0 bottom-0 mb-2 mr-2"
              style={{ background: 'linear-gradient(135deg, rgb(var(--nr-teal)), rgb(var(--nr-navy)))' }}
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Floating button */}
      <button
        onClick={() => setOpen(o => !o)}
        aria-label={open ? 'Close Kiki AI chat' : 'Open Kiki AI chat'}
        className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 w-14 h-14 rounded-2xl flex items-center justify-center text-white transition-all duration-200 hover:scale-105 active:scale-95 shadow-xl press-scale"
        style={{ background: 'linear-gradient(135deg, rgb(var(--nr-teal)), rgb(var(--nr-navy)))' }}
      >
        {open ? <X className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
        {!open && unread > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
            {unread}
          </span>
        )}
      </button>
    </>
  );
}
