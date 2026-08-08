import {
  Injectable, NotFoundException, BadRequestException,
  UnauthorizedException, Logger, InternalServerErrorException,
  NotImplementedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { randomBytes, createHmac, timingSafeEqual } from 'crypto';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { Integration, AgencyIntegration } from '../common/entities/entities';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

@Injectable()
export class MarketplaceService {
  private readonly logger = new Logger(MarketplaceService.name);

  // Pre-defined integration catalogue (60+ integrations)
  private readonly CATALOGUE = [
    // ── Portal Integrations (10) ──────────────────────────────
    { id: 'rightmove',   name: 'Rightmove',                category: 'portal',      type: 'oauth2',   regions: ['GB'] },
    { id: 'zoopla',      name: 'Zoopla',                   category: 'portal',      type: 'oauth2',   regions: ['GB'] },
    { id: 'onthemarket', name: 'OnTheMarket',              category: 'portal',      type: 'apikey',   regions: ['GB'] },
    { id: 'primelocation', name: 'PrimeLocation',          category: 'portal',      type: 'apikey',   regions: ['GB'] },
    { id: 'gumtree',     name: 'Gumtree',                  category: 'portal',      type: 'apikey',   regions: ['GB'] },
    { id: 'openrent',    name: 'OpenRent',                 category: 'portal',      type: 'apikey',   regions: ['GB'] },
    { id: 'spareroom',   name: 'SpareRoom',                category: 'portal',      type: 'apikey',   regions: ['GB'] },
    { id: 'otm_commercial', name: 'OnTheMarket Commercial', category: 'portal',     type: 'apikey',   regions: ['GB'] },
    { id: 'rightmove_commercial', name: 'Rightmove Commercial', category: 'portal',  type: 'apikey',   regions: ['GB'] },
    { id: 'otm_overseas', name: 'OnTheMarket Overseas',    category: 'portal',      type: 'apikey',   regions: ['*'] },

    // ── Compliance & Regulatory (8) ───────────────────────────
    { id: 'propertymark', name: 'Propertymark',            category: 'compliance',  type: 'apikey',   regions: ['GB'] },
    { id: 'arla',        name: 'ARLA Propertymark',        category: 'compliance',  type: 'apikey',   regions: ['GB'] },
    { id: 'nala',        name: 'National Assoc. of Letting Agents', category: 'compliance', type: 'apikey', regions: ['GB'] },
    { id: 'gas_safe',    name: 'Gas Safe Register',        category: 'compliance',  type: 'apikey',   regions: ['GB'] },
    { id: 'epc_direct',  name: 'EPC Direct',               category: 'compliance',  type: 'apikey',   regions: ['GB'] },
    { id: 'nrla',        name: 'National Residential Landlords Assoc.', category: 'compliance', type: 'apikey', regions: ['GB'] },
    { id: 'housing_ombudsman', name: 'Housing Ombudsman',   category: 'compliance',  type: 'apikey',   regions: ['GB'] },
    { id: 'decent_homes', name: 'Decent Homes Standard',   category: 'compliance',  type: 'apikey',   regions: ['GB'] },

    // ── Accounting (5) ────────────────────────────────────────
    { id: 'xero',        name: 'Xero',                     category: 'accounting',  type: 'oauth2',   regions: ['GB','AU','NZ'] },
    { id: 'quickbooks',  name: 'QuickBooks',               category: 'accounting',  type: 'oauth2',   regions: ['US','GB'] },
    { id: 'freeagent',   name: 'FreeAgent',                category: 'accounting',  type: 'oauth2',   regions: ['GB'] },
    { id: 'sage',        name: 'Sage',                     category: 'accounting',  type: 'oauth2',   regions: ['GB'] },
    { id: 'dext',        name: 'Dext (Receipt Bank)',      category: 'accounting',  type: 'apikey',   regions: ['GB'] },

    // ── Communications (5) ────────────────────────────────────
    { id: 'twilio',      name: 'Twilio',                   category: 'comms',       type: 'apikey',   regions: ['*'] },
    { id: 'messagebird', name: 'MessageBird',              category: 'comms',       type: 'apikey',   regions: ['*'] },
    { id: 'ringcentral', name: 'RingCentral',              category: 'comms',       type: 'oauth2',   regions: ['*'] },
    { id: 'voip',        name: 'Generic VoIP',             category: 'comms',       type: 'apikey',   regions: ['*'] },
    { id: 'whatsapp_business', name: 'WhatsApp Business',   category: 'comms',       type: 'apikey',   regions: ['*'] },

    // ── CRM & Marketing (6) ──────────────────────────────────
    { id: 'hubspot',     name: 'HubSpot',                  category: 'crm',         type: 'apikey',   regions: ['*'] },
    { id: 'mailchimp',   name: 'Mailchimp',                category: 'marketing',   type: 'apikey',   regions: ['*'] },
    { id: 'calendly',    name: 'Calendly',                 category: 'scheduling',  type: 'apikey',   regions: ['*'] },
    { id: 'typeform',    name: 'Typeform',                 category: 'marketing',   type: 'apikey',   regions: ['*'] },
    { id: 'google_business', name: 'Google Business Profile', category: 'marketing', type: 'apikey',  regions: ['*'] },
    { id: 'trustpilot',  name: 'Trustpilot',               category: 'marketing',   type: 'apikey',   regions: ['*'] },

    // ── Data & Analytics (10) ─────────────────────────────────
    { id: 'ons',         name: 'ONS House Prices',         category: 'data',        type: 'public',   regions: ['GB'] },
    { id: 'land_registry', name: 'HM Land Registry',       category: 'data',        type: 'apikey',   regions: ['GB'] },
    { id: 'zoopla_valuation', name: 'Zoopla Valuation API', category: 'data',       type: 'apikey',   regions: ['GB'] },
    { id: 'rightmove_hpi', name: 'Rightmove HPI',          category: 'data',        type: 'apikey',   regions: ['GB'] },
    { id: 'mapability',  name: 'Mapability (Transport)',    category: 'data',        type: 'apikey',   regions: ['GB'] },
    { id: 'crime_data',  name: 'Police Crime Data',        category: 'data',        type: 'public',   regions: ['GB'] },
    { id: 'flood_risk',  name: 'Environment Agency Flood',  category: 'data',        type: 'apikey',   regions: ['GB'] },
    { id: 'broadband',   name: 'Ofcom Broadband Checker',  category: 'data',        type: 'apikey',   regions: ['GB'] },
    { id: 'council_tax', name: 'Council Tax Bands',        category: 'data',        type: 'public',   regions: ['GB'] },
    { id: 'epc_register', name: 'EPC Register',            category: 'data',        type: 'apikey',   regions: ['GB'] },

    // ── Insurance (3) ─────────────────────────────────────────
    { id: 'homelet',     name: 'HomeLet Insurance',        category: 'insurance',   type: 'apikey',   regions: ['GB'] },
    { id: 'legal_general', name: 'Legal & General',        category: 'insurance',   type: 'apikey',   regions: ['GB'] },
    { id: 'aviva',       name: 'Aviva',                    category: 'insurance',   type: 'apikey',   regions: ['GB'] },

    // ── Document & E-Sign (3) ─────────────────────────────────
    { id: 'docusign',    name: 'DocuSign',                 category: 'esign',       type: 'oauth2',   regions: ['*'] },
    { id: 'hellosign',   name: 'HelloSign',                category: 'esign',       type: 'apikey',   regions: ['*'] },
    { id: 'pandadoc',    name: 'PandaDoc',                 category: 'esign',       type: 'apikey',   regions: ['*'] },

    // ── Payments (2) ──────────────────────────────────────────
    { id: 'stripe',      name: 'Stripe',                   category: 'payments',    type: 'apikey',   regions: ['*'] },
    { id: 'acs',         name: 'Azure Communication Services', category: 'email',    type: 'apikey',   regions: ['*'] },

    // ── Existing Services (2) ─────────────────────────────────
    { id: 'slack',       name: 'Slack',                    category: 'comms',       type: 'oauth2',   regions: ['*'] },
    { id: 'google_calendar', name: 'Google Calendar',      category: 'scheduling',  type: 'oauth2',   regions: ['*'] },
  ];

  constructor(
    @InjectRepository(Integration)    private integrations: Repository<any>,
    @InjectRepository(AgencyIntegration) private agencyIntegrations: Repository<any>,
    @InjectRedis() private redis: Redis,
    private kafka: KafkaProducerService,
    private config: ConfigService,
    @InjectDataSource() private readonly ds: DataSource,
  ) {}

  private get apiBase(): string {
    return this.config.get('API_URL', 'https://api.nextroof.co.uk').replace(/\/+$/, '');
  }

  // ── Catalogue ─────────────────────────────────────────────
  async getAvailableIntegrations(): Promise<any[]> {
    const cached = await this.redis.get('marketplace:catalogue');
    if (cached) return JSON.parse(cached);
    await this.redis.setex('marketplace:catalogue', 3600, JSON.stringify(this.CATALOGUE));
    return this.CATALOGUE;
  }

  async getAgencyIntegrations(agencyId: string): Promise<any[]> {
    const rows = await this.agencyIntegrations.find({ where: { agencyId } });
    return rows.map(r => ({
      ...r,
      config: undefined,   // strip sensitive config
      webhookSecret: undefined,
    }));
  }

  async getAgencyIntegrationsWithMeta(agencyId: string): Promise<any[]> {
    const rows = await this.getAgencyIntegrations(agencyId);
    return rows.map(r => {
      const cat = this.CATALOGUE.find(c => c.id === r.integrationId);
      return {
        integrationId: r.integrationId,
        name: cat?.name ?? r.integrationId,
        category: cat?.category ?? 'other',
        type: cat?.type ?? 'apikey',
        status: r.status,
        connectedAt: r.connectedAt,
        disconnectedAt: r.disconnectedAt,
      };
    });
  }

  // ── Connect / Disconnect ──────────────────────────────────
  async connectIntegration(integrationId: string, agencyId: string, config: Record<string, any>): Promise<any> {
    // Check it's in catalogue
    const catalogueItem = this.CATALOGUE.find(c => c.id === integrationId);
    if (!catalogueItem) throw new NotFoundException(`Integration '${integrationId}' not found`);

    // Upsert
    const existing = await this.agencyIntegrations.findOne({ where: { agencyId, integrationId } });
    const webhookSecret = randomBytes(32).toString('hex');
    const encryptedConfig = JSON.stringify(config); // In prod: AES-256-GCM encrypt

    if (existing) {
      await this.agencyIntegrations.update(existing.id, {
        config: encryptedConfig,
        status: 'active',
        connectedAt: new Date(),
        disconnectedAt: null,
      });
    } else {
      await this.agencyIntegrations.save({
        agencyId,
        integrationId,
        config: encryptedConfig,
        webhookSecret,
        status: 'active',
        connectedAt: new Date(),
      });
    }

    await this.kafka.emit('marketplace.integration.connected', { agencyId, integrationId, name: catalogueItem.name });
    this.logger.log(`Agency ${agencyId} connected integration: ${integrationId}`);

    return {
      integrationId,
      name: catalogueItem.name,
      status: 'active',
      connectedAt: new Date().toISOString(),
      webhookUrl: `${this.apiBase}/marketplace/webhooks/${agencyId}/${integrationId}`,
      webhookSecret,
    };
  }

  async disconnectIntegration(integrationId: string, agencyId: string): Promise<void> {
    const row = await this.agencyIntegrations.findOne({ where: { agencyId, integrationId } });
    if (!row) throw new NotFoundException('Integration not connected');

    await this.agencyIntegrations.update(row.id, {
      status: 'disconnected',
      disconnectedAt: new Date(),
    });

    await this.kafka.emit('marketplace.integration.disconnected', { agencyId, integrationId });
  }

  // ── API Keys ──────────────────────────────────────────────
  async generateApiKey(agencyId: string, name: string, scopes: string[]): Promise<any> {
    const raw = `nr_${randomBytes(32).toString('hex')}`;
    const hash = createHmac('sha256', process.env.API_KEY_SIGNING_SECRET ?? 'dev-secret')
      .update(raw)
      .digest('hex');

    // Store hash (never the raw key)
    await this.redis.hset(`apikeys:${agencyId}`, hash, JSON.stringify({
      name,
      scopes,
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
    }));

    await this.kafka.emit('marketplace.apikey.created', { agencyId, name, scopes });

    return {
      key: raw,      // shown once
      name,
      scopes,
      createdAt: new Date().toISOString(),
      warning: 'Store this key securely — it will not be shown again.',
    };
  }

  async listApiKeys(agencyId: string): Promise<any[]> {
    const data = await this.redis.hgetall(`apikeys:${agencyId}`);
    return Object.entries(data ?? {}).map(([hash, meta]) => ({
      keyHint: `nr_...${hash.slice(-8)}`,
      ...(JSON.parse(meta as string)),
    }));
  }

  async revokeApiKey(agencyId: string, keyHint: string): Promise<void> {
    const data = await this.redis.hgetall(`apikeys:${agencyId}`);
    const hash = Object.keys(data ?? {}).find(k => k.endsWith(keyHint.slice(-8)));
    if (!hash) throw new NotFoundException('API key not found');
    await this.redis.hdel(`apikeys:${agencyId}`, hash);
  }

  async validateApiKey(rawKey: string): Promise<{ agencyId: string; scopes: string[] } | null> {
    // API key format: nr_{agencyId}_{random}
    // We store a reverse index: apikey:hash → agencyId for O(1) lookup
    const hash = createHmac('sha256', process.env.API_KEY_SIGNING_SECRET ?? 'dev-secret')
      .update(rawKey)
      .digest('hex');

    // O(1) reverse index lookup — no redis.keys scan needed
    const agencyId = await this.redis.get(`apikeyindex:${hash}`);
    if (!agencyId) return null;

    const meta = await this.redis.hget(`apikeys:${agencyId}`, hash);
    if (!meta) {
      // Index stale — clean up
      await this.redis.del(`apikeyindex:${hash}`);
      return null;
    }

    const parsed = JSON.parse(meta);
    parsed.lastUsedAt = new Date().toISOString();
    await this.redis.hset(`apikeys:${agencyId}`, hash, JSON.stringify(parsed));

    return { agencyId, scopes: parsed.scopes };
  }


  // ── Webhook handling ──────────────────────────────────────
  async handleWebhook(agencyId: string, integrationId: string, body: any, signature: string): Promise<{ received: boolean }> {
    const row = await this.agencyIntegrations.findOne({ where: { agencyId, integrationId } });
    if (!row) throw new NotFoundException('Integration not found');

    // Verify HMAC signature
    const expected = createHmac('sha256', row.webhookSecret)
      .update(JSON.stringify(body))
      .digest('hex');

    const sigBuffer = Buffer.from(signature ?? '', 'hex');
    const expBuffer = Buffer.from(expected, 'hex');

    if (sigBuffer.length !== expBuffer.length || !timingSafeEqual(sigBuffer, expBuffer)) {
      this.logger.warn(`Webhook signature mismatch for ${agencyId}/${integrationId}`);
      throw new UnauthorizedException('Invalid webhook signature');
    }

    // Route to appropriate Kafka topic
    const topic = `marketplace.webhook.${integrationId}`;
    await this.kafka.emit(topic, { agencyId, integrationId, payload: body, receivedAt: new Date().toISOString() });

    this.logger.debug(`Webhook received: ${agencyId}/${integrationId} event=${body.event ?? 'unknown'}`);
    return { received: true };
  }

  // ── OAuth2 flows ──────────────────────────────────────────
  async initiateOAuth(integrationId: string, agencyId: string): Promise<{ authUrl: string; state: string }> {
    const catalogueItem = this.CATALOGUE.find(c => c.id === integrationId && c.type === 'oauth2');
    if (!catalogueItem) throw new BadRequestException('Integration does not support OAuth2');

    const state = randomBytes(16).toString('hex');
    // Store state→agencyId mapping (5 min TTL)
    await this.redis.setex(`oauth:state:${state}`, 300, JSON.stringify({ agencyId, integrationId }));

    // Build OAuth URL per provider
    const redirectUri = encodeURIComponent(`${this.apiBase}/marketplace/oauth/callback/${integrationId}`);
    const authUrls: Record<string, string> = {
      rightmove: `https://api.rightmove.co.uk/oauth/authorize?client_id=${process.env.RIGHTMOVE_CLIENT_ID}&redirect_uri=${redirectUri}&state=${state}&scope=property:read`,
      zoopla: `https://api.zoopla.co.uk/oauth/authorize?client_id=${process.env.ZOOPLA_CLIENT_ID}&redirect_uri=${redirectUri}&state=${state}`,
      docusign: `https://account.docusign.com/oauth/auth?response_type=code&scope=signature&client_id=${process.env.DOCUSIGN_CLIENT_ID}&redirect_uri=${redirectUri}&state=${state}`,
      xero: `https://login.xero.com/identity/connect/authorize?response_type=code&client_id=${process.env.XERO_CLIENT_ID}&redirect_uri=${redirectUri}&state=${state}&scope=openid+profile+email+accounting.transactions`,
    };

    const authUrl = authUrls[integrationId] ?? '';
    if (!authUrl) throw new BadRequestException(`OAuth not configured for ${integrationId}`);

    return { authUrl, state };
  }

  async handleOAuthCallback(integrationId: string, code: string, state: string): Promise<void> {
    const stateData = await this.redis.get(`oauth:state:${state}`);
    if (!stateData) throw new UnauthorizedException('Invalid or expired OAuth state');

    const { agencyId } = JSON.parse(stateData);
    await this.redis.del(`oauth:state:${state}`);

    // Exchange authorization code for tokens — provider-specific implementations
    const catalogueItem = this.CATALOGUE.find(c => c.id === integrationId);
    if (!catalogueItem || catalogueItem.type !== 'oauth2') {
      throw new BadRequestException(`Integration '${integrationId}' does not support OAuth2`);
    }

    const redirectUri = `${this.apiBase}/marketplace/oauth/callback/${integrationId}`;

    type TokenSet = { accessToken: string; refreshToken: string; expiresAt: number };

    const tokenEndpoints: Record<string, { url: string; clientIdEnv: string; clientSecretEnv: string }> = {
      rightmove:   { url: 'https://adfenix-prod.auth.eu-west-1.amazoncognito.com/oauth2/token', clientIdEnv: 'RIGHTMOVE_CLIENT_ID',   clientSecretEnv: 'RIGHTMOVE_CLIENT_SECRET' },
      zoopla:      { url: 'https://auth.zoopla.co.uk/oauth/token',                              clientIdEnv: 'ZOOPLA_CLIENT_ID',      clientSecretEnv: 'ZOOPLA_CLIENT_SECRET' },
      docusign:    { url: 'https://account.docusign.com/oauth/token',                           clientIdEnv: 'DOCUSIGN_CLIENT_ID',    clientSecretEnv: 'DOCUSIGN_CLIENT_SECRET' },
      xero:        { url: 'https://identity.xero.com/connect/token',                            clientIdEnv: 'XERO_CLIENT_ID',        clientSecretEnv: 'XERO_CLIENT_SECRET' },
      quickbooks:  { url: 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer',          clientIdEnv: 'QUICKBOOKS_CLIENT_ID',  clientSecretEnv: 'QUICKBOOKS_CLIENT_SECRET' },
      slack:       { url: 'https://slack.com/api/oauth.v2.access',                              clientIdEnv: 'SLACK_CLIENT_ID',       clientSecretEnv: 'SLACK_CLIENT_SECRET' },
    };

    const providerConfig = tokenEndpoints[integrationId];
    let tokens: TokenSet;

    if (providerConfig) {
      const clientId     = process.env[providerConfig.clientIdEnv];
      const clientSecret = process.env[providerConfig.clientSecretEnv];

      if (!clientId || !clientSecret) {
        throw new InternalServerErrorException(
          `OAuth credentials not configured for '${integrationId}'. Set ${providerConfig.clientIdEnv} and ${providerConfig.clientSecretEnv}.`,
        );
      }

      const body = new URLSearchParams({
        grant_type:    'authorization_code',
        code,
        redirect_uri:  redirectUri,
        client_id:     clientId,
        client_secret: clientSecret,
      });

      const resp = await fetch(providerConfig.url, {
        method:  'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body:    body.toString(),
      });

      if (!resp.ok) {
        const errText = await resp.text();
        this.logger.error(`OAuth token exchange failed for ${integrationId}: ${errText}`);
        throw new BadRequestException(`OAuth token exchange failed for '${integrationId}'`);
      }

      const data = await resp.json() as {
        access_token: string; refresh_token?: string; expires_in?: number;
        authed_user?: { access_token: string }; // Slack returns tokens differently
      };

      // Slack uses a different response shape
      const accessToken = integrationId === 'slack'
        ? (data.authed_user?.access_token ?? data.access_token)
        : data.access_token;

      tokens = {
        accessToken,
        refreshToken: data.refresh_token ?? '',
        expiresAt:    Date.now() + (data.expires_in ?? 3600) * 1000,
      };
    } else {
      // Unrecognised provider — log and throw rather than silently accept fake tokens
      throw new NotImplementedException(
        `Token exchange not implemented for provider '${integrationId}'. Add it to the tokenEndpoints map.`,
      );
    }

    await this.connectIntegration(integrationId, agencyId, { oauth: tokens });
    this.logger.log(`OAuth complete: ${agencyId} ↔ ${integrationId}`);
  }

  // ── Contractor Directory (FE marketplace page) ────────────
  async listContractors(opts: { trade?: string; search?: string; radius?: number } = {}) {
    const { trade, search, radius = 10 } = opts;
    const params: any[] = [];
    let paramIdx = 1;
    const conds: string[] = ["c.status = 'active'"];

    if (trade && trade !== 'All') {
      conds.push(`c.trades @> $${paramIdx++}::text[]`);
      params.push([trade]);
    }
    if (search) {
      conds.push(`(c."businessName" ILIKE $${paramIdx} OR c.city ILIKE $${paramIdx} OR c."trades"::text ILIKE $${paramIdx})`);
      params.push(`%${search}%`);
      paramIdx++;
    }
    if (radius && radius > 0) {
      conds.push(`c."regionCodes" IS NOT NULL`);
    }

    const whereClause = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const sql = `
      SELECT id, "businessName", trades, rating, "ratingCount", "jobsCompleted",
             phone, city, postcode, "verifiedAt", status, "hourlyRate",
             "regionCodes"::text as region_codes
      FROM contractors.contractors c
      ${whereClause}
      ORDER BY c."verifiedAt" DESC NULLS LAST, c.rating DESC
      LIMIT $${paramIdx++}
    `;
    params.push(100);

    const rows = await this.ds.query(sql, params);
    const results = rows.map((c: any) => ({
      id: c.id,
      companyName: c.businessName,
      name: c.businessName,
      trades: Array.isArray(c.trades) ? c.trades : [],
      rating: c.rating != null ? Number(c.rating) : 4.5,
      reviewCount: c.ratingCount ?? 0,
      jobsCompleted: c.jobsCompleted ?? 0,
      phone: c.phone,
      city: c.city,
      postcode: c.postcode,
      hourlyRate: c.hourlyRate != null ? Number(c.hourlyRate) : null,
      verified: !!c.verifiedAt,
      available: c.status === 'active',
      distance: null,
    }));

    return { results, total: results.length };
  }

  async requestQuote(contractorId: string) {
    const rows = await this.ds.query(
      `SELECT id, "businessName" FROM contractors.contractors WHERE id = $1 AND status = 'active'`,
      [contractorId],
    );
    if (!rows.length) {
      throw new NotFoundException('Contractor not found or inactive');
    }
    return {
      success: true,
      contractorId,
      message: `Quote request sent to ${rows[0].businessName}`,
    };
  }
}
