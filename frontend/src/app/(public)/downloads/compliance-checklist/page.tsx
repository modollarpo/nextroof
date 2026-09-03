import { LeadMagnetGate } from '@/components/content/LeadMagnetGate';

export default function ComplianceChecklistPage() {
  return (
    <LeadMagnetGate
      source="downloads/compliance-checklist"
      title="UK Landlord Compliance Checklist"
      description="A comprehensive checklist covering gas safety, EPC, deposits, right-to-rent, and all mandatory landlord obligations."
      icon="✅"
    >
      <div className="text-center text-white/50 text-xs">
        <p> Covers: Gas Safety Certificate | EPC | Deposit Protection | Right to Rent | Insurance | HMO Licensing</p>
      </div>
    </LeadMagnetGate>
  );
}
