export interface PropertyMedia {
  id: string;
  url: string;
  mediaType: 'image' | 'video' | 'virtual_tour';
  caption?: string;
  sortOrder: number;
  isPrimary: boolean;
}

export interface PropertyAgent {
  id: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  avatar?: string;
  agencyName?: string;
  rating?: number;
}

export interface PropertyRoom {
  type: string;
  lengthM?: number;
  widthM?: number;
  sqm?: number;
  condition?: string;
  confidence?: number;
  features?: string[];
}

export interface PropertyRoomAnalysis {
  roomCount?: number;
  totalSqmMeasured?: number;
  overallCondition?: string;
}

export interface PropertyFloorPlan {
  url: string;
  title?: string;
}

export interface PropertyDocument {
  id: string;
  name: string;
  url: string;
  type?: string;
}

export interface PropertyNeighborhoodPlace {
  name: string;
  type: string;
  distanceMiles?: number;
  distanceMeters?: number;
}

export interface PropertyMetadata {
  councilTaxBand?: string;
  tenure?: string;
  serviceCharge?: number;
  groundRent?: number;
  parking?: string;
  garden?: boolean;
  ensuite?: boolean;
  furnished?: string;
  floor?: number;
  totalFloors?: number;
  sqft?: number;
  nearbyAmenities?: string[];
  [key: string]: unknown;
}

export interface Property {
  id: string;
  agencyId: string;
  agentId: string;
  landlordId?: string;
  externalRef: string;
  listingType: 'lettings' | 'rental' | 'rent' | 'sale' | 'commercial' | 'new_build';
  propertyType: string;
  bedrooms: number;
  bathrooms: number;
  receptions?: number;
  price: number;
  currency: string;
  title?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  postcode: string;
  countryCode: string;
  regionCode: string;
  geoPoint?: {
    type: 'Point';
    coordinates: [number, number];
  };
  latitude?: number;
  longitude?: number;
  sqm?: number;
  floorAreaSqm?: number;
  yearBuilt?: number;
  epcRating?: string;
  features: string[];
  description?: string;
  aiDescription?: string;
  status: 'draft' | 'published' | 'unpublished' | 'archived';
  featured?: boolean;
  sponsored?: boolean;
  publishedAt?: string;
  viewCount: number;
  savedCount?: number;
  virtualTourUrl?: string;
  thumbnailUrl?: string;
  daysOnMarket?: number;
  councilTaxBand?: string;
  tenure?: string;
  furnished?: string;
  parking?: string;
  deposit?: number;
  holdingDeposit?: number;
  petFriendly?: boolean;
  evCharging?: boolean;
  availabilityDate?: string;
  metadata: PropertyMetadata;
  createdAt: string;
  updatedAt: string;
  media?: PropertyMedia[];
  agent?: PropertyAgent;
  rooms?: PropertyRoom[];
  roomAnalysis?: PropertyRoomAnalysis;
  floorPlans?: PropertyFloorPlan[];
  documents?: PropertyDocument[];
  neighborhoodPlaces?: Record<string, PropertyNeighborhoodPlace[]>;
  videos?: string[];
  hasVirtualTour?: boolean;
  pricePerWeek?: number;
  lat?: number;
  lon?: number;
  lng?: number;
  aiScore?: number;
}

export interface PropertySearchResult {
  results: Property[];
  total: number;
  aggregations?: Record<string, unknown>;
}

export interface PropertyFilters {
  postcode?: string;
  lat?: number;
  lon?: number;
  radiusKm?: number;
  listingType?: string;
  propertyTypes?: string[];
  minBeds?: number;
  maxBeds?: number;
  minPrice?: number;
  maxPrice?: number;
  features?: string[];
  keywords?: string;
  sortBy?: string;
  regionCode?: string;
  currency?: string;
  page?: number;
  limit?: number;
  excludeId?: string;
  postcodeArea?: string;
  polygon?: [number, number][]; // [lat, lng] vertices
}

export interface Comparable {
  address?: string;
  postcode?: string;
  price?: number;
  salePrice?: number;
  bedrooms?: number;
  sqm?: number;
  imageUrl?: string;
  propertyType?: string;
  soldDate?: string;
  date?: string;
  year?: number;
}

export interface PriceHistoryEntry {
  date: string;
  price: number;
  label?: string;
  year?: number;
}

export interface MaintenanceRequest {
  id: string;
  propertyId: string;
  title: string;
  description?: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'emergency';
  createdAt: string;
}

export interface SavedProperty {
  id: string;
  propertyId: string;
  userId: string;
  createdAt: string;
}
