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
  submitFeedback(@Body() body: any) { return this.feedback.submitFeedback(body); }

  @Post('feedback/outcome')
  recordOutcome(@Body() body: any) { return this.feedback.recordOutcome(body); }

  @Post('feedback/outcome/bulk')
  bulkRecordOutcomes(@Body() body: { outcomes: any[] }) { return this.feedback.bulkRecordOutcomes(body.outcomes); }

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
  registerModel(@Body() body: any) { return this.registry.registerModel(body); }

  @Get('models')
  listModels(@Query('status') status: string) { return this.registry.listModels(status); }

  @Get('models/:modelName/history')
  getVersionHistory(@Param('modelName') modelName: string) { return this.registry.getVersionHistory(modelName); }

  @Get('models/:modelName/performance')
  getPerformanceHistory(@Param('modelName') modelName: string, @Query('version') version: string) {
    return this.registry.getPerformanceHistory(modelName, version);
  }

  @Patch('models/:id/promote')
  promoteModel(@Param('id') id: string, @Body('status') status: string) {
    return this.registry.promoteModel(id, status as any);
  }

  @Post('models/ab-test')
  startAbTest(@Body() body: any) { return this.registry.startAbTest(body); }

  @Get('models/ab-test/:testId/evaluate')
  evaluateAbTest(@Param('testId') testId: string) { return this.registry.evaluateAbTest(testId); }

  @Post('models/ab-test/:testId/end')
  endAbTest(@Param('testId') testId: string, @Body('autoPromote') autoPromote: boolean) {
    return this.registry.endAbTest(testId, autoPromote);
  }

  // ── Prompt Optimization ──────────────────────────────────
  @Post('prompts')
  createVariant(@Body() body: any) { return this.promptOptimizer.createVariant(body); }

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
    @Body() body: { variables: Record<string, string>; temperature?: number; maxTokens?: number },
  ) {
    return this.promptOptimizer.generateWithVariant(promptName, body.variables, { temperature: body.temperature, maxTokens: body.maxTokens });
  }

  @Patch('prompts/:id/archive')
  archiveVariant(@Param('id') id: string) { return this.promptOptimizer.archiveVariant(id); }

  // ── Training Pipeline ────────────────────────────────────
  @Post('datasets')
  createDataset(@Body() body: any) { return this.pipeline.createDataset(body); }

  @Get('datasets')
  listDatasets(@Query('purpose') purpose: string) { return this.pipeline.listDatasets(purpose); }

  @Get('datasets/:id/stats')
  getDatasetStats(@Param('id') id: string) { return this.pipeline.getDatasetStats(id); }

  @Post('datasets/:id/collect')
  autoCollectExamples(@Param('id') id: string) { return this.pipeline.autoCollectExamples(id); }

  @Post('datasets/:id/correction')
  addCorrection(@Param('id') id: string, @Body() body: any) { return this.pipeline.addCorrection(id, body); }

  @Post('datasets/:id/preference')
  addPreferenceRanking(@Param('id') id: string, @Body() body: any) { return this.pipeline.addPreferenceRanking(id, body); }

  @Post('datasets/:id/export')
  exportDataset(@Param('id') id: string, @Body('format') format: string) {
    return this.pipeline.exportDataset(id, format as 'jsonl' | 'csv');
  }

  @Post('datasets/approve')
  approveExamples(@Body('exampleIds') exampleIds: string[]) { return this.pipeline.approveExamples(exampleIds); }

  // ── Metacognition ────────────────────────────────────────
  @Post('metacognition/evaluate')
  selfEvaluate(@Body() body: any) { return this.metacognition.selfEvaluate(body); }

  @Post('metacognition/calibration')
  recordCalibration(
    @Body('predictionType') predictionType: string,
    @Body('confidence') confidence: number,
    @Body('wasCorrect') wasCorrect: boolean,
  ) {
    return this.metacognition.recordCalibrationOutcome(predictionType, confidence, wasCorrect);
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
