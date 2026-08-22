'use client';
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ArrowRight, Shield,
  CheckCircle, FileText,
  ChevronRight, Trash2, Bookmark,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';
import { SectionGuide, FieldHelp, InlineHint } from '@/components/ui/HelperText';

const CORRIDORS = [
  { from: 'GBP', to: 'NGN', flag: '🇳🇬', country: 'Nigeria',      dest: 'Lagos / Abuja' },
  { from: 'GBP', to: 'GHS', flag: '🇬🇭', country: 'Ghana',        dest: 'Accra / Kumasi' },
  { from: 'GBP', to: 'KES', flag: '🇰🇪', country: 'Kenya',        dest: 'Nairobi / Mombasa' },
  { from: 'GBP', to: 'ZAR', flag: '🇿🇦', country: 'South Africa', dest: 'Cape Town / Johannesburg' },
  { from: 'GBP', to: 'AED', flag: '🇦🇪', country: 'UAE',          dest: 'Dubai / Abu Dhabi' },
];

// Supported destination banks with their SWIFT/BIC. The "Sort code / SWIFT"
// field is auto-populated from the selected bank; "Other" allows manual entry.
const SUPPORTED_BANKS: Record<string, { name: string; swift: string }[]> = {
  NGN: [
    { name: 'Access Bank', swift: 'ABNGNGLA' },
    { name: 'Guaranty Trust Bank (GTBank)', swift: 'GTBINGLA' },
    { name: 'First Bank of Nigeria', swift: 'FBNINGLA' },
    { name: 'United Bank for Africa (UBA)', swift: 'UNAFNGLA' },
    { name: 'Zenith Bank', swift: 'ZEIBNGLA' },
    { name: 'Fidelity Bank', swift: 'FIDTNGLA' },
    { name: 'Ecobank Nigeria', swift: 'ECOCNGLA' },
    { name: 'Union Bank of Nigeria', swift: 'UBNINGLA' },
    { name: 'Sterling Bank', swift: 'NAMENGLA' },
    { name: 'Wema Bank', swift: 'WEMANGLA' },
  ],
  GHS: [
    { name: 'GCB Bank', swift: 'GCBKGHA' },
    { name: 'Ecobank Ghana', swift: 'ECOCGHAC' },
    { name: 'Absa Bank Ghana', swift: 'ABGNGHAC' },
    { name: 'Standard Chartered Ghana', swift: 'SCGHGHAC' },
    { name: 'Fidelity Bank Ghana', swift: 'FBLIGHAC' },
    { name: 'Zenith Bank Ghana', swift: 'ZENIGHAC' },
    { name: 'Republic Bank Ghana', swift: 'BUANGHAC' },
  ],
  KES: [
    { name: 'Equity Bank', swift: 'EQBLKENA' },
    { name: 'KCB Bank', swift: 'KCBLKENA' },
    { name: 'Co-operative Bank of Kenya', swift: 'CBAFKENX' },
    { name: 'Standard Chartered Kenya', swift: 'SCBLKENX' },
    { name: 'Absa Bank Kenya', swift: 'ABSAKENX' },
    { name: 'NCBA Bank', swift: 'NCBAKENX' },
    { name: 'Diamond Trust Bank', swift: 'DTKEKENX' },
  ],
  ZAR: [
    { name: 'Standard Bank', swift: 'SBZAZAJJ' },
    { name: 'First National Bank (FNB)', swift: 'FIRNZAJJ' },
    { name: 'ABSA Bank', swift: 'ABSAZAJJ' },
    { name: 'Nedbank', swift: 'NEDSZAJJ' },
    { name: 'Capitec Bank', swift: 'CABLZAJJ' },
    { name: 'Investec Bank', swift: 'INVEZAJJ' },
  ],
  AED: [
    { name: 'Emirates NBD', swift: 'EBILAEAD' },
    { name: 'First Abu Dhabi Bank (FAB)', swift: 'NBADAEAA' },
    { name: 'Abu Dhabi Commercial Bank (ADCB)', swift: 'ADCBAEAA' },
    { name: 'Dubai Islamic Bank', swift: 'DUIBAEAD' },
    { name: 'Mashreq Bank', swift: 'BOMLAEAD' },
    { name: 'Emirates Islamic', swift: 'MIDLAEAD' },
    { name: 'RAKBank', swift: 'NRAKAEAK' },
  ],
};

