import { IsString, IsOptional, IsNumber, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SaveAnalysisDto {
  @ApiPropertyOptional()
  @IsOptional() @IsString()
  propertyId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  address?: string;

  @ApiProperty()
  @IsNumber()
  purchasePrice: number;

  @ApiProperty()
  @IsNumber()
  monthlyRent: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  annualCosts?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  mortgageRate?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  ltvPct?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  holdingYears?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  capitalGrowth?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  result?: any;
}
