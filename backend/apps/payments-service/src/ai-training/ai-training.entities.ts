// ============================================================
// NextRoof — AI Training & Feedback Entities
// Continuous learning, model registry, prompt optimization
// ============================================================
import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, Index,
} from 'typeorm';

// ── 1. User Feedback on AI Outputs ─────────────────────────
@Entity({ schema: 'ai_training', name: 'feedback' })
@Index(['predictionId'])
@Index(['contentType', 'rating'])
@Index(['createdAt'])
export class AiFeedback {
  @PrimaryGeneratedColumn('uuid') id: string;

  // Link to the AI output being rated
  @Column() predictionId: string;                // references kiki.predictions.id or kiki.content_generations.id
  @Column({ type: 'varchar', length: 50 }) source: string;  // 'prediction' | 'content_generation' | 'description' | 'valuation' | 'screening'
  @Column({ type: 'varchar', length: 50 }) contentType: string;  // 'property_valuation' | 'lead_score' | 'description' | 'email' | 'area_guide'

  // User feedback
  @Column({ type: 'smallint' }) rating: number;            // 1-5 stars
  @Column({ nullable: true, type: 'text' }) comment: string;
  @Column({ type: 'varchar', length: 20, default: 'useful' }) sentiment: string;  // 'useful' | 'not_useful' | 'incorrect' | 'harmful'

  // Context
  @Column({ nullable: true }) userId: string;
  @Column({ nullable: true }) agencyId: string;
  @Column({ nullable: true }) propertyId: string;

  // Outcome tracking
  @Column({ nullable: true, type: 'varchar', length: 30 }) outcome: string;  // 'accepted' | 'rejected' | 'modified' | 'used' | null
  @Column({ nullable: true, type: 'text' }) outcomeNotes: string;
  @Column({ nullable: true }) outcomeRecordedAt: Date;

  // What the AI produced (snapshot)
  @Column({ type: 'jsonb', nullable: true }) aiInput: Record<string, any>;   // original request/prompt
  @Column({ type: 'jsonb', nullable: true }) aiOutput: Record<string, any>;  // AI response

  // Prompt/model metadata (for training pipeline)
  @Column({ nullable: true }) promptId: string;
  @Column({ nullable: true }) promptVersion: number;
  @Column({ nullable: true, length: 100 }) modelName: string;
  @Column({ nullable: true }) modelVersion: string;
  @Column({ type: 'decimal', precision: 6, scale: 4, nullable: true }) confidence: number;

  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ── 2. Prediction Outcome Tracking ─────────────────────────
@Entity({ schema: 'ai_training', name: 'prediction_outcomes' })
@Index(['predictionType', 'createdAt'])
@Index(['modelName', 'modelVersion'])
export class PredictionOutcome {
  @PrimaryGeneratedColumn('uuid') id: string;

  // Link to prediction
  @Column() predictionId: string;
  @Column({ type: 'varchar', length: 50 }) predictionType: string;  // 'property_valuation' | 'lead_score' | 'arrears_risk' | 'fraud' | 'dynamic_price'

  // Model info at time of prediction
  @Column({ length: 100 }) modelName: string;
  @Column() modelVersion: string;
  @Column({ type: 'decimal', precision: 6, scale: 4, nullable: true }) predictedScore: number;
  @Column({ type: 'decimal', precision: 6, scale: 4, nullable: true }) predictedConfidence: number;

  // Actual outcome (to be filled later)
  @Column({ nullable: true, type: 'decimal', precision: 18, scale: 2 }) actualValue: number;
  @Column({ nullable: true, type: 'varchar', length: 30 }) actualOutcome: string;  // 'correct' | 'under_predicted' | 'over_predicted' | 'wrong_direction'
  @Column({ nullable: true, type: 'decimal', precision: 10, scale: 6 }) errorAbsolute: number;
  @Column({ nullable: true, type: 'decimal', precision: 8, scale: 4 }) errorRelative: number;  // percentage

  // Context
  @Column({ nullable: true }) entityType: string;
  @Column({ nullable: true }) entityId: string;
  @Column({ nullable: true }) agencyId: string;

  // Resolution
  @Column({ default: false }) resolved: boolean;
  @Column({ nullable: true }) resolvedAt: Date;
  @Column({ nullable: true, type: 'text' }) resolutionNotes: string;

  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ── 3. Model Registry ─────────────────────────────────────
@Entity({ schema: 'ai_training', name: 'model_registry' })
@Index(['modelName', 'version'], { unique: true })
@Index(['status'])
export class ModelRegistry {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column({ length: 100 }) modelName: string;
  @Column() version: string;
  @Column({ type: 'varchar', length: 20, default: 'draft' }) status: string;  // 'draft' | 'staging' | 'active' | 'deprecated' | 'archived'

