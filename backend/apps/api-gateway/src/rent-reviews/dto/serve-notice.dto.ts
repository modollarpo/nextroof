import { IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';

export class ServeSection13NoticeDto {
  @IsOptional() @IsString() deliveryMethod?: string;

  @IsOptional() @IsString() notes?: string;
}

export class ServeCounterNoticeDto {
  @IsNumber()
  counterRent: number;

  @IsOptional() @IsString() notes?: string;
}
