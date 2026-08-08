export const PROPERTY_CATEGORIES: Record<string, { label: string; types: string[] }> = {
  residential: { label: 'Residential', types: [
    'house', 'flat', 'studio', 'bungalow', 'maisonette', 'cottage', 'penthouse',
    'townhouse', 'duplex', 'condo', 'villa', 'mansion',
  ]},
  commercial: { label: 'Commercial', types: [
    'office', 'retail', 'warehouse', 'industrial', 'leisure', 'mixed_use', 'medical', 'education',
  ]},
  land: { label: 'Land', types: [
    'land_residential', 'land_commercial', 'land_agricultural', 'land_development', 'land_plots',
  ]},
  specialist: { label: 'Specialist', types: [
    'hmo', 'new_build', 'overseas', 'park_home', 'serviced_apartment', 'student', 'retirement',
  ]},
};

export const VALID_PROPERTY_TYPES = Object.values(PROPERTY_CATEGORIES).flatMap(c => c.types);

export const PROPERTY_TYPE_LABELS: Record<string, string> = {
  house: 'House', flat: 'Flat / Apartment', studio: 'Studio',
  bungalow: 'Bungalow', maisonette: 'Maisonette', cottage: 'Cottage',
  penthouse: 'Penthouse', townhouse: 'Townhouse', duplex: 'Duplex',
  condo: 'Condo', villa: 'Villa', mansion: 'Mansion',
  office: 'Office', retail: 'Retail / Shop', warehouse: 'Warehouse',
  industrial: 'Industrial', leisure: 'Leisure / Hospitality', mixed_use: 'Mixed Use',
  medical: 'Medical / Clinic', education: 'Education',
  land_residential: 'Residential Land', land_commercial: 'Commercial Land',
  land_agricultural: 'Agricultural Land', land_development: 'Development Land',
  land_plots: 'Plots / Parcels',
  hmo: 'HMO (House in Multiple Occupation)', new_build: 'New Build / Off-plan',
  overseas: 'Overseas Property', park_home: 'Park Home',
  serviced_apartment: 'Serviced Apartment', student: 'Student Accommodation',
  retirement: 'Retirement / Sheltered',
};
