'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, ArrowRight, CheckCircle, AlertTriangle, FileText, Send,
  Calculator, Info,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button } from '@/components/ui/index';
import { createMtdVatReturn, submitMtdReturn } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const fmtMoney = (v: number) => `£${Number(v || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

interface VatBox {
  number: number;
  label: string;
  hint: string;
  key: string;
  auto?: boolean;
  readOnly?: boolean;
}

const VAT_BOXES: VatBox[] = [
  { number: 1, label: 'VAT due on sales', hint: 'Output VAT charged on sales and other supplies', key: 'box1' },
  { number: 2, label: 'VAT due on acquisitions', hint: 'VAT due on goods received from EU (post-Brexit usually £0)', key: 'box2' },
  { number: 3, label: 'Total VAT due', hint: 'Box 1 + Box 2', key: 'box3', auto: true, readOnly: true },
  { number: 4, label: 'VAT reclaimed on purchases', hint: 'Input VAT on business purchases you can reclaim', key: 'box4' },
  { number: 5, label: 'Net VAT to pay', hint: 'Box 3 − Box 4 (negative = HMRC owes you)', key: 'box5', auto: true, readOnly: true },
  { number: 6, label: 'Total value of sales (ex VAT)', hint: 'Value of all sales and other supplies excluding VAT', key: 'box6' },
  { number: 7, label: 'Total value of purchases (ex VAT)', hint: 'Value of all purchases and other costs excluding VAT', key: 'box7' },
  { number: 8, label: 'Value of goods supplied to EU (ex VAT)', hint: 'Total value of goods you sent from the UK to EU countries', key: 'box8' },
  { number: 9, label: 'Value of goods received from EU (ex VAT)', hint: 'Total value of goods you received from EU countries', key: 'box9' },
];

const PERIOD_OPTIONS = [
  { key: '24A1', label: 'Jan–Mar 2024' },
  { key: '24A2', label: 'Apr–Jun 2024' },
  { key: '24A3', label: 'Jul–Sep 2024' },
  { key: '24A4', label: 'Oct–Dec 2024' },
  { key: '25A1', label: 'Jan–Mar 2025' },
  { key: '25A2', label: 'Apr–Jun 2025' },
  { key: '25A3', label: 'Jul–Sep 2025' },
  { key: '25A4', label: 'Oct–Dec 2025' },
  { key: '26A1', label: 'Jan–Mar 2026' },
  { key: '26A2', label: 'Apr–Jun 2026' },
  { key: '26A3', label: 'Jul–Sep 2026' },
  { key: '26A4', label: 'Oct–Dec 2026' },
];

function NumberInput({ label, hint, value, onChange, disabled, prefix }: {
  label: string; hint: string; value: number; onChange: (v: number) => void;
  disabled?: boolean; prefix?: string;
}) {
  return (
    <div className={`p-4 rounded-xl border ${disabled ? 'bg-slate-50 border-slate-200' : 'bg-white border-slate-200 focus-within:border-teal-400 focus-within:ring-2 focus-within:ring-teal-100'} transition-all`}>
      <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
      <p className="text-xs text-slate-400 mb-2">{hint}</p>
      <div className="flex items-center gap-2">
        {prefix && <span className="text-lg font-semibold text-slate-400">{prefix}</span>}
        <input
          type="number"
          step="0.01"
          min="0"
          value={value || ''}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          disabled={disabled}
          className={`w-full text-right text-xl font-bold ${disabled ? 'text-slate-500 bg-transparent' : 'text-slate-900 bg-transparent'} outline-none border-0 p-0 focus:ring-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
        />
      </div>
    </div>
  );
}

function BoxDisplay({ number, label, value }: { number: number; label: string; value: number }) {
  return (
    <div className="flex items-center justify-between py-3 px-4 bg-slate-50 rounded-xl">
      <div className="flex items-center gap-3">
        <span className="w-8 h-8 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center text-sm font-bold">{number}</span>
        <span className="text-sm text-slate-700 font-medium">{label}</span>
      </div>
      <span className="text-lg font-bold text-slate-900 font-mono">{fmtMoney(value)}</span>
    </div>
  );
}

