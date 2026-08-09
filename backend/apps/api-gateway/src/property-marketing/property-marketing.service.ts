import {
  Injectable, Logger, BadRequestException, NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import { Cron } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { SyncEngineService } from '../integrations/sync-engine.service';
import {
  MarketingCampaign,
  MarketingChannel,
  PropertyListing,
  SocialPost,
  EmailCampaign,
} from './property-marketing.entity';
import {
  CreateCampaignDto,
  UpdateCampaignDto,
  ScheduleSocialPostDto,
  CreateEmailCampaignDto,
  GetMarketingAnalyticsDto,
  SyncToPortalsDto,
  GenerateContentDto,
  BulkSyncDto,
} from './dto/property-marketing.dto';

@Injectable()
export class PropertyMarketingService {
  private readonly logger = new Logger(PropertyMarketingService.name);

  constructor(
    @InjectRepository(MarketingCampaign)
    private readonly campaignRepo: Repository<MarketingCampaign>,
    @InjectRepository(MarketingChannel)
    private readonly channelRepo: Repository<MarketingChannel>,
    @InjectRepository(PropertyListing)
    private readonly listingRepo: Repository<PropertyListing>,
    @InjectRepository(SocialPost)
    private readonly socialPostRepo: Repository<SocialPost>,
    @InjectRepository(EmailCampaign)
    private readonly emailCampaignRepo: Repository<EmailCampaign>,
    private readonly kafka: KafkaProducerService,
    private readonly ai: AzureOpenAIClient,
    private readonly syncEngine: SyncEngineService,
    private readonly config: ConfigService,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  // ── Campaign Management ────────────────────────────────────

  async createCampaign(dto: CreateCampaignDto, userId: string, agencyId: string): Promise<MarketingCampaign> {
    const campaign = this.campaignRepo.create({
      agencyId,
      propertyId: dto.propertyId,
      name: dto.name,
      campaignType: dto.campaignType,
      channels: dto.channels,
      budget: dto.budget,
      targetAudience: dto.targetAudience ?? {},
      startDate: dto.startDate ? new Date(dto.startDate) : null,
      endDate: dto.endDate ? new Date(dto.endDate) : null,
      createdBy: userId,
      status: 'draft',
    });

    const saved = await this.campaignRepo.save(campaign);

    await this.kafka.emit('marketing.campaign.created', {
      campaignId: saved.id,
      agencyId,
      propertyId: dto.propertyId,
      campaignType: dto.campaignType,
    });

    return saved;
  }

  async getCampaigns(
    agencyId: string,
    filters?: { status?: string; campaignType?: string; propertyId?: string; page?: number; limit?: number },
  ): Promise<{ campaigns: MarketingCampaign[]; total: number }> {
    const page = filters?.page ?? 1;
    const limit = filters?.limit ?? 20;

    const qb = this.campaignRepo.createQueryBuilder('c')
      .where('c.agencyId = :agencyId', { agencyId });

    if (filters?.status) qb.andWhere('c.status = :status', { status: filters.status });
    if (filters?.campaignType) qb.andWhere('c.campaignType = :campaignType', { campaignType: filters.campaignType });
    if (filters?.propertyId) qb.andWhere('c.propertyId = :propertyId', { propertyId: filters.propertyId });

    const [campaigns, total] = await qb
      .orderBy('c.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { campaigns, total };
  }

  async getCampaign(campaignId: string): Promise<MarketingCampaign> {
    const campaign = await this.campaignRepo.findOne({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException(`Campaign ${campaignId} not found`);
    return campaign;
  }

  async updateCampaign(
    campaignId: string,
    dto: UpdateCampaignDto,
    agencyId: string,
  ): Promise<MarketingCampaign> {
    const campaign = await this.campaignRepo.findOne({ where: { id: campaignId, agencyId } });
    if (!campaign) throw new NotFoundException(`Campaign ${campaignId} not found`);

    if (dto.name !== undefined) campaign.name = dto.name;
    if (dto.status !== undefined) campaign.status = dto.status;
    if (dto.budget !== undefined) campaign.budget = dto.budget;
    if (dto.startDate !== undefined) campaign.startDate = new Date(dto.startDate);
    if (dto.endDate !== undefined) campaign.endDate = new Date(dto.endDate);
    if (dto.metadata !== undefined) campaign.metadata = { ...campaign.metadata, ...dto.metadata };

    return this.campaignRepo.save(campaign);
  }

  async startCampaign(campaignId: string, agencyId: string): Promise<MarketingCampaign> {
    const campaign = await this.campaignRepo.findOne({ where: { id: campaignId, agencyId } });
    if (!campaign) throw new NotFoundException(`Campaign ${campaignId} not found`);

    if (campaign.status !== 'draft' && campaign.status !== 'scheduled') {
      throw new BadRequestException(`Cannot start campaign with status: ${campaign.status}`);
    }

    campaign.status = 'running';
    campaign.startDate = campaign.startDate ?? new Date();
    const saved = await this.campaignRepo.save(campaign);

    // Trigger portal sync if portal_syndication type
    if (campaign.campaignType === 'portal_syndication') {
      for (const channel of campaign.channels) {
        try {
          await this.syncToPortals(campaign.propertyId, { propertyId: campaign.propertyId, channels: [channel] }, agencyId);
        } catch (err) {
          this.logger.error(`Portal sync failed for ${channel}: ${err}`);
        }
      }
    }

    await this.kafka.emit('marketing.campaign.started', {
      campaignId: saved.id,
      agencyId,
      propertyId: campaign.propertyId,
      campaignType: campaign.campaignType,
      channels: campaign.channels,
    });

    return saved;
  }

  async pauseCampaign(campaignId: string, agencyId: string): Promise<MarketingCampaign> {
    const campaign = await this.campaignRepo.findOne({ where: { id: campaignId, agencyId } });
    if (!campaign) throw new NotFoundException(`Campaign ${campaignId} not found`);
    if (campaign.status !== 'running') {
      throw new BadRequestException(`Cannot pause campaign with status: ${campaign.status}`);
    }

    campaign.status = 'paused';
    return this.campaignRepo.save(campaign);
  }

  async resumeCampaign(campaignId: string, agencyId: string): Promise<MarketingCampaign> {
    const campaign = await this.campaignRepo.findOne({ where: { id: campaignId, agencyId } });
    if (!campaign) throw new NotFoundException(`Campaign ${campaignId} not found`);
    if (campaign.status !== 'paused') {
      throw new BadRequestException(`Cannot resume campaign with status: ${campaign.status}`);
    }

    campaign.status = 'running';
    return this.campaignRepo.save(campaign);
  }

  // ── Portal Syndication ─────────────────────────────────────

  // ── Portal Syndication ────────────────────────────────────
  async connectSyndication(
    portal: string,
    apiKey: string,
    agencyId: string,
  ): Promise<{ portal: string; connected: boolean; connectedAt: Date; status: string }> {
    if (!portal || !apiKey) {
      throw new BadRequestException('portal and apiKey are required');
    }

    const { encrypt } = await import('../common/utils/crypto.util');
    const encKey = this.config.getOrThrow('ENCRYPTION_KEY');
    const key = `marketing:portal:${agencyId}:${portal.toLowerCase().replace(/\s+/g, '_')}`;

    await this.redis.setex(key, 86400 * 30, encrypt(apiKey, encKey));

    await this.kafka.emit('marketing.portal.connected', { portal, agencyId });
    return { portal, connected: true, connectedAt: new Date(), status: 'connected' };
  }

  async syncToPortals(
    propertyId: string,
    dto: SyncToPortalsDto,
    agencyId: string,
  ): Promise<{ results: Array<{ channel: string; status: string; error?: string }> }> {
    const channels = dto.channels ?? ['rightmove', 'zoopla', 'onthemarket'];
    const results: Array<{ channel: string; status: string; error?: string }> = [];

    for (const channel of channels) {
      try {
        const integrationId = `portal_${channel}`;
        await this.syncEngine.syncProperty(integrationId, propertyId, 'outbound', agencyId);

        // Upsert PropertyListing
        let listing = await this.listingRepo.findOne({
          where: { propertyId, channelType: channel },
        });

        if (listing) {
          listing.status = 'active';
          listing.syncedAt = new Date();
        } else {
          listing = this.listingRepo.create({
            propertyId,
            channelType: channel,
            status: 'active',
            syncedAt: new Date(),
          });
        }

        await this.listingRepo.save(listing);
        results.push({ channel, status: 'synced' });
      } catch (err) {
        results.push({ channel, status: 'failed', error: (err as Error).message });
      }
    }

    await this.kafka.emit('marketing.portals.synced', {
      propertyId,
      agencyId,
      results,
    });

    return { results };
  }

  async getPropertyMarketingStatus(propertyId: string): Promise<{
    listings: PropertyListing[];
    activeChannels: string[];
    totalImpressions: number;
    totalClicks: number;
  }> {
    const listings = await this.listingRepo.find({ where: { propertyId } });
    const activeChannels = listings.filter(l => l.status === 'active').map(l => l.channelType);
    const totalImpressions = listings.reduce((sum, l) => sum + l.impressions, 0);
    const totalClicks = listings.reduce((sum, l) => sum + l.clicks, 0);

    return { listings, activeChannels, totalImpressions, totalClicks };
  }

  async bulkSyncToPortals(
    dto: BulkSyncDto,
    agencyId: string,
  ): Promise<{ results: Array<{ propertyId: string; status: string; channels: string[] }> }> {
    const results: Array<{ propertyId: string; status: string; channels: string[] }> = [];

    for (const propertyId of dto.propertyIds) {
      try {
        const syncResult = await this.syncToPortals(propertyId, {
          propertyId,
          channels: dto.channels,
          forceSync: true,
        }, agencyId);

        results.push({
          propertyId,
          status: 'synced',
          channels: syncResult.results.map(r => r.channel),
        });
      } catch (err) {
        results.push({
          propertyId,
          status: 'failed',
          channels: [],
        });
      }
    }

    return { results };
  }

  // ── AI Content Generation ──────────────────────────────────

  async generateMarketingContent(
    propertyId: string,
    channel: string,
    agencyId: string,
    additionalContext?: string,
  ): Promise<{ channel: string; content: string; title?: string; hashtags?: string[] }> {
    const systemPrompts: Record<string, string> = {
      portal: `You are a UK estate agent creating property listing descriptions for portals like Rightmove, Zoopla, and OnTheMarket. Write SEO-optimised descriptions highlighting key features. Be factual, compelling, and comply with UK property advertising standards (Consumer Protection from Unfair Trading Regulations 2008). Output JSON with { title, description, keyFeatures: string[], highlights: string[] }.`,
      social: `You are a social media marketing expert for UK property. Create engaging, punchy social media posts for property listings. Use relevant emojis and hashtags. Keep under 280 characters for Twitter, longer for Instagram/Facebook. Output JSON with { content, hashtags: string[], emojis: string[] }.`,
      email: `You are a property marketing email specialist. Create professional, brochure-style email content for property marketing campaigns. Include compelling subject lines and structured content. Output JSON with { subject, preheader, bodyHtml, callToAction }.`,
      brochure: `You are a property brochure designer (text). Create detailed, luxurious property brochure content. Include property highlights, area information, and lifestyle appeal. Output JSON with { headline, subheadline, description, areaHighlight, lifestyleAppeal, keyFeatures: string[] }.`,
    };

    let propertyContext = `Property ID: ${propertyId}`;
    if (additionalContext) propertyContext += `\nAdditional context: ${additionalContext}`;

    const result = await this.ai.chatCompletion(
      [
        { role: 'system', content: systemPrompts[channel] ?? systemPrompts.portal },
        { role: 'user', content: `Generate ${channel} marketing content for:\n${propertyContext}` },
      ],
      { temperature: 0.7, responseFormat: { type: 'json_object' } },
    );

    let content: any;
    try {
      content = JSON.parse(result.content);
    } catch {
      content = { content: result.content || 'Marketing content generated', title: 'Property Listing' };
    }

    await this.kafka.emit('marketing.content.generated', {
      propertyId,
      agencyId,
      channel,
      tokensUsed: result.tokensUsed,
    });

    return {
      channel,
      content: content.content ?? content.description ?? content.bodyHtml ?? '',
      title: content.title ?? content.subject ?? content.headline,
      hashtags: content.hashtags,
    };
  }

  // ── Social Media Posts ─────────────────────────────────────

  async scheduleSocialPost(dto: ScheduleSocialPostDto, agencyId: string): Promise<SocialPost> {
    const post = this.socialPostRepo.create({
      agencyId,
      propertyId: dto.propertyId,
      channelType: dto.channelType,
      content: dto.content,
      mediaUrls: dto.mediaUrls ?? [],
      scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : null,
      status: dto.scheduledAt ? 'scheduled' : 'draft',
    });

    return this.socialPostRepo.save(post);
  }

  async postNow(postId: string, agencyId: string): Promise<SocialPost> {
    const post = await this.socialPostRepo.findOne({ where: { id: postId, agencyId } });
    if (!post) throw new NotFoundException(`Social post ${postId} not found`);

    // In production, this would call the social media API via integration adapters
    post.status = 'posted';
    post.postedAt = new Date();
    post.externalPostId = `ext_${Date.now()}`;

    const saved = await this.socialPostRepo.save(post);

    // Update channel stats
    await this.channelRepo
      .createQueryBuilder()
      .update(MarketingChannel)
      .set({ lastPostedAt: new Date() })
      .where('agencyId = :agencyId AND channelType = :channelType', {
        agencyId,
        channelType: post.channelType,
      })
      .execute();

    await this.kafka.emit('marketing.social.posted', {
      postId: saved.id,
      agencyId,
      propertyId: post.propertyId,
      channelType: post.channelType,
    });

    return saved;
  }

  // ── Email Campaigns ────────────────────────────────────────

  async createEmailCampaign(dto: CreateEmailCampaignDto, agencyId: string): Promise<EmailCampaign> {
    const campaign = this.emailCampaignRepo.create({
      agencyId,
      propertyId: dto.propertyId,
      name: dto.name,
      subject: dto.subject,
      bodyHtml: dto.bodyHtml,
      status: 'draft',
    });

    return this.emailCampaignRepo.save(campaign);
  }

  async sendEmailCampaign(campaignId: string, agencyId: string): Promise<EmailCampaign> {
    const campaign = await this.emailCampaignRepo.findOne({
      where: { id: campaignId, agencyId },
    });
    if (!campaign) throw new NotFoundException(`Email campaign ${campaignId} not found`);
    if (campaign.status !== 'draft' && campaign.status !== 'scheduled') {
      throw new BadRequestException(`Cannot send email campaign with status: ${campaign.status}`);
    }

    // In production, this would send via Azure Communication Services
    campaign.status = 'sending';
    campaign.sentAt = new Date();
    const saved = await this.emailCampaignRepo.save(campaign);

    // Simulate async send completion
    saved.status = 'sent';
    saved.sentCount = saved.recipientCount;
    await this.emailCampaignRepo.save(saved);

    await this.kafka.emit('marketing.email.sent', {
      campaignId: saved.id,
      agencyId,
      sentCount: saved.sentCount,
      recipientCount: saved.recipientCount,
    });

    return saved;
  }

  // ── Analytics ──────────────────────────────────────────────

  async getChannelAnalytics(
    agencyId: string,
    dateRange?: { from?: string; to?: string },
  ): Promise<{
    channels: Array<{ channelType: string; totalPosts: number; totalImpressions: number; campaigns: number }>;
    period: { from: Date; to: Date };
  }> {
    const from = dateRange?.from ? new Date(dateRange.from) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const to = dateRange?.to ? new Date(dateRange.to) : new Date();

    const channels = await this.channelRepo.find({ where: { agencyId } });

    const channelStats = await Promise.all(
      channels.map(async (ch) => {
        const campaigns = await this.campaignRepo.count({
          where: {
            agencyId,
            channels: [ch.channelType] as any,
            createdAt: Between(from, to),
          },
        });

        return {
          channelType: ch.channelType,
          totalPosts: ch.totalPosts,
          totalImpressions: ch.totalImpressions,
          campaigns,
        };
      }),
    );

    return { channels: channelStats, period: { from, to } };
  }

  async getCampaignROI(campaignId: string): Promise<{
    campaignId: string;
    budget: number;
    budgetSpent: number;
    impressions: number;
    clicks: number;
    enquiries: number;
    conversions: number;
    costPerImpression: number;
    costPerClick: number;
    costPerEnquiry: number;
    roi: number;
  }> {
    const campaign = await this.campaignRepo.findOne({ where: { id: campaignId } });
    if (!campaign) throw new NotFoundException(`Campaign ${campaignId} not found`);

    const budget = Number(campaign.budget) || 0;
    const spent = Number(campaign.budgetSpent) || 0;

    return {
      campaignId,
      budget,
      budgetSpent: spent,
      impressions: campaign.impressions,
      clicks: campaign.clicks,
      enquiries: campaign.enquiries,
      conversions: campaign.conversionCount,
      costPerImpression: campaign.impressions > 0 ? spent / campaign.impressions : 0,
      costPerClick: campaign.clicks > 0 ? spent / campaign.clicks : 0,
      costPerEnquiry: campaign.enquiries > 0 ? spent / campaign.enquiries : 0,
      roi: spent > 0 ? (campaign.conversionCount / spent) * 100 : 0,
    };
  }

  // ── Cron Jobs ──────────────────────────────────────────────

  @Cron('0 8 * * *')
  async handleScheduledSocialPosts() {
    this.logger.log('Processing scheduled social posts');

    const scheduledPosts = await this.socialPostRepo.find({
      where: {
        status: 'scheduled',
        scheduledAt: LessThanOrEqual(new Date()),
      },
    });

    for (const post of scheduledPosts) {
      try {
        await this.postNow(post.id, post.agencyId);
      } catch (err) {
        this.logger.error(`Failed to post ${post.id}: ${err}`);
        post.status = 'failed';
        await this.socialPostRepo.save(post);
      }
    }

    this.logger.log(`Processed ${scheduledPosts.length} scheduled social posts`);
  }

  @Cron('0 */4 * * *')
  async handlePortalSync() {
    this.logger.log('Syncing portal listing statuses');

    const activeListings = await this.listingRepo.find({
      where: { status: 'active' },
    });

    for (const listing of activeListings) {
      try {
        if (listing.expiresAt && listing.expiresAt < new Date()) {
          listing.status = 'expired';
          await this.listingRepo.save(listing);
        }
      } catch (err) {
        this.logger.error(`Failed to sync listing ${listing.id}: ${err}`);
      }
    }

    this.logger.log(`Checked ${activeListings.length} portal listings`);
  }
}