  // Configuration
  @Column({ type: 'jsonb', default: '{}' }) config: Record<string, any>;  // temperature, maxTokens, system prompt, etc.
  @Column({ nullable: true, type: 'text' }) systemPrompt: string;
  @Column({ nullable: true }) deployment: string;  // Azure OpenAI deployment name

  // Performance metrics (updated via cron)
  @Column({ type: 'decimal', precision: 8, scale: 4, nullable: true }) avgRating: number;
  @Column({ type: 'int', default: 0 }) totalFeedbackCount: number;
  @Column({ type: 'int', default: 0 }) positiveFeedbackCount: number;
  @Column({ type: 'decimal', precision: 8, scale: 4, nullable: true }) accuracyRate: number;
  @Column({ type: 'decimal', precision: 8, scale: 4, nullable: true }) avgConfidence: number;
  @Column({ type: 'decimal', precision: 10, scale: 4, nullable: true }) avgAbsoluteError: number;

  // A/B testing
  @Column({ type: 'decimal', precision: 5, scale: 2, default: 100 }) trafficPercentage: number;  // % of traffic to this version
  @Column({ nullable: true }) abTestGroupId: string;  // groups variants together
  @Column({ type: 'boolean', default: false }) isControl: boolean;  // control group for A/B test

  // Cost tracking
  @Column({ type: 'decimal', precision: 10, scale: 4, nullable: true }) avgCostPerCall: number;
  @Column({ type: 'int', default: 0 }) totalCalls: number;
  @Column({ type: 'decimal', precision: 12, scale: 4, default: 0 }) totalCost: number;

  // Lifecycle
  @Column({ nullable: true }) createdBy: string;
  @Column({ nullable: true }) promotedAt: Date;
  @Column({ nullable: true }) deprecatedAt: Date;
  @Column({ nullable: true, type: 'text' }) deprecationReason: string;

  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ── 4. Prompt Variants ────────────────────────────────────
@Entity({ schema: 'ai_training', name: 'prompt_variants' })
@Index(['promptName', 'status'])
export class PromptVariant {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column({ length: 100 }) promptName: string;        // e.g. 'property_description', 'valuation_reasoning', 'screening_report'
  @Column({ length: 50 }) variantName: string;         // e.g. 'v1_formal', 'v2_concise', 'control'
  @Column({ type: 'varchar', length: 20, default: 'draft' }) status: string;  // 'draft' | 'active' | 'archived'

  // Prompt content
  @Column({ type: 'text' }) systemPrompt: string;
  @Column({ type: 'text' }) userPromptTemplate: string;
  @Column({ type: 'jsonb', nullable: true }) variables: Record<string, any>;  // expected template variables

  // Performance
  @Column({ type: 'decimal', precision: 5, scale: 2, default: 50 }) trafficPercentage: number;
  @Column({ type: 'decimal', precision: 8, scale: 4, nullable: true }) avgRating: number;
  @Column({ type: 'int', default: 0 }) sampleCount: number;
  @Column({ type: 'decimal', precision: 10, scale: 4, nullable: true }) avgTokensUsed: number;
  @Column({ type: 'decimal', precision: 10, scale: 4, nullable: true }) avgLatencyMs: number;

  // Statistical significance
  @Column({ type: 'decimal', precision: 6, scale: 4, nullable: true }) confidenceInterval: number;
  @Column({ type: 'decimal', precision: 6, scale: 4, nullable: true }) pValue: number;
  @Column({ type: 'boolean', default: false }) isStatisticallySignificant: boolean;

  // Control
  @Column({ type: 'boolean', default: false }) isControl: boolean;

  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ── 5. Training Datasets ──────────────────────────────────
@Entity({ schema: 'ai_training', name: 'training_datasets' })
@Index(['status'])
@Index(['purpose'])
export class TrainingDataset {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column({ length: 100 }) name: string;
  @Column({ nullable: true }) description: string;
  @Column({ type: 'varchar', length: 30 }) purpose: string;  // 'fine_tuning' | 'evaluation' | 'prompt_optimization' | 'rag'
  @Column({ type: 'varchar', length: 30 }) status: string;   // 'building' | 'ready' | 'used' | 'archived'

  // Dataset stats
  @Column({ type: 'int', default: 0 }) exampleCount: number;
  @Column({ type: 'int', default: 0 }) totalTokens: number;
  @Column({ nullable: true, type: 'decimal', precision: 8, scale: 4 }) avgQualityScore: number;

  // Content
  @Column({ type: 'jsonb', default: '[]' }) schema_: any[];  // field definitions
  @Column({ nullable: true }) storageUrl: string;             // Azure Blob URL for dataset file
  @Column({ nullable: true }) storageFormat: string;          // 'jsonl' | 'csv' | 'parquet'

  // Filters
  @Column({ type: 'jsonb', default: '{}' }) filters: Record<string, any>;  // auto-collection criteria
  @Column({ nullable: true, type: 'int' }) minRating: number;
  @Column({ nullable: true }) dateFrom: Date;
  @Column({ nullable: true }) dateTo: Date;