export default function VatReturnWizardPage() {
  const [step, setStep] = useState(1);
  const [vrn, setVrn] = useState('');
  const [periodKey, setPeriodKey] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [boxes, setBoxes] = useState<Record<string, number>>({
    box1: 0, box2: 0, box3: 0, box4: 0, box5: 0,
    box6: 0, box7: 0, box8: 0, box9: 0,
  });
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<any>(null);
  const qc = useQueryClient();

  const box3 = (boxes.box1 || 0) + (boxes.box2 || 0);
  const box5 = box3 - (boxes.box4 || 0);

  const handleBoxChange = (key: string, value: number) => {
    setBoxes(prev => ({ ...prev, [key]: value }));
  };

  const createReturn = useMutation({
    mutationFn: () => createMtdVatReturn({
      vrn: vrn || undefined,
      periodKey,
      periodStart,
      periodEnd,
      totalSales: boxes.box6 || 0,
      totalExempt: 0,
      totalVatDue: box3,
      totalVatReclaimed: boxes.box4 || 0,
      netVatDue: box5,
    }),
    onSuccess: (data) => {
      setCreatedId(data.id);
      toast.success('VAT return saved as draft');
      setStep(4);
    },
    onError: () => toast.error('Failed to create VAT return'),
  });

  const submitToHmrc = useMutation({
    mutationFn: () => submitMtdReturn(createdId!),
    onSuccess: (data) => {
      setSubmitResult(data);
      qc.invalidateQueries({ queryKey: ['mtd-returns'] });
      if (data?.hmrcStatus === 'accepted') {
        toast.success('VAT return accepted by HMRC!');
      } else if (data?.hmrcStatus === 'rejected') {
        toast.error('VAT return rejected by HMRC');
      } else {
        toast.success('VAT return submitted to HMRC');
      }
    },
    onError: () => toast.error('HMRC submission failed — check your connection'),
  });

  const canProceedStep1 = periodKey && periodStart && periodEnd;
  const canProceedStep2 = boxes.box6 > 0 || boxes.box1 > 0;

  return (
    <DashboardShell title="VAT Return — 9-Box Wizard" subtitle="Complete and submit your MTD VAT return to HMRC">
      <div className="page-container section-gap max-w-3xl mx-auto">

        {/* Back link */}
        <Link href="/dashboard/mtd" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-teal-600 transition-colors mb-6">
          <ArrowLeft className="w-4 h-4" /> Back to MTD Compliance
        </Link>

        {/* Progress steps */}
        <div className="flex items-center gap-3 mb-8">
          {[
            { n: 1, label: 'Period' },
            { n: 2, label: 'VAT Boxes' },
            { n: 3, label: 'Review' },
            { n: 4, label: 'Result' },
          ].map((s, i) => (
            <div key={s.n} className="flex items-center gap-3">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                step >= s.n ? 'bg-teal-500 text-white' : 'bg-slate-200 text-slate-500'
              }`}>
                {step > s.n ? <CheckCircle className="w-4 h-4" /> : s.n}
              </div>
              <span className={`text-sm font-medium ${step === s.n ? 'text-teal-600' : 'text-slate-400'}`}>{s.label}</span>
              {i < 3 && <div className={`w-8 h-0.5 ${step > s.n ? 'bg-teal-400' : 'bg-slate-200'}`} />}
            </div>
          ))}
        </div>

        {/* Step 1: Period Selection */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="card p-6">
              <h2 className="text-lg font-bold text-slate-900 mb-1">Select VAT Period</h2>
              <p className="text-sm text-slate-500 mb-4">Choose the period you&apos;re filing for and enter your VRN</p>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">VRN (VAT Registration Number)</label>
                  <input
                    type="text"
                    value={vrn}
                    onChange={(e) => setVrn(e.target.value.replace(/\D/g, '').slice(0, 9))}
                    placeholder="e.g. 123456789"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 text-lg font-mono focus:border-teal-400 focus:ring-2 focus:ring-teal-100 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Period Key *</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {PERIOD_OPTIONS.map(p => (
                      <button
                        key={p.key}
                        onClick={() => setPeriodKey(p.key)}
                        className={`p-3 rounded-xl text-sm font-medium border transition-all ${
                          periodKey === p.key
                            ? 'bg-teal-50 border-teal-300 text-teal-700'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        <span className="font-mono text-xs text-slate-400 block">{p.key}</span>
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Period Start *</label>
                    <input
                      type="date"
                      value={periodStart}
                      onChange={(e) => setPeriodStart(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:border-teal-400 focus:ring-2 focus:ring-teal-100 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Period End *</label>
                    <input
                      type="date"
                      value={periodEnd}
                      onChange={(e) => setPeriodEnd(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:border-teal-400 focus:ring-2 focus:ring-teal-100 outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button variant="primary" rightIcon={<ArrowRight className="w-4 h-4" />} onClick={() => setStep(2)} disabled={!canProceedStep1}>
                Next — Enter VAT Boxes
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: VAT Boxes */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="card p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center">
                  <Calculator className="w-5 h-5 text-teal-600" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">VAT Return — 9 Boxes</h2>
                  <p className="text-sm text-slate-500">Enter the values for each box. Boxes 3 and 5 are calculated automatically.</p>
                </div>
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl mb-4 flex items-start gap-2">
                <Info className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-blue-700">All values are in GBP. Enter 0 for boxes that don&apos;t apply to your business.</p>
              </div>

              <div className="space-y-3">
                {/* Row: Boxes 1-2 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <NumberInput label="Box 1 — VAT due on sales" hint="Output VAT charged" value={boxes.box1} onChange={(v) => handleBoxChange('box1', v)} prefix="£" />
                  <NumberInput label="Box 2 — VAT due on acquisitions" hint="From EU (usually £0)" value={boxes.box2} onChange={(v) => handleBoxChange('box2', v)} prefix="£" />
                </div>

                {/* Box 3 (auto) */}
                <div className="p-4 rounded-xl bg-teal-50 border border-teal-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-teal-800">Box 3 — Total VAT due</p>
                      <p className="text-xs text-teal-600">Box 1 + Box 2 (auto-calculated)</p>
                    </div>
                    <span className="text-2xl font-bold text-teal-700 font-mono">{fmtMoney(box3)}</span>
                  </div>
                </div>

                {/* Box 4 */}
                <NumberInput label="Box 4 — VAT reclaimed on purchases" hint="Input VAT on business purchases" value={boxes.box4} onChange={(v) => handleBoxChange('box4', v)} prefix="£" />

                {/* Box 5 (auto) */}
                <div className={`p-4 rounded-xl border ${box5 >= 0 ? 'bg-amber-50 border-amber-200' : 'bg-green-50 border-green-200'}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className={`text-sm font-semibold ${box5 >= 0 ? 'text-amber-800' : 'text-green-800'}`}>
                        Box 5 — Net VAT {box5 >= 0 ? 'to pay' : 'owed to you'}
                      </p>
                      <p className={`text-xs ${box5 >= 0 ? 'text-amber-600' : 'text-green-600'}`}>Box 3 − Box 4 (auto-calculated)</p>
                    </div>
                    <span className={`text-2xl font-bold font-mono ${box5 >= 0 ? 'text-amber-700' : 'text-green-700'}`}>{fmtMoney(Math.abs(box5))}</span>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-3" />

                {/* Row: Boxes 6-7 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <NumberInput label="Box 6 — Total value of sales (ex VAT)" hint="All sales excluding VAT" value={boxes.box6} onChange={(v) => handleBoxChange('box6', v)} prefix="£" />
                  <NumberInput label="Box 7 — Total value of purchases (ex VAT)" hint="All purchases excluding VAT" value={boxes.box7} onChange={(v) => handleBoxChange('box7', v)} prefix="£" />
                </div>

                {/* Row: Boxes 8-9 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <NumberInput label="Box 8 — Goods to EU (ex VAT)" hint="Goods you sent to EU countries" value={boxes.box8} onChange={(v) => handleBoxChange('box8', v)} prefix="£" />
                  <NumberInput label="Box 9 — Goods from EU (ex VAT)" hint="Goods you received from EU" value={boxes.box9} onChange={(v) => handleBoxChange('box9', v)} prefix="£" />
                </div>
              </div>
            </div>

            <div className="flex justify-between">
              <Button variant="secondary" leftIcon={<ArrowLeft className="w-4 h-4" />} onClick={() => setStep(1)}>
                Back
              </Button>
              <Button variant="primary" rightIcon={<ArrowRight className="w-4 h-4" />} onClick={() => setStep(3)} disabled={!canProceedStep2}>
                Next — Review
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Review */}
        {step === 3 && (
          <div className="space-y-6">
            <div className="card p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Review Your VAT Return</h2>
                  <p className="text-sm text-slate-500">Check all values before submitting to HMRC</p>
                </div>
              </div>

              <div className="space-y-2 mb-4">
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                  <span className="text-sm text-slate-600">Period</span>
                  <span className="text-sm font-bold font-mono text-slate-900">{periodKey}</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                  <span className="text-sm text-slate-600">Period</span>
                  <span className="text-sm font-medium text-slate-900">{periodStart} → {periodEnd}</span>
                </div>
                {vrn && (
                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                    <span className="text-sm text-slate-600">VRN</span>
                    <span className="text-sm font-bold font-mono text-slate-900">{vrn}</span>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <BoxDisplay number={1} label="VAT due on sales" value={boxes.box1} />
                <BoxDisplay number={2} label="VAT due on acquisitions" value={boxes.box2} />
                <BoxDisplay number={3} label="Total VAT due" value={box3} />
                <BoxDisplay number={4} label="VAT reclaimed on purchases" value={boxes.box4} />
                <BoxDisplay number={5} label={box5 >= 0 ? 'Net VAT to pay' : 'Net VAT owed'} value={Math.abs(box5)} />
                <BoxDisplay number={6} label="Total sales (ex VAT)" value={boxes.box6} />
                <BoxDisplay number={7} label="Total purchases (ex VAT)" value={boxes.box7} />
                <BoxDisplay number={8} label="Goods to EU (ex VAT)" value={boxes.box8} />
                <BoxDisplay number={9} label="Goods from EU (ex VAT)" value={boxes.box9} />
              </div>
            </div>

            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-amber-800">Important</p>
                <p className="text-xs text-amber-600 mt-0.5">
                  Once submitted, you cannot amend this return. If you need to make changes, you&apos;ll need to submit an adjustment through HMRC.
                </p>
              </div>
            </div>

            <div className="flex justify-between">
              <Button variant="secondary" leftIcon={<ArrowLeft className="w-4 h-4" />} onClick={() => setStep(2)}>
                Back
              </Button>
              <Button variant="primary" leftIcon={<FileText className="w-4 h-4" />} onClick={() => createReturn.mutate()} loading={createReturn.isPending}>
                Save Draft & Submit
              </Button>
            </div>
          </div>
        )}

        {/* Step 4: Result */}
        {step === 4 && (
          <div className="space-y-6">
            <div className="card p-6 text-center">
              {submitResult?.hmrcStatus === 'accepted' ? (
                <>
                  <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
                    <CheckCircle className="w-8 h-8 text-green-600" />
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 mb-2">VAT Return Accepted</h2>
                  <p className="text-sm text-slate-500 mb-4">HMRC has accepted your VAT return submission.</p>
                  <div className="inline-flex flex-col gap-1 bg-slate-50 rounded-xl p-4 text-sm">
                    <span className="text-slate-600">HMRC Transaction ID: <span className="font-mono font-bold text-slate-900">{submitResult.hmrcSubmissionId || '—'}</span></span>
                    <span className="text-slate-600">Net VAT: <span className="font-bold text-slate-900">{fmtMoney(Math.abs(submitResult.netVatDue || 0))}</span></span>
                  </div>
                </>
              ) : submitResult?.hmrcStatus === 'rejected' ? (
                <>
                  <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
                    <AlertTriangle className="w-8 h-8 text-red-600" />
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 mb-2">VAT Return Rejected</h2>
                  <p className="text-sm text-slate-500">HMRC rejected this return. Please check your values and try again.</p>
                </>
              ) : (
                <>
                  <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-4">
                    <FileText className="w-8 h-8 text-blue-600" />
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 mb-2">VAT Return Saved</h2>
                  <p className="text-sm text-slate-500">Your return has been saved as a draft. You can submit it to HMRC from the MTD dashboard.</p>
                </>
              )}
            </div>

            <div className="flex justify-center gap-3">
              <Link href="/dashboard/mtd">
                <Button variant="primary">Back to MTD Dashboard</Button>
              </Link>
              {!submitResult?.hmrcStatus && createdId && (
                <Button
                  variant="secondary"
                  leftIcon={<Send className="w-4 h-4" />}
                  onClick={() => submitToHmrc.mutate()}
                  loading={submitToHmrc.isPending}
                >
                  Submit to HMRC
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
