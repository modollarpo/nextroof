'use client';
import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { completeRentMandate } from '@/lib/api/index';

export default function MandateCompletePage() {
  const params = useSearchParams();
  const router = useRouter();
  const billingRequestId = params.get('billing_request_id');
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!billingRequestId) {
      setStatus('error');
      setMessage('Missing billing request ID');
      return;
    }
    completeRentMandate(billingRequestId)
      .then(res => {
        setStatus('success');
        setMessage(`Mandate ${res.status}. You can now collect rent payments.`);
        setTimeout(() => router.push('/dashboard/rent-collection'), 3000);
      })
      .catch(e => {
        setStatus('error');
        setMessage(e?.response?.data?.message || e?.message || 'Failed to complete mandate');
      });
  }, [billingRequestId, router]);

  return (
    <DashboardShell title="Mandate Setup" subtitle="Completing your GoCardless mandate">
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="text-center">
          {status === 'loading' && (
            <><Loader2 className="w-12 h-12 text-blue-500 mx-auto mb-4 animate-spin" /><p className="text-slate-600">Completing mandate setup...</p></>
          )}
          {status === 'success' && (
            <><CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" /><p className="text-green-600 font-medium">{message}</p><p className="text-xs text-slate-500 mt-2">Redirecting...</p></>
          )}
          {status === 'error' && (
            <><XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" /><p className="text-red-600 font-medium">{message}</p><button onClick={() => router.push('/dashboard/rent-collection')} className="text-blue-500 text-sm mt-4 hover:underline">Back to Rent Collection</button></>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
