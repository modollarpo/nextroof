import { IsString, IsOptional, IsUUID, IsArray, IsObject, IsNumber, IsIn, Min, Max, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateMaintenanceRequestDto {
  @ApiProperty()
  @IsUUID()
  tenantId: string;

  @ApiProperty()
  @IsUUID()
  propertyId: string;

  @ApiProperty()
  @IsString()
  category: string;

  @ApiProperty()
  @IsString()
  priority: string;

  @ApiProperty()
  @IsString()
  title: string;

  @ApiProperty()
  @IsString()
  description: string;
}

export class UpdateMaintenanceRequestDto {
  @ApiPropertyOptional()
  @IsOptional() @IsString()
  category?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  priority?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  title?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  assignedTo?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  estimatedCost?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  notes?: string;
}

export class CompleteMaintenanceRequestDto {
  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  actualCost?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  resolutionNotes?: string;
}

export class RateMaintenanceRequestDto {
  @ApiProperty({ minimum: 1, maximum: 5 })
  @IsNumber() @Min(1) @Max(5)
  rating: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  feedback?: string;
}

export class UploadTenantDocumentDto {
  @ApiProperty()
  @IsUUID()
  tenantId: string;

  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsString()
  type: string;

  @ApiProperty()
  @IsString()
  url: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  fileSize?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsBoolean()
  sharedWithTenant?: boolean;
}

export class CreateTenantReviewDto {
  @ApiProperty()
  @IsUUID()
  tenantId: string;

  @ApiProperty()
  @IsUUID()
  propertyId: string;

  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  tenancyId?: string;

  @ApiProperty({ minimum: 1, maximum: 5 })
  @IsNumber() @Min(1) @Max(5)
  rating: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  reviewText?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  category?: string;
}
