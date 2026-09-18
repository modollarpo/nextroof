import { IsString, IsOptional, IsNumber, IsUUID, Min, IsObject, IsArray } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TopupDto {
  @ApiProperty()
  @IsNumber() @Min(0)
  amount: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  paymentMethod?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  reference?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  psp?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  regionCode?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  idempotencyKey?: string;
}

export class TransferDto {
  @ApiProperty()
  @IsUUID()
  toWalletId: string;

  @ApiProperty()
  @IsNumber() @Min(0)
  amount: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  description?: string;
}

export class EscrowDto {
  @ApiProperty()
  @IsUUID()
  targetWalletId: string;

  @ApiProperty()
  @IsNumber() @Min(0)
  amount: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  condition?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  tenancyId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  type?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  currency?: string;
}

export class IssueCardDto {
  @ApiProperty()
  @IsString()
  cardName: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(0)
  dailyLimit?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(0)
  monthlyLimit?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  currency?: string;
}
