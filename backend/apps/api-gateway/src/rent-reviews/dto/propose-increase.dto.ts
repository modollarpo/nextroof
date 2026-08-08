import { IsNumber, IsString, IsOptional, Min, Max } from 'class-validator';

export class ProposeIncreaseDto {
  @IsNumber() @Min(0) proposedRent: number;

  @IsString() justification: string;

  @IsOptional() @IsNumber() @Min(0) @Max(100) increasePct?: number;
}
