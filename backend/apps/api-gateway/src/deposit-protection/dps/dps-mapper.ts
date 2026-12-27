import {
  DpsPropertyType,
  DpsFurnishingType,
  DpsRentFrequency,
  DpsTenant,
} from './dps.types';

export class DpsMapper {
  /**
   * Format any Date or ISO string into DD/MM/YYYY required by DPS.
   */
  static formatDate(date: string | Date | undefined | null): string {
    if (!date) {
      const now = new Date();
      return this.formatDate(now);
    }
    const d = typeof date === 'string' ? new Date(date) : date;
    const day = String(d.getUTCDate()).padStart(2, '0');
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const year = d.getUTCFullYear();
    return `${day}/${month}/${year}`;
  }

  /**
   * Calculate duration in months between start and end date (clamped 1 to 108).
   */
  static calculateLengthMonths(start: string | Date, end?: string | Date | null): number {
    const s = typeof start === 'string' ? new Date(start) : start;
    if (!end) return 12; // Standard 12-month AST default
    const e = typeof end === 'string' ? new Date(end) : end;
    let months = (e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth());
    if (months <= 0) months = 1;
    if (months > 108) months = 108;
    return months;
  }

  /**
   * Map NextRoof property types to DPS numeric enum (1-7).
   */
  static mapPropertyType(type?: string | null): DpsPropertyType {
    if (!type) return 4; // Default to Flat/Apartment
    const t = type.toLowerCase();
    if (t.includes('terrace')) return 1;
    if (t.includes('semi')) return 3;
    if (t.includes('detach')) return 2;
    if (t.includes('maisonette')) return 5;
    if (t.includes('bungalow')) return 6;
    if (t.includes('studio') || t.includes('bedsit')) return 7;
    return 4; // Flat / Apartment
  }

  /**
   * Map NextRoof furnishing status to DPS numeric enum (0-4).
   */
  static mapFurnishingType(furnishing?: string | null): DpsFurnishingType {
    if (!furnishing) return 0; // Not Given
    const f = furnishing.toLowerCase();
    if (f === 'furnished') return 1;
    if (f === 'unfurnished') return 2;
    if (f.includes('part')) return 3;
    if (f.includes('white') || f.includes('goods')) return 4;
    return 0;
  }

  /**
   * Map rent frequency to DPS enum: 1 (Monthly), 2 (Four Weekly), 3 (Weekly), 0 (Unknown).
   */
  static mapRentFrequency(frequency?: string | null): DpsRentFrequency {
    if (!frequency) return 1; // Monthly default
    const f = frequency.toLowerCase();
    if (f === 'weekly') return 3;
    if (f.includes('four') || f === '4-weekly') return 2;
    if (f === 'monthly') return 1;
    return 1;
  }

  /**
   * Normalise UK mobile number to exactly 11 digits starting with 07.
   * If non-UK or invalid, returns undefined.
   */
  static normaliseUkMobile(phone?: string | null): string | undefined {
    if (!phone) return undefined;
    // Strip all non-digit characters
    let digits = phone.replace(/\D/g, '');
    if (digits.startsWith('447') && digits.length === 12) {
      digits = '0' + digits.substring(2);
    }
    if (digits.startsWith('07') && digits.length === 11) {
      return digits;
    }
    return undefined;
  }

  /**
   * Clean and validate tenant object for DPS.
   */
  static mapTenant(tenant: {
    title?: string;
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    reference?: string;
  }): DpsTenant {
    const mobile = this.normaliseUkMobile(tenant.phone);
    const email = tenant.email && tenant.email.includes('@') ? tenant.email.trim().substring(0, 99) : undefined;

    return {
      title: (tenant.title || 'Mr').trim().substring(0, 30),
      firstName: (tenant.firstName || 'Tenant').trim().substring(0, 50),
      lastName: (tenant.lastName || 'Occupant').trim().substring(0, 50),
      emailAddress: email,
      MobileNumberCountryCode: mobile ? '+44' : undefined,
      mobileNumber: mobile,
      tenantReference: tenant.reference ? tenant.reference.substring(0, 35) : undefined,
    };
  }
}
