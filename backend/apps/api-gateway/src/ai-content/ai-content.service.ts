import { Injectable, Logger } from '@nestjs/common';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';

export interface DescriptionRequest {
  propertyType: string;
  bedrooms: number;
  bathrooms: number;
  receptions?: number;
  squareFootage?: number;
  features: string[];
  price: number;
  currency?: string;
  country: string;
  listingType: string;
  availableFrom?: string;
  postcode?: string;
  areaInfo?: AreaInfo;
  comparables?: ComparableSale[];
  style?: DescriptionStyle;
  maxLength?: number;
}

export interface AreaInfo {
  name: string;
  transport: string[];
  schools: { name: string; rating: string }[];
  amenities: string[];
  averagePrice?: number;
  crimeRate?: string;
}

export interface ComparableSale {
  address: string;
  price: number;
  bedrooms: number;
  propertyType: string;
  date: string;
  sqft?: number;
}

export type DescriptionStyle = 'professional' | 'casual' | 'luxury' | 'family' | 'investor';

export interface PropertyDescription {
  description: string;
  headline: string;
  style: DescriptionStyle;
  wordCount: number;
  complianceFlags: ComplianceFlag[];
}

export interface ComplianceFlag {
  type: 'warning' | 'info' | 'error';
  message: string;
}

export interface SocialPosts {
  twitter: string;
  instagram: string;
  facebook: string;
  linkedin: string;
}

export interface EmailCampaign {
  subject: string;
  preheader: string;
  body: string;
  cta: string;
}

@Injectable()
export class AIContentService {
  private readonly logger = new Logger(AIContentService.name);

  constructor(private readonly azureOpenAI: AzureOpenAIClient) {}

