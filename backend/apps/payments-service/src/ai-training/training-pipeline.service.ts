// ============================================================
// NextRoof — AI Training Pipeline Service
// Curate training data, prepare datasets, manage collections
// ============================================================
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { Cron, CronExpression } from '@nestjs/schedule';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { StorageService } from '../common/storage/storage.interface';
import { TrainingDataset, TrainingExample, AiFeedback, PredictionOutcome } from './ai-training.entities';

@Injectable()
export class TrainingPipelineService {
  private readonly logger = new Logger(TrainingPipelineService.name);

  constructor(
    @InjectRepository(TrainingDataset) private datasets: Repository<TrainingDataset>,
    @InjectRepository(TrainingExample) private examples: Repository<TrainingExample>,
    @InjectRepository(AiFeedback) private feedback: Repository<AiFeedback>,
    @InjectRepository(PredictionOutcome) private outcomes: Repository<PredictionOutcome>,
    @InjectRedis() private redis: Redis,
    private kafka: KafkaProducerService,
    private storage: StorageService,
  ) {}

  // ── Create a new dataset ─────────────────────────────────
  async createDataset(params: {
    name: string;
    description?: string;
    purpose: 'fine_tuning' | 'evaluation' | 'prompt_optimization' | 'rag';
    filters?: Record<string, any>;
    minRating?: number;
    dateFrom?: Date;
    dateTo?: Date;
  }): Promise<{ id: string }> {
    const dataset = await this.datasets.save({
      name: params.name,
      description: params.description,
      purpose: params.purpose,
      status: 'building',
      filters: params.filters ?? {},
      minRating: params.minRating,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
    });

    return { id: dataset.id };
  }

  // ── Auto-collect training examples from feedback ─────────
  async autoCollectExamples(datasetId: string): Promise<{
    collected: number;
    examples: { input: any; output: any; qualityScore: number }[];
  }> {
    const dataset = await this.datasets.findOne({ where: { id: datasetId } });
    if (!dataset) throw new NotFoundException('Dataset not found');

    // Build query from filters
    const qb = this.feedback.createQueryBuilder('f')
      .where('f.rating >= :minRating', { minRating: dataset.minRating ?? 3 })
      .andWhere('f.aiOutput IS NOT NULL');

    if (dataset.dateFrom) qb.andWhere('f.createdAt >= :from', { from: dataset.dateFrom });
    if (dataset.dateTo) qb.andWhere('f.createdAt <= :to', { to: dataset.dateTo });

    const feedbackRecords = await qb.orderBy('f.createdAt', 'DESC').limit(500).getMany();

    let collected = 0;
    const newExamples: TrainingExample[] = [];

    for (const fb of feedbackRecords) {
      // Check if already collected
      const exists = await this.examples.findOne({ where: { feedbackId: fb.id } });
      if (exists) continue;

      const example = this.examples.create({
        datasetId,
        exampleType: fb.rating >= 4 ? 'input_output_pair' : 'correction',
        input: fb.aiInput ?? {},
        output: fb.aiOutput ?? {},
        preferred: fb.rating >= 4 ? fb.aiOutput : undefined,  // high-rated = preferred
        qualityScore: fb.rating,
        status: 'curated',
        feedbackId: fb.id,
        predictionId: fb.predictionId,
        curatedBy: 'auto',
      });

      newExamples.push(example);
      collected++;
    }

    if (newExamples.length > 0) {
      await this.examples.save(newExamples);
    }

    // Update dataset stats
    const totalExamples = await this.examples.count({ where: { datasetId } });
    await this.datasets.update({ id: datasetId }, {
      exampleCount: totalExamples,
      status: totalExamples > 0 ? 'ready' : 'building',
    });

    return { collected, examples: newExamples.slice(0, 5) };
  }

