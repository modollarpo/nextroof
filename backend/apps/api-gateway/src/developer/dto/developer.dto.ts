import { IsString, IsOptional, IsNumber, IsUUID, IsArray, IsIn, IsObject, IsDateString, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartialType } from '@nestjs/mapped-types';

export class CreateProjectDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  type?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  location?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  city?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  country?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  lat?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  lng?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  totalUnits?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  completionDate?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  launchDate?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  minPrice?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  maxPrice?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  brochureUrl?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsArray() @IsString({ each: true })
  photos?: string[];

  @ApiPropertyOptional()
  @IsOptional() @IsArray() @IsString({ each: true })
  amenities?: string[];
}

export class UpdateProjectDto extends PartialType(CreateProjectDto) {}

export class CreateUnitDto {
  @ApiProperty()
  @IsString()
  unitNumber: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  type?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  floor?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(0)
  bedrooms?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(0)
  bathrooms?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(0)
  floorAreaSqm?: number;

  @ApiProperty()
  @IsNumber()
  price: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsArray() @IsString({ each: true })
  features?: string[];

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  floorplan?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  completionDate?: string;
}

export class AddToPipelineDto {
  @ApiProperty()
  @IsUUID()
  unitId: string;

  @ApiProperty()
  @IsUUID()
  projectId: string;

  @ApiProperty()
  @IsUUID()
  buyerId: string;

  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  agentId?: string;
}
