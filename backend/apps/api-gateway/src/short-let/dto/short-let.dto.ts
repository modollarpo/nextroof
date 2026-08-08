import { IsString, IsOptional, IsNumber, IsUUID, IsArray, IsObject, IsDateString, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartialType } from '@nestjs/mapped-types';

export class CreateShortLetPropertyDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsString()
  address: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  postcode?: string;

  @ApiProperty()
  @IsNumber() @Min(0)
  nightlyRate: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(0)
  bedrooms?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(0)
  bathrooms?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(0)
  maxGuests?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsArray() @IsString({ each: true })
  amenities?: string[];

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  metadata?: Record<string, unknown>;
}

export class UpdateShortLetPropertyDto extends PartialType(CreateShortLetPropertyDto) {}

export class CreateBookingDto {
  @ApiProperty()
  @IsUUID()
  propertyId: string;

  @ApiProperty()
  @IsDateString()
  checkIn: string;

  @ApiProperty()
  @IsDateString()
  checkOut: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(1)
  guests?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  guestInfo?: Record<string, unknown>;
}
