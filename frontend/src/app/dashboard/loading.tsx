'use client';

import { Loader2 } from 'lucide-react';

export default function DashboardLoading() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center p-6">
      <div className="w-12 h-12 rounded-2xl bg-teal-500/10 flex items-center justify-center mb-3">
        <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
      </div>
      <p className="text-sm font-semibold text-slate-700">Loading Dashboard...</p>
      <p className="text-xs text-slate-500 mt-1">Retrieving system metrics & records</p>
    </div>
  );
}