  // ── Property Description Generator ─────────────────────────
  async generatePropertyDescription(data: DescriptionRequest): Promise<PropertyDescription> {
    const style = data.style || 'professional';
    const maxLength = data.maxLength || 300;

    const currencySymbol = this.getCurrencySymbol(data.country, data.currency);

    const prompt = `You are an expert UK property listing copywriter. Generate a compelling, accurate property listing description.

Property Details:
- Type: ${data.propertyType}
- Bedrooms: ${data.bedrooms}
- Bathrooms: ${data.bathrooms}
${data.receptions ? `- Receptions: ${data.receptions}` : ''}
${data.squareFootage ? `- Square footage: ${data.squareFootage} sq ft` : ''}
- Features: ${data.features.join(', ')}
- Price: ${currencySymbol}${data.price.toLocaleString()} ${data.listingType === 'rent' ? 'per month' : ''}
- Available: ${data.availableFrom || 'Now'}
${data.country === 'GB' ? `- EPC rating: Not specified (add if known)` : ''}

${data.areaInfo ? `
Local Area (${data.areaInfo.name}):
- Transport: ${data.areaInfo.transport.join(', ')}
- Schools: ${data.areaInfo.schools.map(s => `${s.name} (${s.rating})`).join(', ')}
- Amenities: ${data.areaInfo.amenities.join(', ')}
${data.areaInfo.averagePrice ? `- Average property price: ${currencySymbol}${data.areaInfo.averagePrice.toLocaleString()}` : ''}
` : ''}

${data.comparables?.length ? `
Recent sales in the area:
${data.comparables.map(c => `- ${c.address}: ${currencySymbol}${c.price.toLocaleString()} (${c.bedrooms} bed, ${c.propertyType})`).join('\n')}
` : ''}

Writing Style: ${style}
${style === 'professional' ? 'Clear, informative, professional tone. Focus on facts and key selling points.' : ''}
${style === 'luxury' ? 'Elegant, aspirational language. Emphasise premium features and lifestyle.' : ''}
${style === 'family' ? 'Warm, welcoming tone. Highlight family-friendly features, schools, garden space.' : ''}
${style === 'investor' ? 'Data-driven, ROI-focused. Highlight rental yield, capital growth, demand.' : ''}
${style === 'casual' ? 'Friendly, approachable tone. Conversational language.' : ''}

Requirements:
- Generate a compelling, accurate description
- Include key features naturally in the text
${data.country === 'GB' ? '- Mention transport links and local amenities' : ''}
${data.country === 'GB' ? '- Include EPC rating mention and tenure type' : ''}
${data.country === 'NG' ? '- Include service charge and land use type' : ''}
${data.country === 'ZA' ? '- Include transfer duty and sectional title info' : ''}
${data.country === 'AE' ? '- Include service charge and freehold/leasehold status' : ''}
- End with a call to action
- Maximum ${maxLength} words
- Do NOT make up information not provided
- Comply with UK Consumer Protection from Unfair Trading Regulations 2008
- Do NOT use phrases like "investment opportunity", "guaranteed returns", or "no risk"

Generate the description with a short headline (max 10 words) and full description.`;

    const result = await this.azureOpenAI.chatCompletion(
      [{ role: 'user', content: prompt }],
      { temperature: 0.7, maxTokens: 800 },
    );

    const content = result.content;
    const lines = content.split('\n').filter(l => l.trim());
    const headline = lines[0]?.replace(/^#+\s*/, '').replace(/^headline:\s*/i, '') || '';
    const description = lines.slice(1).join('\n').replace(/^description:\s*/i, '');

    return {
      description: description || content,
      headline,
      style,
      wordCount: (description || content).split(/\s+/).length,
      complianceFlags: await this.checkComplianceFlags(description || content),
    };
  }

  // ── Generate Multiple Styles ───────────────────────────────
  async generateMultipleStyles(data: DescriptionRequest): Promise<PropertyDescription[]> {
    const styles: DescriptionStyle[] = ['professional', 'luxury', 'family', 'investor'];
    return Promise.all(
      styles.map(style => this.generatePropertyDescription({ ...data, style })),
    );
  }

  // ── Social Media Posts ─────────────────────────────────────
  async generateSocialPosts(data: DescriptionRequest): Promise<SocialPosts> {
    const desc = await this.generatePropertyDescription({ ...data, maxLength: 100 });

    const prompt = `Based on this property listing: "${desc.description}"
    
Generate social media posts for:
1. Twitter (max 280 chars, punchy, include 2-3 hashtags)
2. Instagram (engaging caption, 150-200 chars, include emojis and hashtags)
3. Facebook (conversational, 100-150 chars, encourage engagement)
4. LinkedIn (professional, 150-200 chars, agent-focused)

Property: ${data.bedrooms} bed ${data.propertyType} at ${data.listingType === 'rent' ? `${this.getCurrencySymbol(data.country)}${data.price}/month` : `${this.getCurrencySymbol(data.country)}${data.price.toLocaleString()}`}`;

    const result = await this.azureOpenAI.chatCompletion(
      [{ role: 'user', content: prompt }],
      { temperature: 0.8, maxTokens: 500 },
    );

    const content = result.content;
    const sections = content.split(/\n\n+/);

    return {
      twitter: sections[0]?.replace(/^Twitter:?\s*/i, '').trim() || '',
      instagram: sections[1]?.replace(/^Instagram:?\s*/i, '').trim() || '',
      facebook: sections[2]?.replace(/^Facebook:?\s*/i, '').trim() || '',
      linkedin: sections[3]?.replace(/^LinkedIn:?\s*/i, '').trim() || '',
    };
  }

  // ── Email Campaign ─────────────────────────────────────────
  async generateEmailCampaign(data: DescriptionRequest): Promise<EmailCampaign> {
    const desc = await this.generatePropertyDescription({ ...data, maxLength: 200 });

    const prompt = `Create an email marketing campaign for a property listing:

Property: ${data.bedrooms} bed ${data.propertyType}
Price: ${this.getCurrencySymbol(data.country)}${data.price.toLocaleString()}
Description: ${desc.description}

Generate:
1. Subject line (max 60 chars, compelling)
2. Preheader text (max 90 chars)
3. Email body (150-200 words, engaging)
4. Call-to-action text`;

    const result = await this.azureOpenAI.chatCompletion(
      [{ role: 'user', content: prompt }],
      { temperature: 0.7, maxTokens: 600 },
    );

    const content = result.content;
    const sections = content.split(/\n\n+/);

    return {
      subject: sections[0]?.replace(/^Subject:?\s*/i, '').trim() || '',
      preheader: sections[1]?.replace(/^Preheader:?\s*/i, '').trim() || '',
      body: sections.slice(2).join('\n\n').trim(),
      cta: 'View Property',
    };
  }

  // ── Compliance Check ───────────────────────────────────────
  private async checkComplianceFlags(content: string): Promise<ComplianceFlag[]> {
    const flags: ComplianceFlag[] = [];

    const bannedPhrases = [
      'investment opportunity', 'guaranteed returns', 'no risk',
      'once in a lifetime', 'never to be repeated', 'act now',
    ];
    for (const phrase of bannedPhrases) {
      if (content.toLowerCase().includes(phrase)) {
        flags.push({ type: 'warning', message: `Potentially misleading: "${phrase}"` });
      }
    }

    if (!content.toLowerCase().includes('epc') && !content.toLowerCase().includes('energy')) {
      flags.push({ type: 'info', message: 'Consider including EPC rating' });
    }

    if (content.length > 1500) {
      flags.push({ type: 'info', message: 'Description may be too long for some portals' });
    }

    return flags;
  }

  private getCurrencySymbol(country: string, currency?: string): string {
    const symbols: Record<string, string> = {
      GB: '£', NG: '₦', GH: 'GH₵', KE: 'KES ', ZA: 'R', AE: 'AED ',
    };
    return symbols[country] || '£';
  }
}
