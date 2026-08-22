import { IsString, IsOptional, IsBoolean, IsNumber, IsArray, IsObject, ValidateNested, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GuestyCredentialsDto {
  @ApiProperty({ description: 'Guesty Open API Client ID' })
  @IsString()
  clientId: string;

  @ApiProperty({ description: 'Guesty Open API Client Secret' })
  @IsString()
  clientSecret: string;
}

export class GuestyListingsQueryDto {
  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(1)
  page?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(1)
  limit?: number;
}

export class GuestyReservationsQueryDto {
  @ApiPropertyOptional()
  @IsOptional() @IsString()
  listingId?: string;

  @ApiPropertyOptional({ enum: ['new', 'confirmed', 'inProgress', 'closed', 'cancelled'] })
  @IsOptional() @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(1)
  page?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(1)
  limit?: number;
}

export class GuestyCalendarQueryDto {
  @ApiProperty()
  @IsString()
  listingId: string;

  @ApiProperty({ description: 'Start date YYYY-MM-DD' })
  @IsString()
  from: string;

  @ApiProperty({ description: 'End date YYYY-MM-DD' })
  @IsString()
  to: string;
}

export class GuestyCalendarUpdateDayDto {
  @ApiProperty({ description: 'Date YYYY-MM-DD' })
  @IsString()
  date: string;

  @ApiProperty({ enum: ['available', 'closed'] })
  @IsString()
  status: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  price?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  minStay?: number;
}

export class GuestyCalendarUpdateDto {
  @ApiProperty()
  @IsString()
  listingId: string;

  @ApiProperty({ type: [GuestyCalendarUpdateDayDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GuestyCalendarUpdateDayDto)
  days: GuestyCalendarUpdateDayDto[];
}

export class GuestyCreateListingDto {
  @ApiProperty()
  @IsString()
  title: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  bedrooms?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  bathrooms?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  accommodates?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  roomType?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  propertyType?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  address?: {
    street?: string;
    city?: string;
    zip?: string;
    country?: string;
    lat?: number;
    lng?: number;
  };

  @ApiPropertyOptional({ type: [Object] })
  @IsOptional() @IsArray()
  pictures?: Array<{ url: string; caption?: string; order?: number }>;
}
