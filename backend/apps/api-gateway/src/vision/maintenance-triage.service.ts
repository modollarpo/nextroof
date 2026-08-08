// backend/src/vision/maintenance-triage.service.ts
// AI-powered maintenance photo analysis using Azure OpenAI GPT-4o Vision
import { Injectable, Logger } from '@nestjs/common';
import { AzureOpenAIClient, ChatMessage } from '../common/ai/azure-openai.client';

export type MaintenanceSeverity = 'cosmetic' | 'functional' | 'emergency';

export interface TriageResult {
  severity: MaintenanceSeverity;
  category: string;
  estimatedCost: { min: number; max: number };
  urgencyHours: number;
  description: string;
  suggestedTrades: string[];
  confidence: number;
}

const TRIAGE_SYSTEM_PROMPT = `You are a property maintenance expert for UK residential lettings.
Analyse the provided photos and the tenant description to triage the maintenance issue.

Return ONLY valid JSON with this exact structure:
{
  "severity": "cosmetic|functional|emergency",
  "category": "string (e.g. plumbing, electrical, structural, heating, general)",
  "estimatedCost": { "min": number, "max": number },
  "urgencyHours": number (4 for emergency, 24 for functional, 72 for cosmetic),
  "description": "string (plain English summary for landlord/agent)",
  "suggestedTrades": ["array", "of", "trade", "categories"],
  "confidence": number (0-100)
}

Severity definitions:
- emergency: risk to health/safety, habitability affected (e.g. boiler failure in winter, flooding, gas leak)
- functional: property partially usable but repair needed within 24h (e.g. broken lock, partial heating loss)
- cosmetic: no functional impact (e.g. scuffed paint, minor damp, small crack)

UK cost estimates in GBP. Be conservative.`;

@Injectable()
export class MaintenanceTriageService {
  private readonly logger = new Logger(MaintenanceTriageService.name);

  constructor(private readonly ai: AzureOpenAIClient) {}

  async triageFromPhotos(
    photoUrls: string[],
    tenantDescription: string,
  ): Promise<TriageResult> {
    try {
      const imageContent = photoUrls.slice(0, 4).map(url => ({
        type: 'image_url' as const,
        image_url: { url, detail: 'high' as const },
      }));

      const messages: ChatMessage[] = [
        { role: 'system', content: TRIAGE_SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: `Tenant description: "${tenantDescription}"\n\nAnalyse the following ${photoUrls.length} photo(s):` },
            ...imageContent,
          ],
        },
      ];

      const result = await this.ai.chatCompletion(messages, { maxTokens: 800, temperature: 0.2 });
      const raw = (result.content ?? '').replace(/```json\n?|\n?```/g, '').trim();

      if (!raw) return this.defaultTriage(tenantDescription);

      const parsed: TriageResult = JSON.parse(raw);
      this.logger.log(`Maintenance triage: ${parsed.severity} (${parsed.confidence}% confidence)`);
      return parsed;

    } catch (err) {
      this.logger.error(`Triage failed: ${err instanceof Error ? err.message : err}`);
      return this.defaultTriage(tenantDescription);
    }
  }

  private defaultTriage(description: string): TriageResult {
    const lower = description.toLowerCase();
    const isEmergency = /gas|flood|leak|fire|electric shock|no heat|boiler|burst|sewage/.test(lower);
    const isFunctional = /broken|not working|stuck|faulty|damp|mould/.test(lower);

    return {
      severity: isEmergency ? 'emergency' : isFunctional ? 'functional' : 'cosmetic',
      category: 'general',
      estimatedCost: { min: 50, max: 500 },
      urgencyHours: isEmergency ? 4 : isFunctional ? 24 : 72,
      description: 'Automatic triage (AI unavailable). Please review manually.',
      suggestedTrades: ['general_maintenance'],
      confidence: 40,
    };
  }
}
