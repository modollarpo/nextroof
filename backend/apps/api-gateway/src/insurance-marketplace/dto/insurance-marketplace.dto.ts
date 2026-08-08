import { IsString, IsOptional, IsUUID, IsNumber, IsDateString, IsObject, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartialType } from '@nestjs/mapped-types';

export class CreatePolicyDto {
  @ApiProperty()
  @IsUUID()
  propertyId: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  provider?: string;

  @ApiProperty()
  @IsString()
  policyType: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  policyNumber?: string;

  @ApiProperty()
  @IsNumber()
  premium: number;

  @ApiPropertyOptional()
  @IsOptional() @IsIn(['monthly', 'annual', 'quarterly'])
  premiumFrequency?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  coverageAmount?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  excessAmount?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  startDate?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  endDate?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  renewalDate?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  documentUrl?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  coverage?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  notes?: string;
}

export class UpdatePolicyDto extends PartialType(CreatePolicyDto) {}
