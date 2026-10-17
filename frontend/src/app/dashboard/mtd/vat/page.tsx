'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, ArrowRight, CheckCircle, AlertTriangle, FileText, Send,
  Calculator, Info, RefreshCw, Lock,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button } from '@/components/ui/index';
import { createMtdVatReturn, submitMtdReturn, getQuarterlyTotals } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const fmtMoney = (v: number) => `£${Number(v || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Period key is intentionally not shown to end-users (HMRC requirement).
// It is used internally only for submission.
interface PeriodOption { key: string; label: string; taxYear: string; quarter: string; }

const PERIOD_OPTIONS: PeriodOption[] = [
  { key: '24A1', label: 'January to March 2024',    taxYear: '2023-24', quarter: 'Q1' },
  { key: '24A2', label: 'April to June 2024',        taxYear: '2024-25', quarter: 'Q1' },
  { key: '24A3', label: 'July to September 2024',    taxYear: '2024-25', quarter: 'Q2' },
  { key: '24A4', label: 'October to December 2024',  taxYear: '2024-25', quarter: 'Q3' },
  { key: '25A1', label: 'January to March 2025',     taxYear: '2024-25', quarter: 'Q4' },
  { key: '25A2', label: 'April to June 2025',        taxYear: '2025-26', quarter: 'Q1' },
  { key: '25A3', label: 'July to September 2025',    taxYear: '2025-26', quarter: 'Q2' },
  { key: '25A4', label: 'October to December 2025',  taxYear: '2025-26', quarter: 'Q3' },
  { key: '26A1', label: 'January to March 2026',     taxYear: '2025-26', quarter: 'Q4' },
  { key: '26A2', label: 'April to June 2026',        taxYear: '2026-27', quarter: 'Q1' },
  { key: '26A3', label: 'July to September 2026',    taxYear: '2026-27', quarter: 'Q2' },
  { key: '26A4', label: 'October to December 2026',  taxYear: '2026-27', quarter: 'Q3' },
];

// Legal declaration text mandated by HMRC (VAT MTD end-to-end service guide)
const LEGAL_DECLARATION =
  'When you submit this VAT information you are making a legal declaration that the information is true and complete. A false declaration can result in prosecution.';

interface BoxInputProps {
  boxNum: number;
  label: string;
  hint: string;
  value: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  wholeNumberOnly?: boolean;
  fromRecords?: boolean;
  required?: boolean;
  invalid?: boolean;
  errorMessage?: string;
}

function BoxInput({
  boxNum,
  label,
  hint,
  value,
  onChange,
  disabled,
  wholeNumberOnly,
  fromRecords,
  required = false,
  invalid = false,
  errorMessage,
}: BoxInputProps) {
  const isError = invalid || (required && (value === undefined || value === null || isNaN(value)));
  const hintId = `box${boxNum}-hint`;
  const errorId = `box${boxNum}-error`;

  return (
    <div className={`p-4 rounded-xl border transition-all ${
      disabled
        ? 'bg-slate-50 border-slate-200'
        : isError
          ? 'bg-red-50/30 border-red-300 focus-within:border-red-400 focus-within:ring-2 focus-within:ring-red-100'
          : 'bg-white border-slate-200 focus-within:border-teal-400 focus-within:ring-2 focus-within:ring-teal-100'
    }`}>
      <div className="flex items-center gap-2 mb-1">
        <span className="w-6 h-6 rounded-md bg-teal-100 text-teal-700 flex items-center justify-center text-xs font-bold flex-shrink-0">
          {boxNum}
        </span>
        <label htmlFor={`box-input-${boxNum}`} className="text-sm font-medium text-slate-700">
          {label} {required && <span className="text-red-500" aria-hidden="true">*</span>}
        </label>
        {fromRecords && (
          <span className="ml-auto text-xs bg-teal-50 text-teal-600 border border-teal-200 rounded px-1.5 py-0.5 flex items-center gap-1">
            <Lock className="w-2.5 h-2.5" /> From records
          </span>
        )}
        {disabled && !fromRecords && (
          <span className="ml-auto text-xs bg-slate-100 text-slate-500 rounded px-1.5 py-0.5 flex items-center gap-1">
            <Calculator className="w-2.5 h-2.5" /> Auto-calculated
          </span>
        )}
      </div>
      <p id={hintId} className="text-xs text-slate-500 mb-2 ml-8">{hint}</p>
      <div className="flex items-center gap-2 ml-8">
        <span className="text-lg font-semibold text-slate-400">£</span>
        <input
          id={`box-input-${boxNum}`}
          type="number"
          step={wholeNumberOnly ? '1' : '0.01'}
          min="0"
          value={value || ''}
          onChange={(e) => {
            const raw = parseFloat(e.target.value) || 0;
            onChange(wholeNumberOnly ? Math.round(raw) : raw);
          }}
          disabled={disabled}
          required={required}
          aria-required={required ? 'true' : 'false'}
          aria-invalid={isError ? 'true' : 'false'}
          aria-label={`Box ${boxNum} — ${label}`}
          aria-describedby={`${hintId}${isError && errorMessage ? ` ${errorId}` : ''}`}
          className={`w-full text-right text-xl font-bold outline-none border-0 p-0 focus:ring-0 bg-transparent
            [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none
            ${disabled ? 'text-slate-500' : isError ? 'text-red-900' : 'text-slate-900'}`}
        />
      </div>
      {isError && errorMessage && (
        <p id={errorId} role="alert" className="text-xs text-red-600 mt-2 ml-8 font-medium">
          {errorMessage}
        </p>
      )}
    </div>
  );
}

function AutoBox({ boxNum, label, hint, value, positive = true }: {
  boxNum: number; label: string; hint: string; value: number; positive?: boolean;
}) {
  const colour = positive
    ? 'bg-teal-50 border-teal-200 text-teal-800 text-teal-600 text-teal-700'
    : value >= 0 ? 'bg-amber-50 border-amber-200 text-amber-800 text-amber-600 text-amber-700'
    : 'bg-green-50 border-green-200 text-green-800 text-green-600 text-green-700';
  const [bg, border, heading, sub, amount] = colour.split(' ');
  return (
    <div className={`p-4 rounded-xl border ${bg} ${border}`}>
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <span className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold flex-shrink-0 ${positive ? 'bg-teal-200 text-teal-800' : value >= 0 ? 'bg-amber-200 text-amber-800' : 'bg-green-200 text-green-800'}`}>
              {boxNum}
            </span>
            <p className={`text-sm font-semibold ${heading}`}>{label}</p>
          </div>
          <p className={`text-xs ml-8 ${sub}`}>{hint}</p>
        </div>
        <span className={`text-2xl font-bold font-mono ${amount}`}>{fmtMoney(Math.abs(value))}</span>
      </div>
    </div>
  );
}

