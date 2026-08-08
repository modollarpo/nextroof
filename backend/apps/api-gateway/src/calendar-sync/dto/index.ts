import { IsString, IsOptional, IsEnum, IsBoolean, IsArray, IsDateString, IsInt, ValidateNested, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ConnectCalendarDto {
  @ApiProperty({ enum: ['google', 'outlook', 'caldav', 'apple'] })
  @IsEnum(['google', 'outlook', 'caldav', 'apple'])
  provider: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  accessToken?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  refreshToken?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  calendarId?: string;

  @ApiPropertyOptional({ enum: ['pull', 'push', 'bidirectional'] })
  @IsOptional() @IsEnum(['pull', 'push', 'bidirectional'])
  syncDirection?: string;
}

export class AttendeeDto {
  @ApiProperty() @IsString() email: string;
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
}

export class CreateCalendarEventDto {
  @ApiProperty() @IsString() title: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() location?: string;
  @ApiProperty() @IsDateString() startTime: string;
  @ApiProperty() @IsDateString() endTime: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() allDay?: boolean;
  @ApiProperty({ enum: ['viewing', 'inspection', 'meeting', 'deadline', 'task', 'reminder', 'other'] })
  @IsEnum(['viewing', 'inspection', 'meeting', 'deadline', 'task', 'reminder', 'other'])
  eventType: string;
  @ApiPropertyOptional() @IsOptional() @IsString() propertyId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() leadId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() tenancyId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() recurrenceRule?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) @Max(1440) reminderMinutes?: number;
  @ApiPropertyOptional({ type: [AttendeeDto] })
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => AttendeeDto)
  attendees?: AttendeeDto[];
}

export class UpdateCalendarEventDto {
  @ApiPropertyOptional() @IsOptional() @IsString() title?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() location?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() startTime?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() endTime?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() allDay?: boolean;
  @ApiPropertyOptional({ enum: ['viewing', 'inspection', 'meeting', 'deadline', 'task', 'reminder', 'other'] })
  @IsOptional() @IsEnum(['viewing', 'inspection', 'meeting', 'deadline', 'task', 'reminder', 'other'])
  eventType?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() recurrenceRule?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() reminderMinutes?: number;
  @ApiPropertyOptional({ type: [AttendeeDto] })
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => AttendeeDto)
  attendees?: AttendeeDto[];
}

export class SyncCalendarDto {
  @ApiPropertyOptional() @IsOptional() @IsString() connectionId?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() forceFullSync?: boolean;
}

export class CheckConflictsDto {
  @ApiProperty() @IsDateString() startTime: string;
  @ApiProperty() @IsDateString() endTime: string;
  @ApiPropertyOptional() @IsOptional() @IsString() excludeEventId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() agentId?: string;
}
