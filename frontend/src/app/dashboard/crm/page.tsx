'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus, Phone, Mail, SlidersHorizontal } from 'lucide-react';
import { getLeads } from '@/lib/api/index';
import { DashboardShell } from '@/components/layout/Sidebar';
import { PageHeader, QueryBoundary, CardSkeleton } from '@/components/ui/index';

const STAGES = [
  { key: 'new',         label: 'New',          color: 'bg-[rgb(var(--surface-muted))] text-[rgb(var(--text-secondary))]' },
  { key: 'contacted',   label: 'Contacted',    color: 'bg-blue-100 text-blue-700' },
  { key: 'qualified',   label: 'Qualified',    color: 'bg-indigo-100 text-indigo-700' },
  { key: 'proposal',    label: 'Proposal',     color: 'bg-amber-100 text-amber-700' },
  { key: 'negotiation', label: 'Negotiation',  color: 'bg-orange-100 text-orange-700' },
];

function ScoreDot({ score }: { score: number }) {
  const color = score >= 70 ? 'bg-green-500' : score >= 40 ? 'bg-amber-400' : 'bg-[rgb(var(--border-strong))]';
  return (
    <div className="flex items-center gap-1.5">
      <span className={`w-2 h-2 rounded-full ${color}`} />
      <span className="text-xs text-[rgb(var(--text-secondary))]">{score}</span>
    </div>
  );
}

function LeadCard({ lead }: { lead: any }) {
  return (
    <div className="card p-3 cursor-pointer hover:shadow-card-hover transition-shadow">
      <div className="flex items-start justify-between mb-2">
        <div>
          <p className="text-sm font-semibold text-[rgb(var(--text-primary))] leading-tight">
            {lead.client?.firstName} {lead.client?.lastName}
          </p>
          <p className="text-xs text-[rgb(var(--text-secondary))] mt-0.5 truncate max-w-[160px]">
            {lead.property?.addressLine1 ?? 'No property'}
          </p>
        </div>
        <ScoreDot score={lead.score ?? 0} />
      </div>
      {lead.budget && (
        <p className="text-xs font-medium text-blue-600 mb-2">
          Budget: {lead.budgetCurrency} {Number(lead.budget).toLocaleString()}
        </p>
      )}
      <div className="flex gap-2">
        <button className="p-1.5 rounded-md hover:bg-[rgb(var(--surface-muted))] text-[rgb(var(--text-faint))] hover:text-[rgb(var(--text-secondary))] transition-colors">
          <Phone className="w-3.5 h-3.5" />
        </button>
        <button className="p-1.5 rounded-md hover:bg-[rgb(var(--surface-muted))] text-[rgb(var(--text-faint))] hover:text-[rgb(var(--text-secondary))] transition-colors">
          <Mail className="w-3.5 h-3.5" />
        </button>
        <span className="text-xs text-[rgb(var(--text-faint))] ml-auto self-center">
          {new Date(lead.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
        </span>
      </div>
    </div>
  );
}

export default function CrmPage() {
  const query = useQuery({
    queryKey: ['leads'],
    queryFn: () => getLeads(),
  });

  return (
    <DashboardShell title="CRM Pipeline">
      <div className="page-container">
        <PageHeader actions={<div className="flex gap-2"><button className="btn-secondary gap-2"><SlidersHorizontal className="w-4 h-4" /> Filter</button><button className="btn-primary gap-2"><Plus className="w-4 h-4" /> Add Lead</button></div>} />

        <QueryBoundary
          query={query}
          loadingFallback={
            <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin">
              {STAGES.map(stage => (
                <div key={stage.key} className="flex-shrink-0 w-64">
                  <div className="flex items-center justify-between mb-3">
                    <span className={`badge ${stage.color}`}>{stage.label}</span>
                  </div>
                  <div className="space-y-2"><CardSkeleton count={3} /></div>
                </div>
              ))}
            </div>
          }
          isEmpty={(data: any) => !data?.results?.length}
          emptyFallback={
            <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin">
              {STAGES.map(stage => (
                <div key={stage.key} className="flex-shrink-0 w-64">
                  <div className="flex items-center justify-between mb-3">
                    <span className={`badge ${stage.color}`}>{stage.label}</span>
                    <span className="text-xs text-[rgb(var(--text-faint))] font-medium">0</span>
                  </div>
                  <div className="space-y-2 min-h-[200px]">
                    <div className="rounded-xl border-2 border-dashed border-[rgb(var(--border))] p-4 text-center text-xs text-[rgb(var(--text-faint))]">
                      No leads
                    </div>
                  </div>
                </div>
              ))}
            </div>
          }
        >
          {(data: any) => {
            const leads = data.results || [];
            const byStage = (stage: string) => leads.filter((l: any) => l.stage === stage);

            return (
              <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin">
                {STAGES.map(stage => {
                  const stageleads = byStage(stage.key);
                  return (
                    <div key={stage.key} className="flex-shrink-0 w-64">
                      <div className="flex items-center justify-between mb-3">
                        <span className={`badge ${stage.color}`}>{stage.label}</span>
                        <span className="text-xs text-[rgb(var(--text-faint))] font-medium">{stageleads.length}</span>
                      </div>
                      <div className="space-y-2 min-h-[200px]">
                        {stageleads.length ? (
                          stageleads.map((lead: any) => <LeadCard key={lead.id} lead={lead} />)
                        ) : (
                          <div className="rounded-xl border-2 border-dashed border-[rgb(var(--border))] p-4 text-center text-xs text-[rgb(var(--text-faint))]">
                            No leads
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          }}
        </QueryBoundary>
      </div>
    </DashboardShell>
  );
}

