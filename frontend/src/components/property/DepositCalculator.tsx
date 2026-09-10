'use client';

import { useState, useMemo } from 'react';
import { Calculator, Info, ChevronDown, ChevronUp } from 'lucide-react';

interface DepositCalculatorProps {
  rentAmount?: number;
  currency?: string;
  deposit?: number;
  holdingDeposit?: number;
}

export function DepositCalculator({
  rentAmount = 0,
  currency = '\u00a3',
  deposit,
  holdingDeposit,
}: DepositCalculatorProps) {
  const [weeksInput, setWeeksInput] = useState(5);
  const [expanded, setExpanded] = useState(false);

  const calc = useMemo(() => {
    const weeklyRent = Math.round((rentAmount * 12) / 52);
    const depositFromRent = weeklyRent * weeksInput;
    const actualDeposit = deposit ?? depositFromRent;
    const actualHoldingDeposit = holdingDeposit ?? weeklyRent;
    const totalUpfront = actualDeposit + actualHoldingDeposit;
    const monthlyLeftAfterDeposit = Math.max(0, rentAmount - Math.round(actualDeposit / 12));

    return {
      deposit: actualDeposit,
      holdingDeposit: actualHoldingDeposit,
      totalUpfront,
      monthlyLeftAfterDeposit,
      weeks: weeksInput,
    };
  }, [rentAmount, deposit, holdingDeposit, weeksInput]);

  if (!rentAmount) return null;

  return (
    <div className="rounded-2xl border border-border bg-white overflow-hidden">
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full px-4 py-3 flex items-center justify-between hover:bg-surface-muted transition-colors"
      >
        <h3 className="text-sm font-bold text-txt flex items-center gap-2">
          <Calculator className="w-4 h-4 text-teal-500" />
          Rental Cost Breakdown
        </h3>
        {expanded ? <ChevronUp className="w-4 h-4 text-txt-faint" /> : <ChevronDown className="w-4 h-4 text-txt-faint" />}
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-surface-muted">
          {/* Deposit weeks selector */}
          <div className="pt-3">
            <label className="text-[11px] text-txt-faint uppercase font-semibold tracking-wide mb-1.5 block">
              Deposit amount (weeks of rent)
            </label>
            <div className="flex gap-1.5">
              {[4, 5, 6, 8, 10].map(w => (
                <button
                  key={w}
                  onClick={() => setWeeksInput(w)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                    weeksInput === w
                      ? 'bg-teal-500 text-white border-teal-500'
                      : 'bg-white text-txt-muted border-border hover:border-teal-300'
                  }`}
                >
                  {w}w
                </button>
              ))}
            </div>
          </div>

          {/* Breakdown */}
          <div className="space-y-2">
            <div className="flex items-center justify-between py-1.5 border-b border-surface-muted">
              <span className="text-sm text-txt-muted">Monthly rent</span>
              <span className="text-sm font-bold text-txt">{currency}{rentAmount.toLocaleString()}/mo</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-surface-muted">
              <span className="text-sm text-txt-muted">Security deposit ({calc.weeks} weeks)</span>
              <span className="text-sm font-bold text-txt">{currency}{calc.deposit.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-surface-muted">
              <span className="text-sm text-txt-muted">Holding deposit (1 week)</span>
              <span className="text-sm font-bold text-txt">{currency}{calc.holdingDeposit.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between py-2 bg-teal-50 rounded-xl px-3 -mx-1">
              <span className="text-sm font-semibold text-teal-800">Total upfront</span>
              <span className="text-lg font-bold text-teal-700">{currency}{calc.totalUpfront.toLocaleString()}</span>
            </div>
          </div>

          {/* Info note */}
          <div className="flex gap-2 p-3 rounded-xl bg-surface-muted border border-surface-muted">
            <Info className="w-4 h-4 text-txt-faint flex-shrink-0 mt-0.5" />
            <p className="text-[11px] text-txt-muted leading-relaxed">
              UK law caps tenancy deposits at 5 weeks&apos; rent for annual rents under \u00a350,000.
              Holding deposits are capped at 1 week&apos;s rent and are refundable.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
