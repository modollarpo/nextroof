import { IsNumber, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DepositCheckDto {
  @ApiProperty()
  @IsNumber() @Min(0)
  depositAmount: number;

  @ApiProperty()
  @IsNumber() @Min(0)
  weeklyRent: number;
}
