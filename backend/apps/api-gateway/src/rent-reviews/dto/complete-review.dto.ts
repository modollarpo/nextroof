import { IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CompleteReviewDto {
  @IsNumber() @Min(0) finalRent: number;

  @IsOptional() @IsString() notes?: string;
}
