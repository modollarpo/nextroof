import { IsString, IsOptional, IsNumber, IsUUID, IsArray, IsIn, IsObject, IsBoolean, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SubmitFeedbackDto {
  @ApiProperty()
  @IsString()
  predictionId: string;

  @ApiProperty()
  @IsString()
  source: string;

  @ApiProperty()
  @IsString()
  contentType: string;

  @ApiProperty({ minimum: 1, maximum: 5 })
  @IsNumber() @Min(1) @Max(5)
  rating: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  comment?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  sentiment?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  userId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  agencyId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  propertyId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  promptId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  promptVersion?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  modelName?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  modelVersion?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  confidence?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  aiInput?: Record<string, any>;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  aiOutput?: Record<string, any>;
}

export class RecordOutcomeDto {
  @ApiProperty()
  @IsString()
  predictionId: string;

  @ApiProperty()
  @IsString()
  predictionType: string;

  @ApiProperty()
  @IsString()
  modelName: string;

  @ApiProperty()
  @IsString()
  modelVersion: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  predictedScore?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  predictedConfidence?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  actualValue?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  actualOutcome?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  entityType?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  entityId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  agencyId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  resolutionNotes?: string;
}

export class BulkRecordOutcomesDto {
  @ApiProperty({ type: [RecordOutcomeDto] })
  @IsArray()
  outcomes: RecordOutcomeDto[];
}

export class RegisterModelDto {
  @ApiProperty()
  @IsString()
  modelName: string;

  @ApiProperty()
  @IsString()
  version: string;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  config?: Record<string, any>;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  systemPrompt?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  deployment?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  createdBy?: string;
}

export class PromoteModelDto {
  @ApiProperty({ enum: ['deprecated', 'staging', 'active'] })
  @IsIn(['deprecated', 'staging', 'active'])
  status: string;
}

export class StartAbTestDto {
  @ApiProperty()
  @IsString()
  modelName: string;

  @ApiProperty()
  @IsString()
  controlId: string;

  @ApiProperty()
  @IsString()
  variantId: string;

  @ApiProperty()
  @IsNumber()
  trafficSplit: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  durationDays?: number;
}

export class EndAbTestDto {
  @ApiPropertyOptional()
  @IsOptional() @IsBoolean()
  autoPromote?: boolean;
}

export class CreateVariantDto {
  @ApiProperty()
  @IsString()
  promptName: string;

  @ApiProperty()
  @IsString()
  variantName: string;

  @ApiProperty()
  @IsString()
  systemPrompt: string;

  @ApiProperty()
  @IsString()
  userPromptTemplate: string;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  variables?: Record<string, any>;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  trafficPercentage?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsBoolean()
  isControl?: boolean;
}

export class GenerateWithVariantDto {
  @ApiProperty()
  @IsObject()
  variables: Record<string, string>;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  temperature?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  maxTokens?: number;
}

export class CreateDatasetDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  description?: string;

  @ApiProperty({ enum: ['fine_tuning', 'evaluation', 'prompt_optimization', 'rag'] })
  @IsIn(['fine_tuning', 'evaluation', 'prompt_optimization', 'rag'])
  purpose: string;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  filters?: Record<string, any>;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  minRating?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  dateFrom?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  dateTo?: string;
}

export class AddCorrectionDto {
  @ApiProperty()
  @IsObject()
  input: Record<string, any>;

  @ApiProperty()
  @IsObject()
  incorrectOutput: Record<string, any>;

  @ApiProperty()
  @IsObject()
  correctedOutput: Record<string, any>;

  @ApiProperty()
  @IsString()
  curatedBy: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  qualityScore?: number;
}

export class AddPreferenceRankingDto {
  @ApiProperty()
  @IsObject()
  input: Record<string, any>;

  @ApiProperty()
  @IsArray()
  outputs: { content: string; rank: number; reason?: string }[];

  @ApiProperty()
  @IsString()
  curatedBy: string;
}

export class ExportDatasetDto {
  @ApiProperty({ enum: ['jsonl', 'csv'] })
  @IsIn(['jsonl', 'csv'])
  format: string;
}

export class ApproveExamplesDto {
  @ApiProperty()
  @IsArray() @IsString({ each: true })
  exampleIds: string[];
}

export class SelfEvaluateDto {
  @ApiProperty()
  @IsString()
  predictionId: string;

  @ApiProperty()
  @IsString()
  predictionType: string;

  @ApiProperty()
  @IsObject()
  input: Record<string, any>;

  @ApiProperty()
  @IsObject()
  output: Record<string, any>;

  @ApiProperty()
  @IsNumber()
  modelConfidence: number;

  @ApiProperty()
  @IsString()
  modelVersion: string;
}

export class RecordCalibrationDto {
  @ApiProperty()
  @IsString()
  predictionType: string;

  @ApiProperty({ minimum: 0, maximum: 1 })
  @IsNumber() @Min(0) @Max(1)
  confidence: number;

  @ApiProperty()
  @IsBoolean()
  wasCorrect: boolean;
}
