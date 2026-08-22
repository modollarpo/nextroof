import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class SubmitContactDto {
  @IsIn(['contact', 'help', 'careers', 'support', 'demo', 'new_homes', 'property'])
  source: string = 'contact';

  @IsString() @IsNotEmpty() @MaxLength(120)
  name: string;

  @IsEmail() @MaxLength(255)
  email: string;

  @IsOptional() @IsString() @MaxLength(120)
  company?: string;

  @IsOptional() @IsString() @MaxLength(255)
  subject?: string;

  @IsString() @IsNotEmpty() @MaxLength(10000)
  message: string;

  @IsOptional() @IsString() @MaxLength(40)
  phone?: string;

  @IsOptional() @IsString() @MaxLength(64)
  propertyId?: string;

  @IsOptional() @IsString() @MaxLength(64)
  agentId?: string;
}
