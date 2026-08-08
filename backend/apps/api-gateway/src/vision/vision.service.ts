// ============================================================
// NextRoof — AI Vision & Room Analysis Service
// Accepts property images → Claude Vision analyses each room:
// dimensions, condition, issues (damp, cracks, mould, etc.),
// refurbishment cost estimates, and virtual tour generation.
// ============================================================

import {
  Injectable, Logger, BadRequestException, NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import axios from 'axios';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { PropertyAnalysis, RoomAnalysis, Property } from '../common/entities/entities';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';

export interface ImageInput {
  url: string;
  label?: string;  // optional: 'living room', 'kitchen', etc.
}

export interface RoomAnalysisResult {
  roomType: string;
  roomIndex: number;
  dimensions?: { lengthM?: number; widthM?: number; heightM?: number; sqm?: number };
  condition: 'excellent' | 'good' | 'fair' | 'poor' | 'uninhabitable';
  issues: IssueDetection[];
  features: string[];
  confidence: number;
  [key: string]: any;
}

export interface IssueDetection {
  type: 'damp' | 'mould' | 'crack' | 'peeling_paint' | 'water_damage' | 'structural' |
        'electrical_concern' | 'plumbing_concern' | 'window_damage' | 'flooring_damage' | 'other';
  severity: 'minor' | 'moderate' | 'severe';
  location: string;
  description: string;
  estimatedRepairCost?: number;
  urgency: 'immediate' | 'within_3_months' | 'within_year' | 'cosmetic';
  [key: string]: any;
}

export interface PropertyAnalysisResult {
  analysisId: string;
  propertyId: string;
  status: 'completed' | 'partial' | 'failed';
  overallCondition: string;
  conditionScore: number;
  rooms: RoomAnalysisResult[];
  totalSqmMeasured?: number;
  issuesDetected: IssueDetection[];
  estimatedRefurbCost: number;
  estimatedRefurbLow: number;
  estimatedRefurbHigh: number;
  currency: string;
  refurbBreakdown: RefurbItem[];
  imagesAnalysed: number;
  processingMs: number;
  confidence: number;
}

export interface RefurbItem {
  category: string;
  description: string;
  costLow: number;
  costHigh: number;
  priority: 'must' | 'should' | 'nice';
  [key: string]: any;
}

const VISION_SYSTEM_PROMPT = `You are an expert UK property surveyor and renovation specialist with 20 years of experience. You are analysing property images for NextRoof, a property management platform.

For each image provided, analyse:
1. ROOM TYPE: Identify the room (bedroom, living room, kitchen, bathroom, hallway, garden, etc.)
2. DIMENSIONS: Estimate room dimensions in metres if visible (length × width × height). Be conservative — only estimate if you can see reference objects.
3. CONDITION: Rate as excellent/good/fair/poor/uninhabitable
4. ISSUES: Identify any visible problems with type, severity (minor/moderate/severe), location, description, and estimated repair cost in GBP
5. FEATURES: List positive features (en-suite, fitted wardrobes, double glazing, period features, etc.)

ISSUE TYPES to detect:
- damp, mould, crack, peeling_paint, water_damage, structural, electrical_concern, plumbing_concern, window_damage, flooring_damage, other

Always respond with valid JSON only. No preamble, no explanation outside the JSON.`;

@Injectable()
export class VisionService {
  private readonly logger = new Logger(VisionService.name);

  constructor(
    @InjectRepository(PropertyAnalysis) private analysisRepo: Repository<PropertyAnalysis>,
    @InjectRepository(RoomAnalysis)     private roomRepo: Repository<RoomAnalysis>,
    @InjectRepository(Property)         private propertyRepo: Repository<Property>,
    @InjectRedis() private redis: Redis,
    private kafka: KafkaProducerService,
    private readonly ai: AzureOpenAIClient,
  ) {}

  // ── Analyse a property's images ──────────────────────────────
  async analyseProperty(
    propertyId: string, images: ImageInput[], agencyId: string, triggeredBy?: string,
  ): Promise<PropertyAnalysisResult> {
    if (!images.length) throw new BadRequestException('At least one image required');
    if (images.length > 30) throw new BadRequestException('Maximum 30 images per analysis');

    const property = await this.propertyRepo.findOne({ where: { id: propertyId } });
    if (!property) throw new NotFoundException('Property not found');

    const currency = this.getCurrencyForRegion(property.regionCode);
    const start    = Date.now();

    // Create pending analysis record
    const analysis = await this.analysisRepo.save(
      this.analysisRepo.create({
        propertyId,
        agencyId,
        triggeredBy,
        status:         'processing',
        currency,
        imagesAnalysed: images.length,
      }),
    );

    this.logger.log(`Analysing ${images.length} images for property ${propertyId}`);

    try {
      // Process images in batches of 5 (API limit awareness)
      const batches = this.chunk(images, 5);
      const allRooms: RoomAnalysisResult[] = [];

      for (const batch of batches) {
        const batchResults = await this.analyseBatch(batch, currency);
        allRooms.push(...batchResults);
      }

      // Aggregate results
      const allIssues   = allRooms.flatMap(r => r.issues);
      const condScore   = this.computeConditionScore(allRooms, allIssues);
      const overallCond = this.scoreToCondition(condScore);
      const totalSqm    = allRooms.reduce((s, r) => s + (r.dimensions?.sqm ?? 0), 0) || undefined;
      const refurb      = this.computeRefurbCost(allIssues, currency);
      const avgConf     = allRooms.reduce((s, r) => s + r.confidence, 0) / (allRooms.length || 1);
      const processingMs = Date.now() - start;

      // Persist room analyses
      for (const room of allRooms) {
        await this.roomRepo.save(
          this.roomRepo.create({
            analysisId: analysis.id,
            roomType:   room.roomType,
            roomIndex:  room.roomIndex,
            lengthM:    room.dimensions?.lengthM,
            widthM:     room.dimensions?.widthM,
            heightM:    room.dimensions?.heightM,
            sqm:        room.dimensions?.sqm,
            condition:  room.condition,
            issues:     room.issues,
            features:   room.features,
            confidence: room.confidence,
          }),
        );
      }

      // Update analysis record
      await this.analysisRepo.update(analysis.id, {
        status:               'completed',
        totalSqmMeasured:     totalSqm,
        roomCount:            allRooms.length,
        rooms:                allRooms,
        overallCondition:     overallCond,
        conditionScore:       condScore,
        issuesDetected:       allIssues,
        estimatedRefurbCost:  refurb.mid,
        estimatedRefurbLow:   refurb.low,
        estimatedRefurbHigh:  refurb.high,
        refurbBreakdown:      refurb.breakdown,
        confidence:           avgConf,
        processingMs,
        completedAt:          new Date(),
      });

      // Update property compliance score
      await this.propertyRepo.update(propertyId, {
        complianceScore: Math.max(property.complianceScore, condScore),
      });

      await this.kafka.emit('vision.analysis.completed', {
        analysisId: analysis.id, propertyId, conditionScore: condScore,
        issueCount: allIssues.length, refurbCost: refurb.mid,
      });

      return {
        analysisId:           analysis.id,
        propertyId,
        status:               'completed',
        overallCondition:     overallCond,
        conditionScore:       condScore,
        rooms:                allRooms,
        totalSqmMeasured:     totalSqm,
        issuesDetected:       allIssues,
        estimatedRefurbCost:  refurb.mid,
        estimatedRefurbLow:   refurb.low,
        estimatedRefurbHigh:  refurb.high,
        currency,
        refurbBreakdown:      refurb.breakdown,
        imagesAnalysed:       images.length,
        processingMs,
        confidence:           avgConf,
      };
    } catch (err) {
      await this.analysisRepo.update(analysis.id, {
        status:       'failed',
        errorMessage: err.message,
        processingMs: Date.now() - start,
      });
      this.logger.error(`Analysis failed for property ${propertyId}`, err);
      throw err;
    }
  }

  // ── Analyse a batch of images via Claude Vision ──────────────
  private async analyseBatch(images: ImageInput[], currency: string): Promise<RoomAnalysisResult[]> {
    // Fetch images and convert to base64
    const imageContents = await Promise.all(
      images.map(async (img, idx) => {
        const { data, mediaType } = await this.fetchImageAsBase64(img.url);
        return { data, mediaType, label: img.label ?? `Image ${idx + 1}`, index: idx };
      }),
    );

    // Build OpenAI-compatible message content with images
    const messageContent: any[] = imageContents.flatMap(({ data, mediaType, label }) => [
      { type: 'text', text: `\n--- ${label} ---` },
      { type: 'image_url', image_url: { url: `data:${mediaType};base64,${data}` } },
    ]);

    messageContent.push({
      type: 'text',
      text: `Please analyse the above ${images.length} image(s). For each image return a JSON array item.

Required format:
[
  {
    "roomType": "kitchen",
    "roomIndex": 0,
    "dimensions": { "lengthM": 4.2, "widthM": 3.1, "heightM": 2.4, "sqm": 13.0 },
    "condition": "good",
    "issues": [
      {
        "type": "peeling_paint",
        "severity": "minor",
        "location": "ceiling corner",
        "description": "Minor peeling paint near extractor fan, likely moisture related",
        "estimatedRepairCost": 150,
        "urgency": "within_year"
      }
    ],
    "features": ["fitted units", "integrated appliances", "stone worktops"],
    "confidence": 0.87
  }
]

Return ONLY the JSON array. Currency: ${currency}.`,
    });

    const result = await this.ai.chatCompletion([
      { role: 'system', content: VISION_SYSTEM_PROMPT },
      { role: 'user', content: messageContent } as any,
    ], { maxTokens: 2000, temperature: 0.2 });

    const raw = (result.content ?? '').replace(/```json|```/g, '').trim();

    if (!raw) {
      this.logger.warn('Empty vision response, returning empty batch');
      return [];
    }

    try {
      return JSON.parse(raw);
    } catch {
      this.logger.warn('Failed to parse vision response, returning empty batch');
      return [];
    }
  }

  // ── Get analysis ─────────────────────────────────────────────
  async getAnalysis(analysisId: string): Promise<PropertyAnalysis | null> {
    return this.analysisRepo.findOne({ where: { id: analysisId } });
  }

  async getLatestAnalysis(propertyId: string): Promise<PropertyAnalysis | null> {
    return this.analysisRepo.findOne({
      where: { propertyId, status: 'completed' },
      order: { createdAt: 'DESC' },
    });
  }

  // ── Private helpers ──────────────────────────────────────────

  private async fetchImageAsBase64(url: string): Promise<{ data: string; mediaType: string }> {
    const response = await axios.get(url, { responseType: 'arraybuffer', timeout: 15_000 });
    const mediaType = (response.headers['content-type'] as string) ?? 'image/jpeg';
    const data = Buffer.from(response.data).toString('base64');
    return { data, mediaType };
  }

  private computeConditionScore(rooms: RoomAnalysisResult[], issues: IssueDetection[]): number {
    const condMap = { excellent: 95, good: 80, fair: 60, poor: 35, uninhabitable: 10 };
    const avgCond = rooms.reduce((s, r) => s + (condMap[r.condition] ?? 50), 0) / (rooms.length || 1);
    const severePenalty   = issues.filter(i => i.severity === 'severe').length * 8;
    const moderatePenalty = issues.filter(i => i.severity === 'moderate').length * 3;
    return Math.max(0, Math.min(100, Math.round(avgCond - severePenalty - moderatePenalty)));
  }

  private scoreToCondition(score: number): string {
    if (score >= 90) return 'excellent';
    if (score >= 75) return 'good';
    if (score >= 55) return 'fair';
    if (score >= 30) return 'poor';
    return 'uninhabitable';
  }

  private computeRefurbCost(issues: IssueDetection[], currency: string): {
    low: number; mid: number; high: number; breakdown: RefurbItem[];
  } {
    // Category cost ranges by region/currency (UK GBP baseline)
    const fx: Record<string, number> = { GBP: 1, NGN: 1500, GHS: 15, KES: 145, ZAR: 22, USD: 0.8 };
    const rate = fx[currency] ?? 1;

    const categoryMap: Record<string, { base: number; label: string; priority: 'must' | 'should' | 'nice' }> = {
      structural:          { base: 8000,  label: 'Structural repairs',          priority: 'must'   },
      damp:                { base: 2500,  label: 'Damp proofing treatment',     priority: 'must'   },
      mould:               { base: 800,   label: 'Mould remediation',           priority: 'must'   },
      water_damage:        { base: 3500,  label: 'Water damage restoration',    priority: 'must'   },
      electrical_concern:  { base: 1500,  label: 'Electrical inspection/repair',priority: 'must'   },
      plumbing_concern:    { base: 1200,  label: 'Plumbing repairs',            priority: 'must'   },
      crack:               { base: 600,   label: 'Crack filling & replastering',priority: 'should' },
      window_damage:       { base: 900,   label: 'Window repair/replacement',   priority: 'should' },
      flooring_damage:     { base: 2000,  label: 'Flooring repair/replacement', priority: 'should' },
      peeling_paint:       { base: 300,   label: 'Redecoration',                priority: 'nice'   },
    };

    const breakdown: RefurbItem[] = [];
    let totalLow = 0, totalHigh = 0;

    const grouped = new Map<string, { count: number; severity: number }>();
    for (const issue of issues) {
      const key = issue.type;
      const sv  = issue.severity === 'severe' ? 3 : issue.severity === 'moderate' ? 2 : 1;
      if (!grouped.has(key)) grouped.set(key, { count: 0, severity: 0 });
      const g = grouped.get(key)!;
      g.count++;
      g.severity = Math.max(g.severity, sv);
    }

    for (const [type, { count, severity }] of grouped.entries()) {
      const cfg = categoryMap[type];
      if (!cfg) continue;
      const mult = 1 + (severity - 1) * 0.5 + (count - 1) * 0.3;
      const baseCost = cfg.base * mult * rate;
      const low = Math.round(baseCost * 0.7);
      const high = Math.round(baseCost * 1.4);
      totalLow  += low;
      totalHigh += high;
      breakdown.push({ category: type, description: cfg.label, costLow: low, costHigh: high, priority: cfg.priority });
    }

    return { low: totalLow, mid: Math.round((totalLow + totalHigh) / 2), high: totalHigh, breakdown };
  }

  private getCurrencyForRegion(regionCode: string): string {
    const map: Record<string, string> = { GB: 'GBP', NG: 'NGN', GH: 'GHS', KE: 'KES', ZA: 'ZAR', US: 'USD' };
    return map[regionCode] ?? 'GBP';
  }

  private chunk<T>(arr: T[], size: number): T[][] {
    const result: T[][] = [];
    for (let i = 0; i < arr.length; i += size) result.push(arr.slice(i, i + size));
    return result;
  }
}