function ReviewRow({ label, value, mono = false }: { label: string; value: any; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-slate-100 last:border-0">
      <span className="text-sm text-slate-500">{label}</span>
      <span className={`text-sm font-semibold text-slate-900 ${mono ? 'font-mono' : ''}`}>{value}</span>
    </div>
  );
}

export default function VatReturnWizardPage() {
  const [step, setStep] = useState(1);
  const [vrn, setVrn] = useState('');
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodOption | null>(null);
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [boxes, setBoxes] = useState<Record<string, number>>({
    box1: 0, box2: 0, box3: 0, box4: 0, box5: 0,
    box6: 0, box7: 0, box8: 0, box9: 0,
  });
  const [populatedFromRecords, setPopulatedFromRecords] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<any>(null);
  const [declared, setDeclared] = useState(false); // Legal declaration gate
  const qc = useQueryClient();

  // Auto-derived boxes — always calculated, never manually set
  const box3 = (boxes.box1 || 0) + (boxes.box2 || 0);
  const box5Raw = box3 - (boxes.box4 || 0);
  // Box 5 cannot be negative per HMRC spec — minimum is 0.00
  const box5Display = Math.max(0, box5Raw);

  const handleBoxChange = (key: string, value: number) => {
    setBoxes(prev => ({ ...prev, [key]: value }));
  };

  // ── Auto-populate from digital records ───────────────────────────
  const { refetch: fetchRecords, isFetching: loadingRecords } = useQuery({
    queryKey: ['quarterly-totals', selectedPeriod?.taxYear],
    queryFn: () => getQuarterlyTotals(selectedPeriod!.taxYear),
    enabled: false, // manual trigger only
    staleTime: 30_000,
  });

  const handlePopulateFromRecords = async () => {
    if (!selectedPeriod) return;
    try {
      const { data } = await fetchRecords();
      // Map quarterly totals → VAT boxes
      const q = (data?.quarters ?? {})[selectedPeriod.quarter] ?? {};
      const outputVat   = Number(q.vatCharged     || q.outputVat    || 0);
      const inputVat    = Number(q.vatReclaimed    || q.inputVat     || 0);
      const totalSales  = Math.round(Number(q.grossIncome   || q.totalSales  || 0));
      const totalCosts  = Math.round(Number(q.totalExpenses || q.totalCosts  || 0));

      setBoxes(prev => ({
        ...prev,
        box1: outputVat,
        box2: 0, // Post-Brexit EU acquisitions — default 0
        box4: inputVat,
        box6: totalSales,
        box7: totalCosts,
        box8: 0, // EU goods dispatched — user to confirm
        box9: 0, // EU goods acquired — user to confirm
      }));
      setPopulatedFromRecords(true);
      toast.success('VAT boxes populated from your digital records');
    } catch {
      toast.error('Could not load records — please check your financial data for this period');
    }
  };

  const createReturn = useMutation({
    mutationFn: () => createMtdVatReturn({
      vrn: vrn || undefined,
      periodKey: selectedPeriod!.key, // Internal only — not shown to user
      periodStart,
      periodEnd,
      totalSales: boxes.box6 || 0,
      totalExempt: 0,
      totalVatDue: box3,
      totalVatReclaimed: boxes.box4 || 0,
      netVatDue: box5Display,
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

  const canProceedStep1 = selectedPeriod && periodStart && periodEnd;
  const canProceedStep2 = populatedFromRecords && (boxes.box6 > 0 || boxes.box1 > 0);

  return (
    <DashboardShell title="VAT Return — 9-Box Wizard" subtitle="Complete and submit your MTD VAT return to HMRC">
      <div className="page-container section-gap max-w-3xl mx-auto">

        {/* Back link */}
        <Link href="/dashboard/mtd" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-teal-600 transition-colors mb-6">
          <ArrowLeft className="w-4 h-4" /> Back to MTD Compliance
        </Link>

        {/* Progress steps */}
        <nav aria-label="VAT return wizard steps">
          <ol className="flex items-center gap-3 mb-8">
            {[
              { n: 1, label: 'Period' },
              { n: 2, label: 'VAT Figures' },
              { n: 3, label: 'Declaration' },
              { n: 4, label: 'Result' },
            ].map((s, i) => (
              <li key={s.n} className="flex items-center gap-3">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                    step >= s.n ? 'bg-teal-500 text-white' : 'bg-slate-200 text-slate-500'
                  }`}
                  aria-current={step === s.n ? 'step' : undefined}
                >
                  {step > s.n ? <CheckCircle className="w-4 h-4" /> : s.n}
                </div>
                <span className={`text-sm font-medium ${step === s.n ? 'text-teal-600' : 'text-slate-500'}`}>{s.label}</span>
                {i < 3 && <div className={`w-8 h-0.5 ${step > s.n ? 'bg-teal-400' : 'bg-slate-200'}`} />}
              </li>
            ))}
          </ol>
        </nav>

        {/* ── Step 1: Period Selection ─────────────────────────── */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="card p-6">
              <h2 className="text-lg font-bold text-slate-900 mb-1">Select VAT Period</h2>
              <p className="text-sm text-slate-500 mb-4">Choose the quarter you&apos;re filing for and enter your VAT Registration Number</p>

              <div className="space-y-5">
                <div>
                  <label htmlFor="vrn-input" className="block text-sm font-medium text-slate-700 mb-1">
                    VAT Registration Number (VRN)
                  </label>
                  <input
                    id="vrn-input"
                    type="text"
                    value={vrn}
                    onChange={(e) => setVrn(e.target.value.replace(/\D/g, '').slice(0, 9))}
                    placeholder="e.g. 123456789"
                    aria-describedby="vrn-hint"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 text-lg font-mono focus:border-teal-400 focus:ring-2 focus:ring-teal-100 outline-none"
                  />
                  <p id="vrn-hint" className="text-xs text-slate-400 mt-1">9-digit number from your VAT certificate</p>
                </div>

                {/* Period selection — only labels shown, keys are internal */}
                <fieldset>
                  <legend className="block text-sm font-medium text-slate-700 mb-2">Filing Period *</legend>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="VAT filing period">
                    {PERIOD_OPTIONS.map(p => (
                      <button
                        key={p.key}
                        type="button"
                        role="radio"
                        aria-checked={selectedPeriod?.key === p.key}
                        onClick={() => setSelectedPeriod(p)}
                        className={`p-3 rounded-xl text-sm font-medium border transition-all text-left ${
                          selectedPeriod?.key === p.key
                            ? 'bg-teal-50 border-teal-300 text-teal-700'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        {/* Period label only — key intentionally hidden from user (HMRC requirement) */}
                        {p.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="period-start" className="block text-sm font-medium text-slate-700 mb-1">
                      Period Start <span className="text-red-500" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="period-start"
                      type="date"
                      value={periodStart}
                      onChange={(e) => setPeriodStart(e.target.value)}
                      required
                      aria-required="true"
                      aria-invalid={!periodStart && !!selectedPeriod ? 'true' : 'false'}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:border-teal-400 focus:ring-2 focus:ring-teal-100 outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="period-end" className="block text-sm font-medium text-slate-700 mb-1">
                      Period End <span className="text-red-500" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="period-end"
                      type="date"
                      value={periodEnd}
                      onChange={(e) => setPeriodEnd(e.target.value)}
                      required
                      aria-required="true"
                      aria-invalid={!periodEnd && !!selectedPeriod ? 'true' : 'false'}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:border-teal-400 focus:ring-2 focus:ring-teal-100 outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                variant="primary"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => setStep(2)}
                disabled={!canProceedStep1}
              >
                Next — Load VAT Figures
              </Button>
            </div>
          </div>
        )}

        {/* ── Step 2: VAT Boxes (pre-populated from digital records) ── */}
        {step === 2 && (
          <div className="space-y-6">
            {/* Load from records banner */}
            <div className={`p-4 rounded-2xl border flex items-start gap-3 ${
              populatedFromRecords ? 'bg-teal-50 border-teal-200' : 'bg-amber-50 border-amber-200'
            }`}>
              {populatedFromRecords ? (
                <CheckCircle className="w-5 h-5 text-teal-600 flex-shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <p className={`text-sm font-semibold ${populatedFromRecords ? 'text-teal-800' : 'text-amber-800'}`}>
                  {populatedFromRecords ? 'Figures loaded from your digital records' : 'Load figures from your digital records'}
                </p>
                <p className={`text-xs mt-0.5 ${populatedFromRecords ? 'text-teal-600' : 'text-amber-600'}`}>
                  {populatedFromRecords
                    ? 'Values below have been pre-populated. Review carefully and correct only if necessary.'
                    : 'HMRC requires all 9 boxes to be populated from your digital records, not entered manually. Click below to load your figures.'}
                </p>
              </div>
              {!populatedFromRecords && (
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={loadingRecords ? undefined : <RefreshCw className="w-3.5 h-3.5" />}
                  loading={loadingRecords}
                  onClick={handlePopulateFromRecords}
                >
                  Load from Records
                </Button>
              )}
              {populatedFromRecords && (
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                  loading={loadingRecords}
                  onClick={handlePopulateFromRecords}
                >
                  Reload
                </Button>
              )}
            </div>

            {populatedFromRecords && (
              <div className="card p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center">
                    <Calculator className="w-5 h-5 text-teal-600" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">VAT Return — 9 Boxes</h2>
                    <p className="text-sm text-slate-500">Pre-populated from your digital records. Boxes 3 and 5 are calculated automatically.</p>
                  </div>
                </div>

                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl mb-4 flex items-start gap-2">
                  <Info className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" aria-hidden />
                  <p className="text-xs text-blue-700">
                    All values are in GBP (£). Boxes 6–9 must be in <strong>whole pounds only</strong> — pence are not permitted by HMRC.
                  </p>
                </div>

                <div className="space-y-3">
                  {/* Boxes 1 & 2 */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <BoxInput
                      boxNum={1}
                      label="VAT due on sales"
                      hint="Output VAT charged on your sales"
                      value={boxes.box1}
                      onChange={v => handleBoxChange('box1', v)}
                      fromRecords
                      required
                      invalid={boxes.box1 < 0}
                      errorMessage={boxes.box1 < 0 ? 'Box 1 cannot be negative' : undefined}
                    />
                    <BoxInput
                      boxNum={2}
                      label="VAT due on acquisitions"
                      hint="VAT on EU goods received (usually £0 post-Brexit)"
                      value={boxes.box2}
                      onChange={v => handleBoxChange('box2', v)}
                      fromRecords
                      invalid={boxes.box2 < 0}
                      errorMessage={boxes.box2 < 0 ? 'Box 2 cannot be negative' : undefined}
                    />
                  </div>

                  {/* Box 3 — auto */}
                  <AutoBox boxNum={3} label="Total VAT due" hint="Box 1 + Box 2 (auto-calculated)" value={box3} positive />

                  {/* Box 4 */}
                  <BoxInput
                    boxNum={4}
                    label="VAT reclaimed on purchases"
                    hint="Input VAT on business purchases you can reclaim"
                    value={boxes.box4}
                    onChange={v => handleBoxChange('box4', v)}
                    fromRecords
                    invalid={boxes.box4 < 0}
                    errorMessage={boxes.box4 < 0 ? 'Box 4 cannot be negative' : undefined}
                  />

                  {/* Box 5 — auto */}
                  <AutoBox
                    boxNum={5}
                    label={box5Raw >= 0 ? 'Net VAT to pay to HMRC' : 'Net VAT repayable by HMRC'}
                    hint="Box 3 − Box 4 (minimum 0.00 — auto-calculated)"
                    value={box5Display}
                    positive={false}
                  />

                  <div className="border-t border-slate-200 pt-1" />

                  {/* Boxes 6 & 7 — whole pounds only */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <BoxInput
                      boxNum={6}
                      label="Total value of sales (ex VAT)"
                      hint="All sales excluding VAT — whole £ only"
                      value={boxes.box6}
                      onChange={v => handleBoxChange('box6', Math.round(v))}
                      wholeNumberOnly
                      fromRecords
                      required
                      invalid={boxes.box6 < 0}
                      errorMessage={boxes.box6 < 0 ? 'Box 6 cannot be negative' : undefined}
                    />
                    <BoxInput
                      boxNum={7}
                      label="Total value of purchases (ex VAT)"
                      hint="All purchases excluding VAT — whole £ only"
                      value={boxes.box7}
                      onChange={v => handleBoxChange('box7', Math.round(v))}
                      wholeNumberOnly
                      fromRecords
                      invalid={boxes.box7 < 0}
                      errorMessage={boxes.box7 < 0 ? 'Box 7 cannot be negative' : undefined}
                    />
                  </div>

                  {/* Boxes 8 & 9 — whole pounds only */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <BoxInput
                      boxNum={8}
                      label="Value of goods supplied to EU (ex VAT)"
                      hint="Goods dispatched to EU countries — whole £ only"
                      value={boxes.box8}
                      onChange={v => handleBoxChange('box8', Math.round(v))}
                      wholeNumberOnly
                      fromRecords
                      invalid={boxes.box8 < 0}
                      errorMessage={boxes.box8 < 0 ? 'Box 8 cannot be negative' : undefined}
                    />
                    <BoxInput
                      boxNum={9}
                      label="Value of goods acquired from EU (ex VAT)"
                      hint="Goods received from EU countries — whole £ only"
                      value={boxes.box9}
                      onChange={v => handleBoxChange('box9', Math.round(v))}
                      wholeNumberOnly
                      fromRecords
                      invalid={boxes.box9 < 0}
                      errorMessage={boxes.box9 < 0 ? 'Box 9 cannot be negative' : undefined}
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-between">
              <Button variant="secondary" leftIcon={<ArrowLeft className="w-4 h-4" />} onClick={() => setStep(1)}>Back</Button>
              <Button
                variant="primary"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => setStep(3)}
                disabled={!canProceedStep2}
              >
                Next — Review & Declare
              </Button>
            </div>
          </div>
        )}

        {/* ── Step 3: Review + Legal Declaration ──────────────── */}
        {step === 3 && (
          <div className="space-y-6">
            <div className="card p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Review Your VAT Return</h2>
                  <p className="text-sm text-slate-500">Check all values before making your declaration and submitting to HMRC</p>
                </div>
              </div>

              {/* Period summary — label shown, period key intentionally hidden */}
              <div className="space-y-0.5 mb-5 rounded-xl overflow-hidden border border-slate-100">
                <ReviewRow label="Filing period" value={selectedPeriod?.label} />
                <ReviewRow label="Period dates"  value={`${periodStart} to ${periodEnd}`} />
                {vrn && <ReviewRow label="VAT Registration Number" value={vrn} mono />}
              </div>

              {/* All 9 boxes summary */}
              <div className="space-y-0.5 rounded-xl overflow-hidden border border-slate-100">
                <ReviewRow label="Box 1 — VAT due on sales"                   value={fmtMoney(boxes.box1)} mono />
                <ReviewRow label="Box 2 — VAT due on acquisitions"             value={fmtMoney(boxes.box2)} mono />
                <ReviewRow label="Box 3 — Total VAT due"                       value={fmtMoney(box3)} mono />
                <ReviewRow label="Box 4 — VAT reclaimed on purchases"          value={fmtMoney(boxes.box4)} mono />
                <ReviewRow label="Box 5 — Net VAT to pay / repayable"          value={fmtMoney(box5Display)} mono />
                <ReviewRow label="Box 6 — Total value of sales (ex VAT)"       value={`£${Math.round(boxes.box6).toLocaleString('en-GB')}`} mono />
                <ReviewRow label="Box 7 — Total value of purchases (ex VAT)"   value={`£${Math.round(boxes.box7).toLocaleString('en-GB')}`} mono />
                <ReviewRow label="Box 8 — Goods supplied to EU (ex VAT)"       value={`£${Math.round(boxes.box8).toLocaleString('en-GB')}`} mono />
                <ReviewRow label="Box 9 — Goods acquired from EU (ex VAT)"     value={`£${Math.round(boxes.box9).toLocaleString('en-GB')}`} mono />
              </div>
            </div>

            {/* ── Legal Declaration (HMRC mandated) ── */}
            <div className="p-5 bg-slate-50 border-2 border-slate-200 rounded-2xl">
              <div className="flex items-start gap-3 mb-4">
                <FileText className="w-5 h-5 text-slate-600 flex-shrink-0 mt-0.5" aria-hidden />
                <div>
                  <p className="text-sm font-bold text-slate-800 mb-1">Legal Declaration</p>
                  <p className="text-sm text-slate-700 leading-relaxed">{LEGAL_DECLARATION}</p>
                </div>
              </div>
              <label className="flex items-start gap-3 cursor-pointer group" htmlFor="legal-declaration-checkbox">
                <input
                  id="legal-declaration-checkbox"
                  type="checkbox"
                  checked={declared}
                  onChange={e => setDeclared(e.target.checked)}
                  aria-required="true"
                  aria-describedby="declaration-desc"
                  className="w-5 h-5 mt-0.5 rounded border-slate-300 text-teal-600 focus:ring-teal-500 flex-shrink-0 cursor-pointer"
                />
                <span id="declaration-desc" className="text-sm font-medium text-slate-700 group-hover:text-slate-900 transition-colors">
                  I confirm that the information I am about to submit is true and complete to the best of my knowledge.
                </span>
              </label>
            </div>

            {!declared && (
              <p role="alert" className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2">
                You must confirm the legal declaration above before you can submit your VAT return.
              </p>
            )}

            <div className="flex justify-between">
              <Button variant="secondary" leftIcon={<ArrowLeft className="w-4 h-4" />} onClick={() => setStep(2)}>Back</Button>
              <Button
                variant="primary"
                leftIcon={<FileText className="w-4 h-4" />}
                onClick={() => createReturn.mutate()}
                loading={createReturn.isPending}
                disabled={!declared}
                aria-disabled={!declared}
              >
                Save & Submit to HMRC
              </Button>
            </div>
          </div>
        )}

        {/* ── Step 4: Result ──────────────────────────────────── */}
        {step === 4 && (
          <div className="space-y-6">
            <div className="card p-6 text-center">
              {submitResult?.hmrcStatus === 'accepted' ? (
                <>
                  <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
                    <CheckCircle className="w-8 h-8 text-green-600" aria-hidden />
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 mb-2">VAT Return Accepted</h2>
                  <p className="text-sm text-slate-500 mb-4">HMRC has accepted your VAT return submission.</p>
                  <div className="inline-flex flex-col gap-1 bg-slate-50 rounded-xl p-4 text-sm text-left">
                    <span className="text-slate-600">HMRC Transaction ID: <span className="font-mono font-bold text-slate-900">{submitResult.hmrcSubmissionId || '—'}</span></span>
                    <span className="text-slate-600">Net VAT: <span className="font-bold text-slate-900">{fmtMoney(Math.abs(submitResult.netVatDue || 0))}</span></span>
                  </div>
                </>
              ) : submitResult?.hmrcStatus === 'rejected' ? (
                <>
                  <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
                    <AlertTriangle className="w-8 h-8 text-red-600" aria-hidden />
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 mb-2">VAT Return Rejected</h2>
                  <p className="text-sm text-slate-500">HMRC rejected this return. Please check your values and try again.</p>
                </>
              ) : (
                <>
                  <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-4">
                    <FileText className="w-8 h-8 text-blue-600" aria-hidden />
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 mb-2">VAT Return Saved</h2>
                  <p className="text-sm text-slate-500">Your return has been saved. Submit it to HMRC from the MTD dashboard when ready.</p>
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