  // ── Add correction examples (human curated) ──────────────
  async addCorrection(datasetId: string, params: {
    input: Record<string, any>;
    incorrectOutput: Record<string, any>;
    correctedOutput: Record<string, any>;
    curatedBy: string;
    qualityScore?: number;
  }): Promise<{ id: string }> {
    const example = await this.examples.save({
      datasetId,
      exampleType: 'correction',
      input: params.input,
      output: params.incorrectOutput,
      preferred: params.correctedOutput,
      qualityScore: params.qualityScore ?? 5,
      status: 'curated',
      curatedBy: params.curatedBy,
    });

    await this.datasets.increment({ id: datasetId }, 'exampleCount', 1);
    return { id: example.id };
  }

  // ── Add preference ranking ───────────────────────────────
  async addPreferenceRanking(datasetId: string, params: {
    input: Record<string, any>;
    outputs: { content: string; rank: number; reason?: string }[];
    curatedBy: string;
  }): Promise<{ id: string }> {
    // Store as a single example with preferred being the top-ranked
    const sorted = [...params.outputs].sort((a, b) => a.rank - b.rank);
    const example = await this.examples.save({
      datasetId,
      exampleType: 'preference_ranking',
      input: params.input,
      output: sorted.map(s => s.content),
      preferred: { chosen: sorted[0].content, rejected: sorted[1]?.content, rankings: sorted },
      qualityScore: 5,
      status: 'curated',
      curatedBy: params.curatedBy,
    });

    await this.datasets.increment({ id: datasetId }, 'exampleCount', 1);
    return { id: example.id };
  }

  // ── Export dataset for fine-tuning ────────────────────────
  async exportDataset(datasetId: string, format: 'jsonl' | 'csv'): Promise<{
    fileUrl: string;
    exampleCount: number;
    totalTokens: number;
    format: string;
  }> {
    const dataset = await this.datasets.findOne({ where: { id: datasetId } });
    if (!dataset) throw new NotFoundException('Dataset not found');

    const examples = await this.examples.find({
      where: { datasetId, status: 'approved' },
      order: { createdAt: 'ASC' },
    });

    if (examples.length === 0) {
      // Fall back to curated
      const curated = await this.examples.find({
        where: { datasetId, status: 'curated' },
        order: { createdAt: 'ASC' },
      });
      if (curated.length === 0) throw new BadRequestException('No approved or curated examples in dataset');
      return this.exportExamples(dataset, curated, format);
    }

    return this.exportExamples(dataset, examples, format);
  }

  private async exportExamples(
    dataset: TrainingDataset,
    examples: TrainingExample[],
    format: string,
  ): Promise<{ fileUrl: string; exampleCount: number; totalTokens: number; format: string }> {
    let content: string;
    let totalTokens = 0;

    if (format === 'jsonl') {
      const lines = examples.map(ex => {
        const entry = {
          messages: [
            { role: 'system', content: 'You are a property management AI assistant.' },
            { role: 'user', content: JSON.stringify(ex.input) },
            { role: 'assistant', content: JSON.stringify(ex.preferred || ex.output) },
          ],
        };
        totalTokens += JSON.stringify(entry).length / 4; // rough token estimate
        return JSON.stringify(entry);
      });
      content = lines.join('\n');
    } else {
      // CSV
      const headers = 'input,output,preferred,quality_score,example_type';
      const rows = examples.map(ex =>
        `"${JSON.stringify(ex.input).replace(/"/g, '""')}","${JSON.stringify(ex.output).replace(/"/g, '""')}","${JSON.stringify(ex.preferred || {}).replace(/"/g, '""')}",${ex.qualityScore ?? ''},${ex.exampleType}`
      );
      content = [headers, ...rows].join('\n');
      totalTokens = content.length / 4;
    }

    // Upload to Azure Blob
    const blobName = `datasets/${dataset.id}/${Date.now()}.${format}`;
    const buffer = Buffer.from(content, 'utf-8');
    const uploaded = await this.storage.upload('ai-training', blobName, buffer, {
      contentType: format === 'jsonl' ? 'application/jsonl' : 'text/csv',
    });
    const fileUrl = uploaded.url;

    await this.datasets.update({ id: dataset.id }, {
      status: 'ready',
      storageUrl: fileUrl,
      storageFormat: format,
      totalTokens: Math.round(totalTokens),
      lastUsedAt: new Date(),
    });

    return { fileUrl, exampleCount: examples.length, totalTokens: Math.round(totalTokens), format };
  }

