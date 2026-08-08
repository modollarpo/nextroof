import { IsString, IsOptional, IsUUID, IsArray, IsObject, IsNumber, IsDateString, IsEmail, IsBoolean, IsIn, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTenancyDto {
  @ApiProperty()
  @IsUUID()
  propertyId: string;

  @ApiProperty()
  @IsDateString()
  startDate: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  endDate?: string;

  @ApiProperty()
  @IsNumber()
  monthlyRent: number;

  @ApiProperty()
  @IsString()
  currency: string;

  @ApiProperty()
  @IsNumber() @Min(0)
  depositAmount: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  depositScheme?: string;

  @ApiProperty({ enum: ['weekly', 'fortnightly', 'monthly', 'quarterly'] })
  @IsIn(['weekly', 'fortnightly', 'monthly', 'quarterly'])
  rentFrequency: string;

  @ApiProperty({ minimum: 1, maximum: 28 })
  @IsNumber() @Min(1) @Max(28)
  rentDueDay: number;

  @ApiProperty()
  @IsString()
  regionCode: string;

  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  contractId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  notes?: string;
}

export class EndTenancyDto {
  @ApiProperty()
  @IsDateString()
  endDate: string;

  @ApiProperty()
  @IsString()
  reason: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  notes?: string;
}

export class RaiseMaintenanceDto {
  @ApiProperty()
  @IsString()
  title: string;

  @ApiProperty()
  @IsString()
  description: string;

  @ApiProperty({ enum: ['plumbing', 'electrical', 'heating', 'structural', 'appliance', 'other'] })
  @IsIn(['plumbing', 'electrical', 'heating', 'structural', 'appliance', 'other'])
  category: string;

  @ApiProperty({ enum: ['emergency', 'urgent', 'routine'] })
  @IsIn(['emergency', 'urgent', 'routine'])
  urgency: string;

  @ApiPropertyOptional()
  @IsOptional() @IsArray() @IsString({ each: true })
  photos?: string[];

  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  tenancyId?: string;
}

export class UpdateMaintenanceStatusDto {
  @ApiProperty({ enum: ['completed', 'acknowledged', 'scheduled', 'in_progress', 'closed'] })
  @IsIn(['completed', 'acknowledged', 'scheduled', 'in_progress', 'closed'])
  status: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  notes?: string;
}

export class SharePassportDto {
  @ApiProperty()
  @IsEmail()
  agentEmail: string;
}
