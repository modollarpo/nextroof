// ============================================================
// NextRoof — AI Training Controller
// REST API for feedback, model registry, prompts, training, metacognition
// ============================================================
import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AiFeedbackService } from './ai-feedback.service';
import { ModelRegistryService } from './model-registry.service';
import { PromptOptimizerService } from './prompt-optimizer.service';
import { TrainingPipelineService } from './training-pipeline.service';
import { MetacognitionService } from './metacognition.service';
import {
  SubmitFeedbackDto, RecordOutcomeDto, BulkRecordOutcomesDto,
  RegisterModelDto, PromoteModelDto, StartAbTestDto, EndAbTestDto,
  CreateVariantDto, GenerateWithVariantDto,
  CreateDatasetDto, AddCorrectionDto, AddPreferenceRankingDto, ExportDatasetDto, ApproveExamplesDto,
  SelfEvaluateDto, RecordCalibrationDto,
} from './dto/ai-training.dto';

@Controller('ai-training')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'super_admin', 'agent')
export class AiTrainingController {
  constructor(
    private feedback: AiFeedbackService,
    private registry: ModelRegistryService,
    private promptOptimizer: PromptOptimizerService,
    private pipeline: TrainingPipelineService,
    private metacognition: MetacognitionService,
  ) {}

  // ── Feedback ─────────────────────────────────────────────
  @Post('feedback')
  submitFeedback(@Body() dto: SubmitFeedbackDto) { return this.feedback.submitFeedback(dto); }

  @Post('feedback/outcome')
  recordOutcome(@Body() dto: RecordOutcomeDto) { return this.feedback.recordOutcome(dto); }

  @Post('feedback/outcome/bulk')
  bulkRecordOutcomes(@Body() dto: BulkRecordOutcomesDto) { return this.feedback.bulkRecordOutcomes(dto.outcomes); }

  @Get('feedback/analytics')
  getFeedbackAnalytics(@Query() q: any) { return this.feedback.getFeedbackAnalytics(q); }

  @Get('feedback/model/:modelName')
  getModelPerformance(@Param('modelName') modelName: string) { return this.feedback.getModelPerformance(modelName); }

  @Get('feedback/unresolved')
  getUnresolvedPredictions(@Query('type') type: string, @Query('days') days: string) {
    return this.feedback.getUnresolvedPredictions(type, parseInt(days) || 7);
  }

  // ── Model Registry ───────────────────────────────────────
  @Post('models')
  registerModel(@Body() dto: RegisterModelDto) { return this.registry.registerModel(dto); }

  @Get('models')
  listModels(@Query('status') status: string) { return this.registry.listModels(status); }

  @Get('models/:modelName/history')
  getVersionHistory(@Param('modelName') modelName: string) { return this.registry.getVersionHistory(modelName); }

  @Get('models/:modelName/performance')
  getPerformanceHistory(@Param('modelName') modelName: string, @Query('version') version: string) {
    return this.registry.getPerformanceHistory(modelName, version);
  }

  @Patch('models/:id/promote')
  promoteModel(@Param('id') id: string, @Body() dto: PromoteModelDto) {
    return this.registry.promoteModel(id, dto.status as any);
  }

  @Post('models/ab-test')
  startAbTest(@Body() dto: StartAbTestDto) { return this.registry.startAbTest(dto as any); }

  @Get('models/ab-test/:testId/evaluate')
  evaluateAbTest(@Param('testId') testId: string) { return this.registry.evaluateAbTest(testId); }

  @Post('models/ab-test/:testId/end')
  endAbTest(@Param('testId') testId: string, @Body() dto: EndAbTestDto) {
    return this.registry.endAbTest(testId, dto.autoPromote);
  }

  // ── Prompt Optimization ──────────────────────────────────
  @Post('prompts')
  createVariant(@Body() dto: CreateVariantDto) { return this.promptOptimizer.createVariant(dto); }

  @Get('prompts')
  listVariants(@Query('name') name: string) { return this.promptOptimizer.listVariants(name); }

  @Get('prompts/:promptName/evaluate')
  evaluateVariants(@Param('promptName') promptName: string) {
    return this.promptOptimizer.evaluateVariants(promptName);
  }

  @Get('prompts/:promptName/suggest')
  suggestImprovements(@Param('promptName') promptName: string) {
    return this.promptOptimizer.suggestImprovements(promptName);
  }

  @Post('prompts/:promptName/generate')
  generateWithVariant(
    @Param('promptName') promptName: string,
    @Body() dto: GenerateWithVariantDto,
  ) {
    return this.promptOptimizer.generateWithVariant(promptName, dto.variables, { temperature: dto.temperature, maxTokens: dto.maxTokens });
  }

  @Patch('prompts/:id/archive')
  archiveVariant(@Param('id') id: string) { return this.promptOptimizer.archiveVariant(id); }

  // ── Training Pipeline ────────────────────────────────────
  @Post('datasets')
  createDataset(@Body() dto: CreateDatasetDto) { return this.pipeline.createDataset(dto as any); }

  @Get('datasets')
  listDatasets(@Query('purpose') purpose: string) { return this.pipeline.listDatasets(purpose); }

  @Get('datasets/:id/stats')
  getDatasetStats(@Param('id') id: string) { return this.pipeline.getDatasetStats(id); }

  @Post('datasets/:id/collect')
  autoCollectExamples(@Param('id') id: string) { return this.pipeline.autoCollectExamples(id); }

  @Post('datasets/:id/correction')
  addCorrection(@Param('id') id: string, @Body() dto: AddCorrectionDto) { return this.pipeline.addCorrection(id, dto as any); }

  @Post('datasets/:id/preference')
  addPreferenceRanking(@Param('id') id: string, @Body() dto: AddPreferenceRankingDto) { return this.pipeline.addPreferenceRanking(id, dto as any); }

  @Post('datasets/:id/export')
  exportDataset(@Param('id') id: string, @Body() dto: ExportDatasetDto) {
    return this.pipeline.exportDataset(id, dto.format as any);
  }

  @Post('datasets/approve')
  approveExamples(@Body() dto: ApproveExamplesDto) { return this.pipeline.approveExamples(dto.exampleIds); }

  // ── Metacognition ────────────────────────────────────────
  @Post('metacognition/evaluate')
  selfEvaluate(@Body() dto: SelfEvaluateDto) { return this.metacognition.selfEvaluate(dto as any); }

  @Post('metacognition/calibration')
  recordCalibration(@Body() dto: RecordCalibrationDto) {
    return this.metacognition.recordCalibrationOutcome(dto.predictionType, dto.confidence, dto.wasCorrect);
  }

  @Get('metacognition/calibration')
  getCalibrationStats(@Query('predictionType') predictionType: string) {
    return this.metacognition.getCalibrationStats(predictionType);
  }

  @Get('metacognition/evaluations')
  getRecentEvaluations(@Query('predictionType') type: string, @Query('limit') limit: string) {
    return this.metacognition.getRecentEvaluations({ predictionType: type, limit: parseInt(limit) || 50 });
  }

  @Get('metacognition/distribution')
  getConfidenceDistribution() { return this.metacognition.getConfidenceDistribution(); }
}
