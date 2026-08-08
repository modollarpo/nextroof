import { IsString, IsOptional, IsNumber, IsDateString, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartialType } from '@nestjs/mapped-types';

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

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  floorArea?: number;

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
  @IsOptional() @IsNumber()
  rentAmount?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  startDate?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  endDate?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  terms?: Record<string, any>;
}