type Step = 'corridor' | 'amount' | 'review' | 'compliance' | 'done';

export default function DiasporaPage() {
  const [step, setStep]       = useState<Step>('corridor');
  const [corridor, setCorridor] = useState<typeof CORRIDORS[0] | null>(null);
  const [amount, setAmount]   = useState('');
  const [purpose, setPurpose] = useState('rent_payment');
  const [recipient, setRecipient] = useState({ name: '', accountNumber: '', bankName: '', sortCode: '' });
  const [selectedBank, setSelectedBank] = useState('');
  const [transfer, setTransfer] = useState<any>(null);
  const [savedRecipients, setSavedRecipients] = useState<any[]>([]);
  const [selectedSavedId, setSelectedSavedId] = useState('');
  const [saveRecipient, setSaveRecipient] = useState(false);

  const { data: rates } = useQuery({
    queryKey: ['fx-rates'],
    queryFn: () => api.get('/diaspora/rates').then(r => r.data),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  // Fetch the user's saved recipients (address book) once a corridor is chosen
  const { isFetching: loadingSaved } = useQuery({
    queryKey: ['diaspora-recipients'],
    enabled: !!corridor,
    queryFn: async () => {
      const res = await api.get('/diaspora/recipients');
      setSavedRecipients(res.data ?? []);
      return res.data;
    },
  });

  const loadSavedRecipient = async (id: string) => {
    if (!id) return;
    const res = await api.get(`/diaspora/recipients/${id}`);
    const r = res.data;
    const bankName: string = r.bankName ?? '';
    const match = (SUPPORTED_BANKS[corridor?.to ?? ''] ?? []).find(b => b.name === bankName);
    setRecipient({
      name: r.name ?? '',
      accountNumber: r.accountNumber ?? '',
      bankName,
      sortCode: r.swift ?? '',
    });
    setSelectedBank(match ? bankName : '__other__');
  };

  const removeSavedRecipient = async (id: string) => {
    await api.delete(`/diaspora/recipients/${id}`);
    setSavedRecipients(prev => prev.filter(x => x.id !== id));
    if (selectedSavedId === id) { setSelectedSavedId(''); }
    toast.success('Saved recipient removed');
  };

  const initiateTransfer = useMutation({
    mutationFn: () => api.post('/diaspora/transfer/initiate', {
      fromCurrency: corridor?.from,
      toCurrency:   corridor?.to,
      amount:       parseFloat(amount),
      purpose,
      recipient,
    }),
    onSuccess: (r) => {
      setTransfer(r.data);
      if (r.data.complianceRequired) {
        setStep('compliance');
      } else {
        setStep('review');
      }
    },
    onError: (e: any) => toast.error(e.response?.data?.message ?? 'Transfer initiation failed'),
  });

  const confirmTransfer = useMutation({
    mutationFn: () => api.post(`/diaspora/transfer/${transfer?.id}/confirm`),
    onSuccess: () => { setStep('done'); toast.success('Transfer submitted successfully'); },
    onError:   () => toast.error('Transfer confirmation failed'),
  });

  const selectedRate = corridor
    ? rates?.find((r: any) => r.toCurrency === corridor.to)
    : null;
  const amountNum   = parseFloat((amount || '').replace(/[^0-9.]/g, '')) || 0;
  const converted   = selectedRate ? (amountNum * selectedRate.rate).toFixed(2) : '—';
  const fee         = selectedRate ? (amountNum * 0.005).toFixed(2) : '—';

  const handleContinue = async () => {
    if (!amountNum || amountNum < 100) return toast.error('Enter an amount of at least £100');
    if (amountNum > 50000) return toast.error('Maximum £50,000 per transaction');
    if (!recipient.name.trim()) return toast.error('Enter the recipient full name');
    if (!recipient.bankName.trim()) return toast.error('Select or enter the recipient bank');
    if (!recipient.accountNumber.trim()) return toast.error('Enter the recipient account number');
    if (!recipient.sortCode.trim()) return toast.error('Enter the sort code or SWIFT/BIC code');

    if (saveRecipient && recipient.accountNumber.trim()) {
      try {
        await api.post('/diaspora/recipients', {
          name: recipient.name.trim(),
          accountNumber: recipient.accountNumber.trim(),
          bankName: recipient.bankName.trim(),
          swift: recipient.sortCode.trim(),
          currency: corridor?.to,
        });
        toast.success('Recipient saved to your address book');
      } catch {
        // Non-fatal — proceed with the transfer regardless
      }
    }
    initiateTransfer.mutate();
  };

  const onBankChange = (val: string) => {
    setSelectedBank(val);
    if (val === '__other__') {
      setRecipient(p => ({ ...p, bankName: '', sortCode: '' }));
    } else {
      const b = (SUPPORTED_BANKS[corridor?.to ?? ''] ?? []).find(x => x.name === val);
      if (b) setRecipient(p => ({ ...p, bankName: b.name, sortCode: b.swift }));
    }
  };

  const bankOptions = corridor ? (SUPPORTED_BANKS[corridor.to] ?? []) : [];
  const isKnownBank = selectedBank !== '' && selectedBank !== '__other__';

  return (
    <DashboardShell
      title="Diaspora Services"
      subtitle="Cross-border property finance for diaspora investors"
    >
      <div className="page-container max-w-2xl">
        <SectionGuide
          title="Send money directly to property"
          body="Pay rent or property costs for family or investment properties in Nigeria, Ghana, Kenya, South Africa, or the UAE — directly from your UK bank account. nextroof handles FX at live rates with no hidden markup. Full audit trail and tax documents provided for both parties."
          storageKey="diaspora-intro"
        />

        {/* Step indicator */}
        <div className="flex items-center gap-2 mb-6 text-xs font-semibold">
          {(['corridor','amount','review','done'] as Step[]).map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                step === s ? 'bg-teal-500 text-white' :
                step === 'compliance' && s === 'review' ? 'bg-teal-100 text-teal-700' :
                ['corridor','amount','review','done'].indexOf(step as Step) > i ? 'bg-teal-100 text-teal-700' :
                'bg-slate-100 text-slate-400'
              }`}>{i+1}</div>
              <span className={step === s || (step === 'compliance' && s === 'review') ? 'text-teal-700' : 'text-slate-400'}>
                {s === 'corridor' ? 'Destination' : s === 'amount' ? 'Amount' : s === 'review' ? 'Review' : 'Done'}
              </span>
              {i < 3 && <ChevronRight className="w-3 h-3 text-slate-300"/>}
            </div>
          ))}
        </div>

        {/* ── Step 1: Choose corridor ── */}
        {step === 'corridor' && (
          <div className="space-y-3">
            <h2 className="font-bold text-slate-900 mb-4">Choose destination market</h2>
            {CORRIDORS.map(c => {
              const rate = rates?.find((r: any) => r.toCurrency === c.to);
              return (
                <button
                  key={c.to}
                  onClick={() => { setCorridor(c); setSelectedBank(''); setRecipient(p => ({ ...p, bankName: '', sortCode: '' })); setStep('amount'); }}
                  className="w-full flex items-center gap-4 p-4 card card-hover text-left"
                >
                  <span className="text-3xl">{c.flag}</span>
                  <div className="flex-1">
                    <p className="font-semibold text-slate-900">{c.country}</p>
                    <p className="text-xs text-slate-500">{c.dest}</p>
                  </div>
                  <div className="text-right">
                    {rate ? (
                      <>
                        <p className="font-mono font-bold text-slate-900 text-sm">
                          1 GBP = {rate.rate.toLocaleString()} {c.to}
                        </p>
                        <p className="text-xs text-teal-600 font-semibold">Live rate</p>
                      </>
                    ) : (
                      <span className="spinner w-4 h-4"/>
                    )}
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400"/>
                </button>
              );
            })}
          </div>
        )}

        {/* ── Step 2: Amount & purpose ── */}
        {step === 'amount' && corridor && (
          <div className="space-y-5">
            <button onClick={() => setStep('corridor')} className="text-sm text-teal-600 font-semibold flex items-center gap-1">
              ← Change destination
            </button>
            <div className="card p-5">
              <div className="flex items-center gap-3 mb-4">
                <span className="text-2xl">{corridor.flag}</span>
                <div>
                  <p className="font-bold text-slate-900">{corridor.country}</p>
                  {selectedRate && (
                    <p className="text-xs text-slate-500">
                      1 GBP = {selectedRate.rate.toLocaleString()} {corridor.to} &nbsp;·&nbsp;
                      <span className="text-teal-600 font-semibold">Fee: 0.5%</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 mb-1.5">
                    Amount (GBP)
                    <FieldHelp text="The GBP amount you wish to send. Minimum £100, maximum £50,000 per transaction." position="right"/>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-bold">£</span>
                    <input
                      type="number" value={amount} onChange={e => setAmount(e.target.value)}
                      placeholder="0.00" min="100" max="50000"
                      className="input w-full pl-7 font-mono text-lg"
                    />
                  </div>
                  {amountNum > 0 && (
                    <div className="mt-2 p-3 bg-slate-50 rounded-xl grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <p className="text-xs text-slate-500">You send</p>
                        <p className="font-bold text-slate-900">£{amountNum.toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Recipient gets</p>
                        <p className="font-bold text-teal-700">{parseFloat(converted).toLocaleString()} {corridor.to}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Our fee</p>
                        <p className="font-semibold text-slate-700">£{fee}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Total deducted</p>
                        <p className="font-semibold text-slate-700">£{(amountNum + parseFloat(fee || '0')).toFixed(2)}</p>
                      </div>
                    </div>
                  )}
                  <InlineHint text="The rate you see is what the recipient receives — no hidden markup." type="info"/>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 mb-1.5">
                    Payment purpose
                    <FieldHelp text="Required for regulatory compliance. Choose the option that best describes why you're sending funds."/>
                  </label>
                  <select value={purpose} onChange={e => setPurpose(e.target.value)} className="select w-full">
                    <option value="rent_payment">Rent payment</option>
                    <option value="property_purchase">Property purchase</option>
                    <option value="maintenance">Maintenance / repairs</option>
                    <option value="mortgage_payment">Mortgage payment</option>
                    <option value="family_support">Family support</option>
                    <option value="investment">Investment</option>
                  </select>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900 mb-3">Recipient details</h3>

                  {savedRecipients.length > 0 && (
                    <div className="mb-3 p-3 rounded-xl bg-teal-50/60 border border-teal-100 flex items-center gap-2">
                      <Bookmark className="w-4 h-4 text-teal-600 flex-shrink-0"/>
                      <div className="flex-1">
                        <label className="text-xs font-semibold text-teal-700 mb-1 block">Use a saved recipient</label>
                        <div className="flex gap-2">
                          <select
                            value={selectedSavedId}
                            onChange={e => { setSelectedSavedId(e.target.value); if (e.target.value) loadSavedRecipient(e.target.value); }}
                            className="select w-full text-sm"
                          >
                            <option value="">— Enter new recipient —</option>
                            {savedRecipients.map(r => (
                              <option key={r.id} value={r.id}>
                                {r.name} · {r.bankName ?? r.currency ?? ''} {r.accountMasked ? `(${r.accountMasked})` : ''}
                              </option>
                            ))}
                          </select>
                          {selectedSavedId && (
                            <button
                              type="button"
                              onClick={() => removeSavedRecipient(selectedSavedId)}
                              className="btn btn-secondary px-2.5 text-slate-500"
                              title="Remove saved recipient"
                            >
                              <Trash2 className="w-4 h-4"/>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1 block">Full name</label>
                      <input
                        value={recipient.name}
                        onChange={e => setRecipient(p => ({ ...p, name: e.target.value }))}
                        placeholder="John Doe"
                        className="input w-full text-sm"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1 block">Bank</label>
                      {corridor ? (
                        <select
                          value={selectedBank}
                          onChange={e => onBankChange(e.target.value)}
                          className="select w-full text-sm"
                        >
                          <option value="">Select bank…</option>
                          {bankOptions.map(b => (
                            <option key={b.swift} value={b.name}>{b.name}</option>
                          ))}
                          <option value="__other__">Other (enter manually)</option>
                        </select>
                      ) : (
                        <input
                          value={recipient.bankName}
                          onChange={e => setRecipient(p => ({ ...p, bankName: e.target.value }))}
                          placeholder="First Bank"
                          className="input w-full text-sm"
                        />
                      )}
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1 block">Account number</label>
                      <input
                        value={recipient.accountNumber}
                        onChange={e => setRecipient(p => ({ ...p, accountNumber: e.target.value }))}
                        placeholder="0123456789"
                        className="input w-full text-sm"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1 block">
                        {isKnownBank ? 'SWIFT / BIC' : 'Sort code / SWIFT'}
                      </label>
                      <input
                        value={recipient.sortCode}
                        onChange={e => setRecipient(p => ({ ...p, sortCode: e.target.value }))}
                        placeholder="SWIFT/BIC or sort code"
                        readOnly={isKnownBank}
                        className={`input w-full text-sm font-mono ${isKnownBank ? 'bg-slate-100 text-slate-500' : ''}`}
                      />
                    </div>
                  </div>
                  {isKnownBank && (
                    <p className="text-xs text-slate-400 mt-1.5">
                      SWIFT/BIC is pre-filled for {recipient.bankName}.
                    </p>
                  )}
                </div>

                <label className="flex items-center gap-2 text-sm text-slate-600 mt-1 mb-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveRecipient}
                    onChange={e => setSaveRecipient(e.target.checked)}
                    className="w-4 h-4 accent-teal-600"
                  />
                  Save this recipient to my address book for future transfers
                </label>

                <button
                  onClick={handleContinue}
                  disabled={initiateTransfer.isPending}
                  className="btn-teal w-full gap-2 disabled:opacity-40"
                >
                  {initiateTransfer.isPending ? <><span className="spinner w-4 h-4"/>Processing…</> : <>Continue <ArrowRight className="w-4 h-4"/></>}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── Step 3: Review ── */}
        {(step === 'review' || step === 'compliance') && transfer && (
          <div className="space-y-4">
            {step === 'compliance' && (
              <div className="card p-5 bg-amber-50 border-amber-200">
                <h2 className="font-bold text-amber-900 flex items-center gap-2 mb-3">
                  <Shield className="w-5 h-5"/> Compliance check required
                </h2>
                <p className="text-sm text-amber-800 mb-3">
                  This transfer requires additional documentation due to regulatory thresholds.
                </p>
                <ul className="space-y-2 mb-4">
                  {(transfer.complianceRequirements ?? []).map((req: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-amber-700">
                      <FileText className="w-4 h-4 flex-shrink-0 mt-0.5"/>
                      {req}
                    </li>
                  ))}
                </ul>
                <InlineHint text="Our compliance team reviews within 1 business day. You will be notified by email." type="info"/>
              </div>
            )}

            <div className="card p-5">
              <h2 className="font-bold text-slate-900 mb-4">Transfer summary</h2>
              {[
                { label: 'Amount', value: `£${amountNum.toLocaleString()} GBP` },
                { label: 'Recipient receives', value: `${parseFloat(converted).toLocaleString()} ${corridor?.to}` },
                { label: 'Exchange rate', value: selectedRate ? `1 GBP = ${selectedRate.rate} ${corridor?.to}` : '—' },
                { label: 'Fee', value: `£${fee}` },
                { label: 'Purpose', value: purpose.replace(/_/g, ' ') },
                { label: 'Recipient', value: recipient.name },
                { label: 'Bank', value: recipient.bankName },
                { label: 'Account number', value: recipient.accountNumber },
                { label: 'Sort code / SWIFT', value: recipient.sortCode },
              ].map(row => (
                <div key={row.label} className="flex justify-between py-2 border-b border-slate-100 last:border-0 text-sm">
                  <span className="text-slate-500">{row.label}</span>
                  <span className="font-semibold text-slate-900">{row.value}</span>
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <button onClick={() => setStep('amount')} className="btn btn-secondary flex-1">Back</button>
              <button
                onClick={() => confirmTransfer.mutate()}
                disabled={confirmTransfer.isPending}
                className="btn-teal flex-1 gap-2"
              >
                {confirmTransfer.isPending ? <><span className="spinner w-4 h-4"/>Confirming…</> : <>Confirm transfer</>}
              </button>
            </div>
          </div>
        )}

        {/* ── Step 4: Done ── */}
        {step === 'done' && (
          <div className="card p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-green-50 flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-green-600"/>
            </div>
            <h2 className="font-bold text-xl text-slate-900 mb-2">Transfer submitted</h2>
            <p className="text-slate-500 mb-6">
              Your transfer of £{amountNum.toLocaleString()} to {corridor?.country} has been submitted.
              The recipient will receive funds within 1–2 business days.
            </p>
            <button
              onClick={() => { setStep('corridor'); setAmount(''); setCorridor(null); setTransfer(null); setSelectedBank(''); setRecipient({ name: '', accountNumber: '', bankName: '', sortCode: '' }); setPurpose('rent_payment'); }}
              className="btn-teal gap-2"
            >
              Send another transfer
            </button>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
