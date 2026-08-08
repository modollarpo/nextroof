import { IsString, IsOptional, IsNumber, IsUUID, IsArray, IsIn, Min, Max, IsObject, IsBoolean, IsDateString, IsEmail } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartialType } from '@nestjs/mapped-types';

export class RegisterContractorDto {
  @ApiProperty()
  @IsString()
  businessName: string;

  @ApiProperty()
  @IsArray() @IsString({ each: true })
  trades: string[];

  @ApiProperty()
  @IsArray() @IsString({ each: true })
  regionCodes: string[];

  @ApiProperty()
  @IsString()
  phone: string;

  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiProperty()
  @IsString()
  addressLine1: string;

  @ApiProperty()
  @IsString()
  city: string;

  @ApiProperty()
  @IsString()
  postcode: string;

  @ApiProperty()
  @IsString()
  countryCode: string;

  @ApiProperty()
  @IsNumber()
  lat: number;

  @ApiProperty()
  @IsNumber()
  lon: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  insuranceRef?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  insuranceExpiry?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  vatNumber?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsArray() @IsString({ each: true })
  certifications?: string[];

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  bio?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  hourlyRate?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  currency?: string;
}

export class UpdateContractorDto extends PartialType(RegisterContractorDto) {}

export class CreateJobDto {
  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  tenancyId?: string;

  @ApiProperty()
  @IsUUID()
  propertyId: string;

  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  maintenanceRequestId?: string;

  @ApiProperty()
  @IsString()
  title: string;

  @ApiProperty()
  @IsString()
  description: string;

  @ApiProperty()
  @IsString()
  agencyId?: string;

  @ApiProperty()
  @IsString()
  category: string;

  @ApiProperty({ enum: ['emergency', 'urgent', 'routine'] })
  @IsIn(['emergency', 'urgent', 'routine'])
  urgency: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  estimatedCost?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  budgetMax?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  preferredDate?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsBoolean()
  autoMatch?: boolean;
}

export class CompleteJobDto {
  @ApiPropertyOptional()
  @IsOptional() @IsString()
  notes?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsArray()
  photos?: string[];

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  actualCost?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  invoiceUrl?: string;
}

export class RateJobDto {
  @ApiProperty({ minimum: 1, maximum: 5 })
  @IsNumber() @Min(1) @Max(5)
  rating: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  review?: string;
}