  // ── Get dataset stats ────────────────────────────────────
  async getDatasetStats(datasetId: string): Promise<{
    dataset: TrainingDataset;
    examplesByType: Record<string, number>;
    examplesByStatus: Record<string, number>;
    avgQualityScore: number;
  }> {
    const dataset = await this.datasets.findOne({ where: { id: datasetId } });
    if (!dataset) throw new NotFoundException('Dataset not found');

    const examples = await this.examples.find({ where: { datasetId } });

    const examplesByType: Record<string, number> = {};
    const examplesByStatus: Record<string, number> = {};
    let totalQuality = 0;
    let qualityCount = 0;

    for (const ex of examples) {
      examplesByType[ex.exampleType] = (examplesByType[ex.exampleType] || 0) + 1;
      examplesByStatus[ex.status] = (examplesByStatus[ex.status] || 0) + 1;
      if (ex.qualityScore != null) {
        totalQuality += ex.qualityScore;
        qualityCount++;
      }
    }

    return {
      dataset,
      examplesByType,
      examplesByStatus,
      avgQualityScore: qualityCount > 0 ? Math.round((totalQuality / qualityCount) * 100) / 100 : 0,
    };
  }

  // ── Approve examples for training ────────────────────────
  async approveExamples(exampleIds: string[]): Promise<{ approved: number }> {
    let approved = 0;
    for (const id of exampleIds) {
      const result = await this.examples.update({ id, status: 'curated' }, { status: 'approved' });
      if (result.affected) approved++;
    }
    return { approved };
  }

  // ── Auto-collect from outcomes ───────────────────────────
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async autoCollectFromOutcomes(): Promise<void> {
    this.logger.log('Auto-collecting training data from resolved outcomes...');

    const resolved = await this.outcomes.find({
      where: { resolved: true },
      order: { resolvedAt: 'DESC' },
      take: 200,
    });

    // Find or create a "corrections" dataset
    let dataset = await this.datasets.findOne({ where: { name: 'auto-corrections', purpose: 'fine_tuning' } });
    if (!dataset) {
      dataset = await this.datasets.save({
        name: 'auto-corrections',
        description: 'Auto-collected correction examples from prediction outcomes',
        purpose: 'fine_tuning',
        status: 'building',
      });
    }

    let collected = 0;
    for (const outcome of resolved) {
      if (outcome.actualOutcome === 'correct') continue; // no correction needed

      // Check if already collected
      const exists = await this.examples.findOne({ where: { predictionId: outcome.predictionId } });
      if (exists) continue;

      await this.examples.save({
        datasetId: dataset.id,
        exampleType: 'correction',
        input: { predictionType: outcome.predictionType, predictedScore: outcome.predictedScore },
        output: { predicted: outcome.predictedScore },
        preferred: { actual: outcome.actualValue, correction: outcome.actualOutcome },
        qualityScore: outcome.errorRelative && outcome.errorRelative < 0.1 ? 4 : 3,
        status: 'curated',
        predictionId: outcome.predictionId,
        curatedBy: 'auto',
      });
      collected++;
    }

    if (collected > 0) {
      await this.datasets.increment({ id: dataset.id }, 'exampleCount', collected);
      this.logger.log(`Collected ${collected} correction examples from outcomes`);
    }
  }

  // ── List datasets ────────────────────────────────────────
  async listDatasets(purpose?: string): Promise<TrainingDataset[]> {
    const where = purpose ? { purpose } : {};
    return this.datasets.find({ where, order: { createdAt: 'DESC' } });
  }
}
