import { LeadMagnetGate } from '@/components/content/LeadMagnetGate';

export default function SpringChecklistPage() {
  return (
    <LeadMagnetGate
      source="downloads/spring-checklist"
      title="Spring Property Maintenance Checklist"
      description="25-point seasonal maintenance guide to keep your rental property in top condition and avoid costly summer repairs."
      icon="🌿"
    >
      <div className="text-center text-white/50 text-xs">
        <p> Covers: Gutter clearance | Roof inspection | Garden prep | Damp checks | Boiler service | Window seals</p>
      </div>
    </LeadMagnetGate>
  );
}
