import {
  IsString, IsNumber, IsBoolean, IsOptional, IsIn, Min, IsArray, IsUUID,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class QuoteDto {
  @ApiProperty()
  @IsString()
  region: string;

  @ApiProperty()
  @IsString()
  plan: string;

  @ApiProperty({ enum: ['monthly', 'annual'] })
  @IsIn(['monthly', 'annual'])
  billing: 'monthly' | 'annual';

  @ApiProperty()
  @IsNumber() @Min(1)
  units: number;

  @ApiPropertyOptional()
  @IsOptional() @IsArray() @IsString({ each: true })
  addOns?: string[];

  @ApiPropertyOptional()
  @IsOptional() @IsBoolean()
  includeVat?: boolean;
}

export class ChangePlanDto {
  @ApiProperty()
  @IsString()
  plan: string;

  @ApiProperty({ enum: ['monthly', 'annual'] })
  @IsIn(['monthly', 'annual'])
  billing: 'monthly' | 'annual';

  @ApiProperty()
  @IsString()
  region: string;
}

export class LtvSnapshotDto {
  @ApiProperty()
  @IsUUID()
  userId: string;

  @ApiProperty()
  @IsString()
  userRole: string;

  @ApiProperty()
  @IsNumber()
  revenue: number;

  @ApiProperty({ enum: ['subscription', 'transaction', 'commission', 'addon'] })
  @IsIn(['subscription', 'transaction', 'commission', 'addon'])
  revenueType: 'subscription' | 'transaction' | 'commission' | 'addon';

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  cost?: number;
}
