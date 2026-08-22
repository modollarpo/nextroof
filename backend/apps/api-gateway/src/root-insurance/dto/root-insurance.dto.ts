import { IsString, IsOptional, IsEmail, IsEnum, IsObject, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum InsuranceProductType {
  RGI = 'rgi',
  TLI = 'tli',
  DRI = 'dri',
}

export class CreateQuoteDto {
  @ApiProperty({ enum: InsuranceProductType })
  @IsEnum(InsuranceProductType)
  productType: InsuranceProductType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  tenancyId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  propertyId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  propertyDetails?: Record<string, any>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  tenantDetails?: Record<string, any>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  customFields?: Record<string, any>;
}

export class CreatePolicyholderDto {
  @ApiPropertyOptional({ enum: ['individual', 'company'] })
  @IsOptional()
  @IsString()
  type?: string;

  @ApiProperty()
  @IsString()
  firstName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  middleName?: string;

  @ApiProperty()
  @IsString()
  lastName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  dateOfBirth?: string;

  @ApiPropertyOptional({ enum: ['male', 'female'] })
  @IsOptional()
  @IsString()
  gender?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  idType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  idNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  idCountry?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  address?: Record<string, any>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  appData?: Record<string, any>;
}

export class IssuePolicyDto {
  @ApiProperty()
  @IsUUID()
  quotePackageId: string;

  @ApiProperty()
  @IsUUID()
  policyholderId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  tenancyId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  propertyId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  billingDay?: number;
}

export class CreateClaimDto {
  @ApiProperty()
  @IsUUID()
  policyId: string;

  @ApiPropertyOptional()
  @IsOptional()
  incidentDate?: Date;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  amount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  claimantData?: Record<string, any>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  moduleData?: Record<string, any>;
}

export class CancelPolicyDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiPropertyOptional({ enum: ['client', 'insurer'] })
  @IsOptional()
  @IsString()
  requestor?: string;
}
