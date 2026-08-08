import { IsString, IsOptional, IsEnum, IsBoolean, IsArray, IsDateString, IsInt, ValidateNested, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RecurringRuleDto {
  @ApiProperty({ enum: ['daily', 'weekly', 'monthly', 'quarterly', 'yearly'] })
  @IsEnum(['daily', 'weekly', 'monthly', 'quarterly', 'yearly'])
  frequency: string;

  @ApiProperty() @IsInt() @Min(1) interval: number;

  @ApiPropertyOptional() @IsOptional() @IsDateString() endDate?: string;

  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) maxOccurrences?: number;
}

export class CreateTaskDto {
  @ApiProperty() @IsString() title: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiProperty({ enum: ['critical', 'high', 'medium', 'low'] })
  @IsEnum(['critical', 'high', 'medium', 'low'])
  priority: string;
  @ApiProperty({ enum: ['viewing', 'compliance', 'marketing', 'maintenance', 'admin', 'client', 'legal', 'financial', 'other'] })
  @IsEnum(['viewing', 'compliance', 'marketing', 'maintenance', 'admin', 'client', 'legal', 'financial', 'other'])
  category: string;
  @ApiPropertyOptional() @IsOptional() @IsString() assignedTo?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() propertyId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() leadId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() tenancyId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() contractId?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dueDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) estimatedMinutes?: number;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() tags?: string[];
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isRecurring?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() recurrenceRule?: string;
}

export class UpdateTaskDto {
  @ApiPropertyOptional() @IsOptional() @IsString() title?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional({ enum: ['critical', 'high', 'medium', 'low'] })
  @IsOptional() @IsEnum(['critical', 'high', 'medium', 'low'])
  priority?: string;
  @ApiPropertyOptional({ enum: ['todo', 'in_progress', 'in_review', 'done', 'cancelled'] })
  @IsOptional() @IsEnum(['todo', 'in_progress', 'in_review', 'done', 'cancelled'])
  status?: string;
  @ApiPropertyOptional({ enum: ['viewing', 'compliance', 'marketing', 'maintenance', 'admin', 'client', 'legal', 'financial', 'other'] })
  @IsOptional() @IsEnum(['viewing', 'compliance', 'marketing', 'maintenance', 'admin', 'client', 'legal', 'financial', 'other'])
  category?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() assignedTo?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dueDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) estimatedMinutes?: number;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() tags?: string[];
}

export class BulkUpdateTasksDto {
  @ApiProperty({ type: [String] }) @IsArray() taskIds: string[];
  @ApiProperty({ type: UpdateTaskDto }) @ValidateNested() @Type(() => UpdateTaskDto) updates: UpdateTaskDto;
}

export class FilterTasksDto {
  @ApiPropertyOptional({ enum: ['todo', 'in_progress', 'in_review', 'done', 'cancelled'] })
  @IsOptional() @IsEnum(['todo', 'in_progress', 'in_review', 'done', 'cancelled'])
  status?: string;
  @ApiPropertyOptional({ enum: ['critical', 'high', 'medium', 'low'] })
  @IsOptional() @IsEnum(['critical', 'high', 'medium', 'low'])
  priority?: string;
  @ApiPropertyOptional({ enum: ['viewing', 'compliance', 'marketing', 'maintenance', 'admin', 'client', 'legal', 'financial', 'other'] })
  @IsOptional() @IsEnum(['viewing', 'compliance', 'marketing', 'maintenance', 'admin', 'client', 'legal', 'financial', 'other'])
  category?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() assignedTo?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() propertyId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() leadId?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dueFrom?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dueTo?: string;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() tags?: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional({ enum: ['dueDate', 'createdAt', 'priority', 'status'] })
  @IsOptional() @IsEnum(['dueDate', 'createdAt', 'priority', 'status'])
  sortBy?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) page?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) limit?: number;
}

export class AddTaskCommentDto {
  @ApiProperty({ type: 'text' }) @IsString() body: string;
}
