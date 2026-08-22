import { IsString, IsOptional, IsNumber, IsArray, IsObject, IsUUID, IsIn, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GenerateDescriptionDto {
  @ApiProperty()
  @IsString()
  propertyType: string;

  @ApiProperty()
  @IsNumber()
  bedrooms: number;

  @ApiProperty()
  @IsNumber()
  bathrooms: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  location?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsArray() @IsString({ each: true })
  features?: string[];

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  tone?: string;
}

export class GenerateEmailDto {
  @ApiProperty()
  @IsString()
  recipientName: string;

  @ApiProperty()
  @IsString()
  subject: string;

  @ApiProperty()
  @IsString()
  context: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  tone?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  templateName?: string;
}

export class ScreenTenantDto {
  @ApiProperty()
  @IsUUID()
  tenantId: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  propertyId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  monthlyIncome?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  employmentStatus?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  additionalData?: Record<string, unknown>;
}

export class InvestorAnalyticsDto {
  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  propertyId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  purchasePrice?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  deposit?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  mortgageRate?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  timeframe?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  monthlyRent?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  annualCosts?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  ltvPct?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  holdingYears?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  capitalGrowth?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  currency?: string;
}

export class PostcodeAvmDto {
  @ApiProperty()
  @IsString()
  postcode: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  propertyType?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  bedrooms?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  squareFootage?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  condition?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  furnished?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  sqm?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  bathrooms?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  yearBuilt?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsBoolean()
  hasParking?: boolean;
}
