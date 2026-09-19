import { IsString, IsOptional, IsNumber, IsUUID, Min, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AffordabilityDto {
  @ApiProperty()
  @IsNumber() @Min(0)
  annualIncome: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(0)
  otherIncome?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(0)
  monthlyOutgoings?: number;

  @ApiProperty()
  @IsNumber() @Min(0)
  depositAmount: number;

  @ApiProperty()
  @IsNumber() @Min(0)
  propertyValue: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(1)
  termYears?: number;

  @ApiPropertyOptional({ description: 'Use verified Open Banking income when available' })
  @IsOptional() @IsString()
  useVerifiedIncome?: string;
}

export class RequestDipDto {
  @ApiProperty()
  @IsString()
  lenderId: string;

  @ApiProperty()
  @IsNumber() @Min(0)
  propertyValue: number;

  @ApiProperty()
  @IsNumber() @Min(0)
  depositAmount: number;

  @ApiProperty()
  @IsNumber() @Min(0)
  annualIncome: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(1)
  termYears?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  propertyId?: string;

  @ApiPropertyOptional({ description: 'Use verified Open Banking income when available' })
  @IsOptional()
  useVerifiedIncome?: boolean;
}
