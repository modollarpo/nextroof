'use client';
import { Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

interface QueryBoundaryProps<T> {
  query: { data?: T; isLoading: boolean; isError: boolean; error?: Error | null };
  loadingFallback?: React.ReactNode;
  errorFallback?: (retry: () => void) => React.ReactNode;
  emptyFallback?: React.ReactNode;
  isEmpty?: (data: T) => boolean;
  children: (data: T) => React.ReactNode;
}

export function QueryBoundary<T>({
  query, loadingFallback, errorFallback, emptyFallback, isEmpty, children,
}: QueryBoundaryProps<T>) {
  if (query.isLoading) {
    return loadingFallback ?? (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-teal" />
      </div>
    );
  }

  if (query.isError) {
    if (errorFallback) return errorFallback(() => {});
    return (
      <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-red-50 flex items-center justify-center mb-3">
          <AlertCircle className="w-6 h-6 text-red-600" />
        </div>
        <p className="text-sm font-medium text-slate-900 mb-1">Failed to load data</p>
        <p className="text-sm text-slate-500 mb-4 max-w-xs">{query.error?.message ?? 'An unexpected error occurred.'}</p>
        <Button variant="secondary" size="sm" onClick={() => window.location.reload()}>
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </Button>
      </div>
    );
  }

  if (!query.data || (isEmpty && isEmpty(query.data))) {
    return emptyFallback ?? null;
  }

  return <>{children(query.data)}</>;
}
