import { IsString, IsOptional, IsUUID, IsArray, IsObject, IsDateString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartialType } from '@nestjs/mapped-types';

export class CreateInspectionDto {
  @ApiProperty()
  @IsUUID()
  propertyId: string;

  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  tenancyId?: string;

  @ApiProperty()
  @IsString()
  inspectionType: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  scheduledAt?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  scheduledDate?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  notes?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  assigneeId?: string;
}

export class UpdateInspectionDto extends PartialType(CreateInspectionDto) {
  @ApiPropertyOptional()
  @IsOptional() @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  reportUrl?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  completedAt?: string;
}

export class CompleteInspectionDto {
  @ApiProperty()
  @IsString()
  status: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  summary?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  notes?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsArray()
  findings?: Record<string, unknown>[];

  @ApiPropertyOptional()
  @IsOptional() @IsArray() @IsString({ each: true })
  photoUrls?: string[];

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  metadata?: Record<string, unknown>;
}
