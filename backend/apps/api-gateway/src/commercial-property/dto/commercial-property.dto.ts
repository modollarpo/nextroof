import { IsString, IsOptional, IsNumber, IsDateString, IsObject, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartialType } from '@nestjs/mapped-types';

/** Post-2020 UK Planning Use Classes (valid values for useClass field) */
const VALID_USE_CLASSES = [
  // Class E — Commercial, Business & Service
  'E(a)', 'E(b)', 'E(c)(i)', 'E(c)(ii)', 'E(c)(iii)',
  'E(d)(i)', 'E(d)(ii)', 'E(d)(iii)', 'E(e)', 'E(f)',
  'E(g)(i)', 'E(g)(ii)', 'E(g)(iii)',
  // Class F.1 — Learning & Non-residential Institutions
  'F.1(a)', 'F.1(b)', 'F.1(c)', 'F.1(d)',
  // Class F.2 — Local Community Uses
  'F.2(a)', 'F.2(b)', 'F.2(c)', 'F.2(d)',
  // Sui generis
  'sui_generis_drinking', 'sui_generis_hotfood', 'sui_generis_cinema',
  'sui_generis_live_music', 'sui_generis_betting', 'sui_generis_launderette',
  'sui_generis_casino', 'sui_generis_lido',
  // Legacy codes (backward compatibility)
  'A1', 'A2', 'A3', 'A4', 'A5', 'B1', 'B2', 'B8',
  'C1', 'C2', 'C3', 'D1', 'D2',
];

export class CreateCommercialPropertyDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsString()
  address: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  postcode?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  propertyType?: string;

  @ApiPropertyOptional({ description: 'Post-2020 UK planning use class (e.g. E(a), F.1(a), sui_generis_drinking)' })
  @IsOptional() @IsString() @IsIn(VALID_USE_CLASSES, { message: `useClass must be one of: ${VALID_USE_CLASSES.join(', ')}` })
  useClass?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  floorArea?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  parkingSpaces?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  epcRating?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  epcExpiry?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  serviceCharge?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  serviceChargePeriod?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  insuranceCost?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  businessRates?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  energyPerformance?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  amenities?: string[];

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  certifications?: Record<string, any>;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  metadata?: Record<string, any>;
}

export class UpdateCommercialPropertyDto extends PartialType(CreateCommercialPropertyDto) {}

export class CreateCommercialLeaseDto {
  @ApiProperty()
  @IsString()
  propertyId: string;

  @ApiProperty()
  @IsString()
  tenantName: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  tenantId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @IsIn(['full_repairing', 'internal_repairing', 'fully_insuring', 'other'])
  leaseType?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  rentAmount?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @IsIn(['yearly', 'quarterly', 'monthly', 'weekly'])
  rentFrequency?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  rentReviewType?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  rentReviewPeriod?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  termYears?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  startDate?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  endDate?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  breakDate?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  breakNoticeMonths?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  securityOfTenure?: string;

  @ApiPropertyOptional({ description: 'Description of permitted use under the lease' })
  @IsOptional() @IsString()
  permittedUse?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  terms?: Record<string, any>;
}
