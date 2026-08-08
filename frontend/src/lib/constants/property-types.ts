export const PROPERTY_CATEGORIES = {
  residential: { label: 'Residential', types: [
    { value: 'house', label: 'House' },
    { value: 'flat', label: 'Flat / Apartment' },
    { value: 'studio', label: 'Studio' },
    { value: 'bungalow', label: 'Bungalow' },
    { value: 'maisonette', label: 'Maisonette' },
    { value: 'cottage', label: 'Cottage' },
    { value: 'penthouse', label: 'Penthouse' },
    { value: 'townhouse', label: 'Townhouse' },
    { value: 'duplex', label: 'Duplex' },
    { value: 'condo', label: 'Condo' },
    { value: 'villa', label: 'Villa' },
    { value: 'mansion', label: 'Mansion' },
  ]},
  commercial: { label: 'Commercial', types: [
    { value: 'office', label: 'Office' },
    { value: 'retail', label: 'Retail / Shop' },
    { value: 'warehouse', label: 'Warehouse' },
    { value: 'industrial', label: 'Industrial' },
    { value: 'leisure', label: 'Leisure / Hospitality' },
    { value: 'mixed_use', label: 'Mixed Use' },
    { value: 'medical', label: 'Medical / Clinic' },
    { value: 'education', label: 'Education' },
  ]},
  land: { label: 'Land', types: [
    { value: 'land_residential', label: 'Residential Land' },
    { value: 'land_commercial', label: 'Commercial Land' },
    { value: 'land_agricultural', label: 'Agricultural Land' },
    { value: 'land_development', label: 'Development Land' },
    { value: 'land_plots', label: 'Plots / Parcels' },
  ]},
  specialist: { label: 'Specialist', types: [
    { value: 'hmo', label: 'HMO (House in Multiple Occupation)' },
    { value: 'new_build', label: 'New Build / Off-plan' },
    { value: 'overseas', label: 'Overseas Property' },
    { value: 'park_home', label: 'Park Home' },
    { value: 'serviced_apartment', label: 'Serviced Apartment' },
    { value: 'student', label: 'Student Accommodation' },
    { value: 'retirement', label: 'Retirement / Sheltered' },
  ]},
};

export const ALL_PROPERTY_TYPES = Object.values(PROPERTY_CATEGORIES).flatMap(c => c.types);

export const PROPERTY_TYPE_OPTIONS = ALL_PROPERTY_TYPES.map(t => ({ value: t.value, label: t.label }));

export const PROPERTY_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  ALL_PROPERTY_TYPES.map(t => [t.value, t.label])
);

export const PROPERTY_CATEGORY_OPTIONS = Object.entries(PROPERTY_CATEGORIES).map(([value, cat]) => ({
  value, label: cat.label,
}));
