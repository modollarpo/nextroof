import { LeadMagnetGate } from '@/components/content/LeadMagnetGate';

export default function RentalReportQ2Page() {
  return (
    <LeadMagnetGate
      source="downloads/rental-report-q2"
      title="Q2 2026 Rental Market Report"
      description="Data-driven analysis of UK rental yields, tenant demand, and regional price trends for Q2 2026."
      icon="📊"
    >
      <div className="text-center text-white/50 text-xs">
        <p> Covers: Yield analysis | Regional trends | Tenant demand | Price forecasts | Investment opportunities</p>
      </div>
    </LeadMagnetGate>
  );
}
