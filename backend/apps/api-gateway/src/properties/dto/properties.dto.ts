import { IsString, IsOptional, IsNumber, IsUUID, IsArray, IsIn, IsObject, IsBoolean, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartialType } from '@nestjs/mapped-types';

export class CreateSavedSearchDto {
  @ApiProperty()
  @IsObject()
  filters: Record<string, unknown>;

  @ApiPropertyOptional({ enum: ['instant', 'daily', 'weekly'] })
  @IsOptional() @IsIn(['instant', 'daily', 'weekly'])
  alertFrequency?: string;
}

export class CreatePropertyDto {
  @ApiProperty({ enum: ['lettings', 'rental', 'rent', 'sale', 'commercial'] })
  @IsIn(['lettings', 'rental', 'rent', 'sale', 'commercial', 'new_build'])
  listingType: string;

  @ApiProperty()
  @IsString()
  propertyType: string;

  @ApiProperty()
  @IsNumber() @Min(0)
  bedrooms: number;

  @ApiProperty()
  @IsNumber() @Min(0)
  bathrooms: number;

  @ApiProperty()
  @IsNumber()
  price: number;

  @ApiProperty()
  @IsString()
  currency: string;

  @ApiProperty()
  @IsString()
  addressLine1: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  addressLine2?: string;

  @ApiProperty()
  @IsString()
  city: string;

  @ApiProperty()
  @IsString()
  postcode: string;

  @ApiProperty()
  @IsString()
  countryCode: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  lat?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  lon?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  sqm?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  sqft?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  receptions?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  floor?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  totalFloors?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  yearBuilt?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  epcRating?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsArray() @IsString({ each: true })
  features?: string[];

  @ApiPropertyOptional()
  @IsOptional() @IsArray() @IsString({ each: true })
  nearbyAmenities?: string[];

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  regionCode?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  agentId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  landlordId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  tenure?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  councilTaxBand?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  serviceCharge?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  groundRent?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  parking?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsBoolean()
  garden?: boolean;

  @ApiPropertyOptional()
  @IsOptional() @IsBoolean()
  ensuite?: boolean;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  furnished?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  deposit?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  holdingDeposit?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  pricePerWeek?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsBoolean()
  petFriendly?: boolean;

  @ApiPropertyOptional()
  @IsOptional() @IsBoolean()
  evCharging?: boolean;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  availabilityDate?: string;

  @ApiPropertyOptional({ enum: ['draft', 'published', 'archived'] })
  @IsOptional() @IsIn(['draft', 'published', 'archived'])
  status?: string;
}

export class UpdatePropertyDto extends PartialType(CreatePropertyDto) {}

export class SaveVirtualTourDto {
  @ApiProperty()
  @IsString()
  tourUrl: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  provider?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  metadata?: Record<string, unknown>;
}
