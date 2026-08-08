import { Controller, Post, Body, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Property } from '../common/entities/entities';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';

@ApiTags('Property Comparison')
@Controller('properties/compare')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PropertyCompareController {
  constructor(
    @InjectRepository(Property) private propRepo: Repository<Property>,
    private ai: AzureOpenAIClient,
  ) {}

  @Post()
  @Public()
  async compareProperties(@Body() body: { propertyIds: string[] }) {
    const ids = body.propertyIds?.slice(0, 4); // max 4 properties
    if (!ids || ids.length < 2) {
      return { error: 'Provide at least 2 property IDs to compare' };
    }

    const properties = await this.propRepo.find({
      where: { id: In(ids) },
      relations: ['media', 'agent'],
    });

    if (properties.length < 2) {
      return { error: 'Could not find enough properties to compare' };
    }

    // Build comparison matrix
    const comparison = properties.map(p => ({
      id: p.id,
      title: `${p.bedrooms}bed ${p.propertyType} in ${p.city}`,
      price: Number(p.price),
      currency: p.currency,
      pricePerSqm: p.sqm ? Math.round(Number(p.price) / p.sqm) : null,
      bedrooms: p.bedrooms,
      bathrooms: p.bathrooms,
      sqm: p.sqm,
      propertyType: p.propertyType,
      listingType: p.listingType,
      city: p.city,
      postcode: p.postcode,
      epcRating: p.epcRating,
      features: p.features ?? [],
      thumbnailUrl: (p as any).thumbnailUrl ?? p.media?.[0]?.url ?? p.metadata?.thumbnailUrl,
      publishedAt: p.publishedAt,
    }));

    // Generate AI recommendation
    let aiRecommendation: string | null = null;
    try {
      const propertySummary = comparison.map((p, i) =>
        `Property ${i + 1}: ${p.title}, ${p.currency} ${p.price.toLocaleString()}, ${p.bedrooms}bed/${p.bathrooms}bath, ${p.sqm ?? 'unknown'}m², EPC ${p.epcRating ?? 'unknown'}, features: ${p.features.join(', ') || 'none'}`
      ).join('\n');

      const aiRes = await this.ai.chatCompletion([
        { role: 'system', content: 'You are a property expert. Compare the listed properties and give a brief, clear recommendation. Consider value for money, location, features, and energy efficiency. Be concise (3-4 sentences max).' },
        { role: 'user', content: `Compare these properties and recommend the best value:\n\n${propertySummary}` },
      ], { maxTokens: 300, temperature: 0.3, deployment: 'gpt-4o-mini' });

      if (aiRes.content) {
        aiRecommendation = aiRes.content;
      }
    } catch {
      // AI recommendation is optional
    }

    // Calculate value scores
    const avgPrice = comparison.reduce((s, p) => s + p.price, 0) / comparison.length;
    const scored = comparison.map(p => ({
      ...p,
      valueScore: Math.round(
        ((avgPrice / p.price) * 30) +
        ((p.sqm ?? 50) / 100 * 25) +
        (p.epcRating ? (['A','B','C'].includes(p.epcRating) ? 20 : 10) : 5) +
        (p.features.length * 5)
      ),
    }));

    return {
      properties: scored,
      aiRecommendation,
      summary: {
        priceRange: {
          min: Math.min(...scored.map(p => p.price)),
          max: Math.max(...scored.map(p => p.price)),
          currency: scored[0]?.currency ?? 'GBP',
        },
        avgBeds: Math.round(scored.reduce((s, p) => s + p.bedrooms, 0) / scored.length * 10) / 10,
        avgSqM: Math.round(scored.reduce((s, p) => s + (p.sqm ?? 0), 0) / scored.length),
      },
    };
  }
}