  // Usage
  @Column({ nullable: true }) lastUsedAt: Date;
  @Column({ nullable: true }) usedByModel: string;

  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ── 6. Training Examples (curated) ────────────────────────
@Entity({ schema: 'ai_training', name: 'training_examples' })
@Index(['datasetId'])
@Index(['exampleType'])
export class TrainingExample {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column() datasetId: string;
  @Column({ type: 'varchar', length: 50 }) exampleType: string;  // 'input_output_pair' | 'preference_ranking' | 'correction'

  // Content
  @Column({ type: 'jsonb' }) input: Record<string, any>;   // original prompt/request
  @Column({ type: 'jsonb' }) output: Record<string, any>;  // AI-generated output
  @Column({ type: 'jsonb', nullable: true }) preferred: Record<string, any>;  // human-preferred version (for preference learning)

  // Quality
  @Column({ type: 'decimal', precision: 4, scale: 2, nullable: true }) qualityScore: number;  // 0-5
  @Column({ type: 'varchar', length: 20, default: 'curated' }) status: string;  // 'curated' | 'reviewed' | 'approved' | 'rejected'

  // Source
  @Column({ nullable: true }) feedbackId: string;
  @Column({ nullable: true }) predictionId: string;
  @Column({ nullable: true }) curatedBy: string;  // 'human' | 'auto' | 'llm_judge'

  @CreateDateColumn() createdAt: Date;
}

// ── 7. Metacognition: Self-Evaluation Results ─────────────
@Entity({ schema: 'ai_training', name: 'metacognition_evaluations' })
@Index(['predictionId'])
@Index(['evaluationType'])
export class MetacognitionEvaluation {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column() predictionId: string;
  @Column({ type: 'varchar', length: 50 }) evaluationType: string;  // 'calibration' | 'uncertainty' | 'consistency' | 'refusal' | 'self_critique'

  // Self-evaluation
  @Column({ type: 'decimal', precision: 6, scale: 4 }) selfConfidence: number;
  @Column({ type: 'decimal', precision: 6, scale: 4, nullable: true }) calibratedConfidence: number;
  @Column({ type: 'decimal', precision: 6, scale: 4, nullable: true }) uncertaintyEstimate: number;
  @Column({ nullable: true, type: 'text' }) uncertaintyReason: string;

  // Consistency check (run same input with temperature=0 multiple times)
  @Column({ type: 'int', nullable: true }) consistencyRuns: number;
  @Column({ type: 'decimal', precision: 6, scale: 4, nullable: true }) consistencyScore: number;  // 1.0 = perfectly consistent

  // Self-critique
  @Column({ nullable: true, type: 'text' }) selfCritique: string;
  @Column({ nullable: true, type: 'text' }) knownLimitations: string;
  @Column({ type: 'boolean', default: false }) shouldRefuse: boolean;
  @Column({ nullable: true, type: 'text' }) refusalReason: string;

  // Calibration tracking
  @Column({ type: 'boolean', nullable: true }) wasCorrect: boolean;  // actual outcome vs prediction
  @Column({ nullable: true }) calibrationBucket: string;  // '0-20%', '20-40%', etc.

  @CreateDateColumn() createdAt: Date;
}

// ── 8. Model Performance Snapshots (daily cron) ───────────
@Entity({ schema: 'ai_training', name: 'model_performance_snapshots' })
@Index(['modelName', 'modelVersion', 'snapshotDate'])
export class ModelPerformanceSnapshot {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column({ length: 100 }) modelName: string;
  @Column() modelVersion: string;
  @Column({ type: 'date' }) snapshotDate: string;

  // Metrics
  @Column({ type: 'int' }) totalPredictions: number;
  @Column({ type: 'int' }) totalFeedback: number;
  @Column({ type: 'decimal', precision: 6, scale: 4, nullable: true }) avgRating: number;
  @Column({ type: 'decimal', precision: 6, scale: 4, nullable: true }) avgConfidence: number;
  @Column({ type: 'decimal', precision: 8, scale: 4, nullable: true }) accuracyRate: number;
  @Column({ type: 'decimal', precision: 10, scale: 4, nullable: true }) avgAbsoluteError: number;

  // Cost
  @Column({ type: 'decimal', precision: 12, scale: 4, nullable: true }) totalCost: number;
  @Column({ type: 'decimal', precision: 10, scale: 4, nullable: true }) avgCostPerCall: number;

  // Calibration
  @Column({ type: 'decimal', precision: 6, scale: 4, nullable: true }) calibrationError: number;  // Brier score

  // A/B test results (if applicable)
  @Column({ nullable: true }) abTestGroupId: string;
  @Column({ type: 'decimal', precision: 6, scale: 4, nullable: true }) liftVsControl: number;

  @CreateDateColumn() createdAt: Date;
}
