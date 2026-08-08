import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class ShortLetService {
  private readonly logger = new Logger(ShortLetService.name);
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async createProperty(agencyId: string, dto: any) {
    const [row] = await this.ds.query(
      `INSERT INTO kiki.short_let_properties ("agencyId", "propertyId", "listingName", description, "maxGuests", bedrooms, "nightRate", "weekRate", "cleaningFee", "depositAmount", "minNights", "maxNights", "checkInTime", "checkOutTime", amenities, "houseRules", photos, "cancellationPolicy")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING *`,
      [agencyId, dto.propertyId, dto.listingName, dto.description, dto.maxGuests, dto.bedrooms, dto.nightRate, dto.weekRate, dto.cleaningFee, dto.depositAmount, dto.minNights || 1, dto.maxNights || 365, dto.checkInTime || '15:00', dto.checkOutTime || '10:00', dto.amenities || null, dto.houseRules || null, dto.photos || null, dto.cancellationPolicy],
    );
    return row;
  }

  async listProperties(agencyId: string, q: { page?: number; limit?: number; status?: string }) {
    const { page = 1, limit = 20, status } = q;
    const params: any[] = [agencyId]; let where = 'WHERE s.agency_id = $1'; let idx = 2;
    if (status) { params.push(status); where += ` AND s.status = $${idx++}`; }
    params.push(limit, (page - 1) * limit);
    const rows = await this.ds.query(
      `SELECT s.*, p."addressLine1", p.city, p.postcode, p.price, p.bedrooms AS prop_bed, p.bathrooms
       FROM kiki.short_let_properties s LEFT JOIN crm.properties p ON p.id = s."propertyId" ${where} ORDER BY s."createdAt" DESC LIMIT ${idx} OFFSET ${idx + 1}`, params,
    ).catch(() => []);
    const [{ count }] = await this.ds.query(`SELECT COUNT(*) FROM kiki.short_let_properties s ${where}`, params.slice(0, -2)).catch(() => [{ count: 0 }]);
    return { results: rows, total: parseInt(count), page, limit };
  }

  async getProperty(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT s.*, p."addressLine1", p.city, p.postcode, p.price, p.bedrooms, p.bathrooms, p.description AS prop_description
       FROM kiki.short_let_properties s LEFT JOIN crm.properties p ON p.id = s."propertyId" WHERE s.id = $1 AND s."agencyId" = $2`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Short-let property not found');
    return row;
  }

  async updateProperty(id: string, agencyId: string, dto: any) {
    const [existing] = await this.ds.query(`SELECT id FROM kiki.short_let_properties WHERE id = $1 AND "agencyId" = $2`, [id, agencyId]);
    if (!existing) throw new NotFoundException('Short-let property not found');
    const sets: string[] = []; const params: any[] = []; let idx = 1;
    for (const [key, value] of Object.entries(dto)) {
      const col = key.replace(/([A-Z])/g, '_$1').toLowerCase();
      sets.push(`${col} = $${idx}`); params.push(value); idx++;
    }
    if (!sets.length) throw new BadRequestException('No fields');
    params.push(id);
    const [row] = await this.ds.query(`UPDATE kiki.short_let_properties SET ${sets.join(',')}, "updatedAt" = NOW() WHERE id = ${idx} RETURNING *`, params);
    return row;
  }

  async deleteProperty(id: string, agencyId: string) {
    const [row] = await this.ds.query(`DELETE FROM kiki.short_let_properties WHERE id = $1 AND "agencyId" = $2 RETURNING id`, [id, agencyId]);
    if (!row) throw new NotFoundException('Short-let property not found');
  }

  async createBooking(agencyId: string, dto: any) {
    const [prop] = await this.ds.query(`SELECT * FROM kiki.short_let_properties WHERE "propertyId" = $1 AND "agencyId" = $2`, [dto.propertyId, agencyId]);
    if (!prop) throw new NotFoundException('Short-let property not found');
    const checkIn = new Date(dto.checkIn); const checkOut = new Date(dto.checkOut);
    if (checkIn >= checkOut) throw new BadRequestException('Check-out must be after check-in');
    const overlap = await this.ds.query(
      `SELECT id FROM kiki.short_let_bookings WHERE "propertyId" = $1 AND status NOT IN ('cancelled','declined') AND "checkIn" < $2 AND "checkOut" > $3 LIMIT 1`,
      [dto.propertyId, checkOut, checkIn],
    );
    if (overlap.length) throw new BadRequestException('Property already booked for these dates');
    const nights = Math.ceil((checkOut.getTime() - checkIn.getTime()) / 86400000);
    const totalAmount = nights * Number(prop.night_rate) + Number(prop.cleaning_fee || 0);
    const [row] = await this.ds.query(
      `INSERT INTO kiki.short_let_bookings ("agencyId", "propertyId", "guestName", "guestEmail", "guestPhone", "checkIn", "checkOut", guests, "totalAmount", "depositPaid", source, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'confirmed') RETURNING *`,
      [agencyId, dto.propertyId, dto.guestName, dto.guestEmail, dto.guestPhone, checkIn, checkOut, dto.guests || 1, totalAmount, dto.depositPaid || 0, dto.source || 'direct'],
    );
    return row;
  }

  async listBookings(agencyId: string, q: { page?: number; limit?: number; status?: string; propertyId?: string }) {
    const { page = 1, limit = 20, status, propertyId } = q;
    const params: any[] = [agencyId]; let where = 'WHERE b.agency_id = $1'; let idx = 2;
    if (status) { params.push(status); where += ` AND b.status = $${idx++}`; }
    if (propertyId) { params.push(propertyId); where += ` AND b.property_id = $${idx++}`; }
    params.push(limit, (page - 1) * limit);
    const rows = await this.ds.query(
      `SELECT b.*, s."listingName", s."nightRate", p."addressLine1", p.city, p.postcode
       FROM kiki.short_let_bookings b
       LEFT JOIN kiki.short_let_properties s ON s."propertyId" = b."propertyId"
       LEFT JOIN crm.properties p ON p.id = b."propertyId"
       ${where} ORDER BY b."checkIn" DESC LIMIT ${idx} OFFSET ${idx + 1}`, params,
    ).catch(() => []);
    const [{ count }] = await this.ds.query(`SELECT COUNT(*) FROM kiki.short_let_bookings b ${where}`, params.slice(0, -2)).catch(() => [{ count: 0 }]);
    return { results: rows, total: parseInt(count), page, limit };
  }

  async getBooking(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT b.*, s."listingName", s."nightRate", s."cleaningFee", s."checkInTime", s."checkOutTime", s.amenities, s."houseRules",
              p."addressLine1", p.city, p.postcode
       FROM kiki.short_let_bookings b
       LEFT JOIN kiki.short_let_properties s ON s."propertyId" = b."propertyId"
       LEFT JOIN crm.properties p ON p.id = b."propertyId"
       WHERE b.id = $1 AND b."agencyId" = $2`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Booking not found');
    return row;
  }

  async cancelBooking(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `UPDATE kiki.short_let_bookings SET status = 'cancelled', "cancelledAt" = NOW() WHERE id = $1 AND "agencyId" = $2 RETURNING *`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Booking not found');
    return row;
  }

  async getStats(agencyId: string) {
    const [propStats] = await this.ds.query(
      `SELECT COUNT(*)::int AS total_properties, COUNT(*) FILTER (WHERE status = 'active')::int AS active
       FROM kiki.short_let_properties WHERE "agencyId" = $1`,
      [agencyId],
    ).catch(() => [{ total_properties: 0, active: 0 }]);
    const [bookStats] = await this.ds.query(
      `SELECT COUNT(*)::int AS total_bookings,
              COUNT(*) FILTER (WHERE status = 'confirmed')::int AS confirmed,
              COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
              COALESCE(SUM("totalAmount") FILTER (WHERE status = 'confirmed'), 0)::numeric(10,2) AS revenue,
              COUNT(*) FILTER (WHERE "checkIn" >= NOW())::int AS upcoming
       FROM kiki.short_let_bookings WHERE "agencyId" = $1`,
      [agencyId],
    ).catch(() => [{ total_bookings: 0, confirmed: 0, cancelled: 0, revenue: 0, upcoming: 0 }]);
    return { ...propStats, ...bookStats };
  }
}
