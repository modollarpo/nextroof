/**
 * UK Planning Use Classes (post-1 September 2020 Town and Country Planning
 * (Use Classes) (Amendment) (England) Regulations 2020).
 *
 * Old classes A1–A5, B1–B8, C1–C3, D1, D2 were largely replaced by Class E,
 * Class F.1 and Class F.2.  Legacy codes are retained in the database for
 * backward compatibility; new registrations should use the current codes.
 */

export interface UseClassOption {
  value: string;
  label: string;
  /** The pre-2020 code(s) this class replaced, if any */
  legacy?: string;
}

export interface UseClassGroup {
  group: string;
  classes: UseClassOption[];
}

export const USE_CLASS_GROUPS: UseClassGroup[] = [
  {
    group: 'Class E — Commercial, Business & Service',
    classes: [
      { value: 'E(a)', label: 'E(a) — Shops & retail', legacy: 'A1' },
      { value: 'E(b)', label: 'E(b) — Financial & professional services', legacy: 'A2' },
      { value: 'E(c)(i)', label: 'E(c)(i) — Restaurants & cafés', legacy: 'A3' },
      { value: 'E(c)(ii)', label: 'E(c)(ii) — Hot food takeaways (≤28m²)', legacy: 'A3/A5' },
      { value: 'E(c)(iii)', label: 'E(c)(iii) — Food & drink for consumption off premises', legacy: 'A3' },
      { value: 'E(d)(i)', label: 'E(d)(i) — Offices', legacy: 'B1(a)' },
      { value: 'E(d)(ii)', label: 'E(d)(ii) — Research & development', legacy: 'B1(b)' },
      { value: 'E(d)(iii)', label: 'E(d)(iii) — Light industry (≤500m²)', legacy: 'B1(c)' },
      { value: 'E(e)', label: 'E(e) — Health centres, day nurseries, museums, galleries, libraries', legacy: 'D1' },
      { value: 'E(f)', label: 'E(f) — Indoor sport, recreation, gyms, live music venues', legacy: 'D2(a)(b)(c)(d)' },
      { value: 'E(g)(i)', label: 'E(g)(i) — Creches, day centres', legacy: 'D1(c)' },
      { value: 'E(g)(ii)', label: 'E(g)(ii) — Museums, galleries, public libraries', legacy: 'D1(e)(f)' },
      { value: 'E(g)(iii)', label: 'E(g)(iii) — Public halls, places of worship', legacy: 'D1(d)(g)' },
    ],
  },
  {
    group: 'Class F.1 — Learning & Non-residential Institutions',
    classes: [
      { value: 'F.1(a)', label: 'F.1(a) — Schools, colleges, universities', legacy: 'C2' },
      { value: 'F.1(b)', label: 'F.1(b) — Art galleries, museums', legacy: 'D1(e)' },
      { value: 'F.1(c)', label: 'F.1(c) — Public halls, libraries', legacy: 'D1(d)(f)' },
      { value: 'F.1(d)', label: 'F.1(d) — Places of worship', legacy: 'D1(g)' },
    ],
  },
  {
    group: 'Class F.2 — Local Community Uses',
    classes: [
      { value: 'F.2(a)', label: 'F.2(a) — Shops ≤280m² (local need)', legacy: 'A1' },
      { value: 'F.2(b)', label: 'F.2(b) — Community halls', legacy: 'D2(d)' },
      { value: 'F.2(c)', label: 'F.2(c) — Outdoor recreation', legacy: 'D2(a)' },
      { value: 'F.2(d)', label: 'F.2(d) — Bowling greens, outdoor tennis', legacy: 'D2(b)' },
    ],
  },
  {
    group: 'Sui Generis (not in any use class)',
    classes: [
      { value: 'sui_generis_drinking', label: 'Drinking establishments / bars / pubs', legacy: 'A4' },
      { value: 'sui_generis_hotfood', label: 'Hot food takeaways (>28m²)', legacy: 'A5' },
      { value: 'sui_generis_cinema', label: 'Cinemas', legacy: 'D2(c)' },
      { value: 'sui_generis_live_music', label: 'Live music venues (>500m²)', legacy: 'D2(c)' },
      { value: 'sui_generis_betting', label: 'Betting shops', legacy: 'A2' },
      { value: 'sui_generis_launderette', label: 'Launderettes', legacy: 'A1' },
      { value: 'sui_generis_casino', label: 'Casinos / gambling', legacy: 'D2' },
      { value: 'sui_generis_lido', label: 'Lidos / swimming pools', legacy: 'D2' },
    ],
  },
  {
    group: 'Legacy Codes (pre-2020, retained for backward compatibility)',
    classes: [
      { value: 'A1', label: 'A1 — Shops', legacy: 'A1' },
      { value: 'A2', label: 'A2 — Financial & professional services', legacy: 'A2' },
      { value: 'A3', label: 'A3 — Food & drink', legacy: 'A3' },
      { value: 'A4', label: 'A4 — Drinking establishments', legacy: 'A4' },
      { value: 'A5', label: 'A5 — Hot food takeaways', legacy: 'A5' },
      { value: 'B1', label: 'B1 — Business', legacy: 'B1' },
      { value: 'B2', label: 'B2 — General industrial', legacy: 'B2' },
      { value: 'B8', label: 'B8 — Storage or distribution', legacy: 'B8' },
      { value: 'C1', label: 'C1 — Hotels & hostels', legacy: 'C1' },
      { value: 'C2', label: 'C2 — Residential institutions', legacy: 'C2' },
      { value: 'C3', label: 'C3 — Dw houses', legacy: 'C3' },
      { value: 'D1', label: 'D1 — Non-residential institutions', legacy: 'D1' },
      { value: 'D2', label: 'D2 — Assembly & leisure', legacy: 'D2' },
    ],
  },
];

/** Flat list of all valid use class values for validation */
export const VALID_USE_CLASS_VALUES: string[] = USE_CLASS_GROUPS.flatMap(g =>
  g.classes.map(c => c.value),
);

/** Flat list for <Select> dropdown (with optgroup-style grouping via label prefix) */
export const USE_CLASS_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Select use class...' },
  ...USE_CLASS_GROUPS.flatMap(g =>
    g.classes.map(c => ({
      value: c.value,
      label: c.legacy ? `${c.label} (was ${c.legacy})` : c.label,
    })),
  ),
];

/** Lookup label from value */
export function getUseClassLabel(value: string): string {
  for (const g of USE_CLASS_GROUPS) {
    const found = g.classes.find(c => c.value === value);
    if (found) return found.label;
  }
  return value;
}
