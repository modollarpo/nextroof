'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Search, Send, Sparkles, Home, MapPin, BedDouble, ArrowRight, RefreshCw } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { api } from '@/lib/api/index';
import { formatCurrency } from '@/lib/currency';

interface Message { role: 'user' | 'assistant'; content: string; properties?: any[]; total?: number; filters?: any; suggestions?: string[]; }

export default function ConversationalSearchPage() {
  const router = useRouter();
  const [messages, setMessages]   = useState<Message[]>([{ role: 'assistant', content: 'Hi! I\'m your NextRoof property search assistant. Tell me what you\'re looking for — be as specific or as casual as you like. For example: "3-bed house near good schools in Lagos under ₦3M/year" or "1-bed flat to rent in London zone 2 with a balcony".' }]);
  const [input, setInput]         = useState('');
  const [loading, setLoading]     = useState(false);
  const [conversationId, setConvId] = useState<string | undefined>();
  const [sessionId]               = useState(() => crypto.randomUUID());
  const bottomRef                 = useRef<HTMLDivElement>(null);
  const lastQueryRef              = useRef('');

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const send = async (text?: string) => {
    const query = text ?? input.trim();
    if (!query) return;
    lastQueryRef.current = query;
    setInput('');
    setMessages(m => [...m, { role: 'user', content: query }]);
    setLoading(true);
    try {
      const { data } = await api.post('/search/conversational', { query, sessionId, conversationId });
      setConvId(data.conversationId);
      setMessages(m => [...m, {
        role: 'assistant',
        content: data.assistantMessage,
        properties: data.properties,
        total: data.total,
        suggestions: data.followUpSuggestions,
      }]);
    } finally { setLoading(false); }
  };

  return (
    <DashboardShell title="Search" subtitle="AI-powered conversational property search">
      <div className="flex flex-col flex-1">
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-100 bg-white">
        <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-blue-600" /> AI Property Search
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">Describe what you want in plain English</p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-2xl ${msg.role === 'user' ? 'items-end' : 'items-start'} flex flex-col gap-3`}>
              {/* Bubble */}
              <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-blue-600 text-white rounded-br-sm'
                  : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
              }`}>
                {msg.content}
              </div>

              {/* Property results */}
              {msg.properties && msg.properties.length > 0 && (
                <div className="w-full">
                  <p className="text-xs text-slate-500 mb-2">{msg.total?.toLocaleString()} properties found</p>
                  <div className="grid grid-cols-2 gap-3">
                    {msg.properties.slice(0, 4).map(p => (
                      <a key={p.id} href={`/dashboard/properties/${p.id}`}
                        className="bg-white border border-slate-200 rounded-xl overflow-hidden hover:shadow-md transition-shadow group">
                        <div className="h-28 bg-slate-100 relative overflow-hidden">
                          {p.thumbnailUrl
                            ? <Image src={p.thumbnailUrl} alt="" fill className="object-cover" sizes="(max-width: 768px) 50vw, 25vw" unoptimized />
                            : <div className="w-full h-full flex items-center justify-center"><Home className="w-8 h-8 text-slate-300" /></div>}
                        </div>
                        <div className="p-3">
                          <p className="font-semibold text-slate-900 text-sm">
                            {formatCurrency(Number(p.price), p.currency)}
                            <span className="text-xs font-normal text-slate-500">{p.listingType === 'rental' ? '/mo' : ''}</span>
                          </p>
                          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <BedDouble className="w-3 h-3" /> {p.bedrooms}bed {p.propertyType}
                          </p>
                          <p className="text-xs text-slate-500 flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {p.city} {p.postcode}
                          </p>
                        </div>
                      </a>
                    ))}
                  </div>
                  {msg.total! > 4 && (
                    <button
                      className="mt-2 text-xs text-blue-600 hover:underline flex items-center gap-1"
                      onClick={() => router.push(`/dashboard/properties?q=${encodeURIComponent(lastQueryRef.current || '')}`)}>
                      View all {msg.total} results <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}

              {/* Suggestions */}
              {msg.role === 'assistant' && msg.suggestions && msg.suggestions.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {msg.suggestions.slice(0, 3).map((s, j) => (
                    <button key={j} onClick={() => send(s)}
                      className="px-3 py-1.5 bg-blue-50 text-blue-700 text-xs rounded-full hover:bg-blue-100 transition-colors">
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-blue-500 animate-spin" />
              <span className="text-sm text-slate-500">Searching…</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-slate-100 bg-white">
        <div className="flex gap-3 items-end">
          <div className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 flex items-center gap-3 focus-within:border-blue-400 focus-within:ring-1 focus-within:ring-blue-400 transition-all">
            <Search className="w-4 h-4 text-slate-500 flex-shrink-0" />
            <textarea
              value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder="Describe the property you're looking for…"
              rows={1}
              className="flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-500 focus:outline-none resize-none"
            />
          </div>
          <button onClick={() => send()} disabled={loading || !input.trim()}
            className="w-11 h-11 bg-blue-600 text-white rounded-xl flex items-center justify-center hover:bg-blue-700 disabled:opacity-50 transition-colors flex-shrink-0">
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div></DashboardShell>
  );
}

