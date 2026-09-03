import { LeadMagnetGate } from '@/components/content/LeadMagnetGate';

export default function MetricsCalculatorPage() {
  return (
    <LeadMagnetGate
      source="downloads/metrics-calculator"
      title="Portfolio Metrics Calculator"
      description="Calculate yield, ROI, cash-on-cash return, and cap rate for your property portfolio with this ready-to-use spreadsheet."
      icon="🧮"
    >
      <div className="text-center text-white/50 text-xs">
        <p> Covers: Rental yield | ROI | Cash-on-cash return | Cap rate | Occupancy rate | Revenue per unit</p>
      </div>
    </LeadMagnetGate>
  );
}
