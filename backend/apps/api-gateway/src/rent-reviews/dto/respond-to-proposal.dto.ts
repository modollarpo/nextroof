import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class RespondToProposalDto {
  @IsEnum(['accept', 'counter', 'dispute'])
  response: 'accept' | 'counter' | 'dispute';

  @IsOptional() @IsNumber() @Min(0) counterRent?: number;

  @IsOptional() @IsString() notes?: string;
}
