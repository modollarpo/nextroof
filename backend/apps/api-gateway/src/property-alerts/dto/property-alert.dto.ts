import { IsString, IsOptional, IsUUID, IsArray, IsObject, IsIn, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartialType } from '@nestjs/mapped-types';

export class CreatePropertyAlertDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty({ enum: ['price_drop', 'new_listing', 'status_change', 'saved_property_match'] })
  @IsIn(['price_drop', 'new_listing', 'status_change', 'saved_property_match'])
  alertType: string;

  @ApiPropertyOptional()
  @IsOptional() @IsIn(['instant', 'daily', 'weekly'])
  frequency?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  filters?: Record<string, any>;

  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  propertyId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsBoolean()
  isActive?: boolean;
}

export class UpdatePropertyAlertDto extends PartialType(CreatePropertyAlertDto) {}
