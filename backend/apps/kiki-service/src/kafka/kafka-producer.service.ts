// ============================================================
// NextRoof — Redis Streams Event Bus (replaces KafkaJS)
// Uses XADD for producers, XREADGROUP for consumers.
// Dead letter queue, consumer groups, metrics — all via Redis.
// ============================================================
import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { randomUUID } from 'crypto';

export const EVENT_TOPICS = {
  // Auth
  AUTH_USER_REGISTERED:    'auth.user.registered',
  AUTH_USER_LOGGED_IN:     'auth.user.logged_in',
  AUTH_KYC_UPDATED:        'auth.kyc.updated',
  // Properties
  PROPERTY_CREATED:        'property.created',
  PROPERTY_PUBLISHED:      'property.published',
  PROPERTY_UPDATED:        'property.updated',
  PROPERTY_STATUS_CHANGED: 'property.status.changed',
  // Portal
  PORTAL_LEAD_CREATED:     'portal.lead.created',
  PORTAL_SEARCH_SAVED:     'portal.search.saved',
  PORTAL_ALERT_TRIGGERED:  'portal.alert.triggered',
  // CRM
  CRM_LEAD_SCORED:         'crm.lead.scored',
  CRM_VIEWING_SCHEDULED:   'crm.viewing.scheduled',
  CRM_OFFER_SUBMITTED:     'crm.offer.submitted',
  CRM_OFFER_ACCEPTED:      'crm.offer.accepted',
  CRM_MILESTONE_UPDATED:   'crm.milestone.updated',
  // Payments
  PAYMENTS_TOPUP_INITIATED:  'payments.topup.initiated',
  PAYMENTS_TOPUP_SETTLED:    'payments.topup.settled',
  PAYMENTS_TRANSFER_DONE:    'payments.transfer.completed',
  PAYMENTS_ESCROW_CREATED:   'payments.escrow.created',
  PAYMENTS_ESCROW_RELEASED:  'payments.escrow.released',
  PAYMENTS_CARD_ISSUED:      'payments.virtual_card.issued',
  PAYMENTS_CARD_FROZEN:      'payments.card.frozen',
  PAYMENTS_CARD_TX:          'payments.card.transaction',
  PAYMENTS_WALLET_FROZEN:    'payments.wallet.frozen',
  PAYMENTS_RENT_PROCESSED:   'payments.rent.processed',
  // Contracts
  CONTRACT_CREATED:        'contracts.contract.created',
  CONTRACT_SIGNED:         'contracts.signature.added',
  CONTRACT_EXECUTED:       'contracts.contract.executed',
  // Tenancies
  TENANCY_CREATED:         'tenancy.created',
  TENANCY_ACTIVATED:       'tenancy.activated',
  TENANCY_ENDED:           'tenancy.ended',
  MAINTENANCE_RAISED:      'tenancy.maintenance.raised',
  // Kiki
  KIKI_VALUATION_DONE:     'kiki.valuation.completed',
  KIKI_LEAD_SCORED:        'kiki.lead.scored',
  KIKI_FRAUD_ALERT:        'kiki.fraud.alert',
  KIKI_ARREARS_ALERT:      'kiki.arrears.alert',
  KIKI_PRICING_SUGGEST:    'kiki.pricing.suggestion',
  // Contractors
  CONTRACTOR_JOB_ASSIGNED: 'contractors.job.assigned',
  CONTRACTOR_JOB_DONE:     'contractors.job.completed',
  CONTRACTOR_PAYMENT:      'contractors.payment.released',
  // Notifications
  NOTIFICATION_SEND:       'notifications.send',
  // Blockchain Title Registry
  BLOCKCHAIN_ANCHORED:     'blockchain.title.anchored',
  BLOCKCHAIN_CONFIRMED:    'blockchain.title.confirmed',
  BLOCKCHAIN_REVOKED:      'blockchain.title.revoked',
  // Predictive Arrears
  ARREARS_INTERVENTION:    'arrears.intervention.required',
  ARREARS_RESOLVED:        'arrears.risk.resolved',
  // Conversational Search
  SEARCH_CONV_UPDATED:     'search.conversation.updated',
  // Vision AI
  VISION_COMPLETED:        'vision.analysis.completed',
  VISION_FAILED:           'vision.analysis.failed',
  // Diaspora FX
  DIASPORA_INITIATED:      'diaspora.transfer.initiated',
  DIASPORA_SUBMITTED:      'diaspora.transfer.submitted',
  DIASPORA_COMPLETED:      'diaspora.transfer.completed',
  DIASPORA_FAILED:         'diaspora.transfer.failed',
  // IoT
  IOT_DEVICE_REGISTERED:   'iot.device.registered',
  IOT_TELEMETRY_ANOMALY:   'iot.telemetry.anomaly',
  IOT_ALERT_CRITICAL:      'iot.alert.critical',
  IOT_ALERT_WARNING:       'iot.alert.warning',
  IOT_PREDICTION_HIGH:     'iot.prediction.high_risk',
  IOT_DEVICE_ALERT:        'iot.device.alert',
  // Rent Reviews
  RENT_REVIEW_INITIATED:   'rent-review.initiated',
  RENT_REVIEW_PROPOSED:    'rent-review.proposed',
  RENT_REVIEW_NOTICE_SERVED: 'rent-review.notice.served',
  RENT_REVIEW_COUNTER_SERVED: 'rent-review.counter_served',
  RENT_REVIEW_REFERRED_TTAR: 'rent-review.referred_ttar',
  RENT_REVIEW_COMPLETED:   'rent-review.completed',
  RENT_REVIEW_EXPIRED:     'rent-review.expired',
} as const;

export type Handler = (payload: any) => Promise<void>;

@Injectable()
export class KafkaProducerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaProducerService.name);
  private readonly streamKey = 'nr:events';
  private readonly consumerGroup = 'nextroof-consumers';
  private readonly consumerName = `consumer-${randomUUID().slice(0, 8)}`;

  constructor(
    private config: ConfigService,
    @InjectRedis() private redis: Redis,
  ) {}

  async onModuleInit(): Promise<void> {
    // Prevent unhandled 'error' from crashing the process (SIGABRT) on Redis
    // reconnect/retry exhaustion of the shared client.
    this.redis.on('error', (err) => this.logger.error('Shared Redis error:', err.message));
    this.logger.log('Redis Streams event bus initialized');
  }

  async onModuleDestroy(): Promise<void> {
    // No-op — Redis connection managed by ioredis module
  }

  async emit(topic: string, payload: Record<string, any>, options?: {
    key?: string;
  }): Promise<void> {
    const envelope = {
      eventId: randomUUID(),
      eventType: topic,
      timestamp: new Date().toISOString(),
      source: this.config.get('SERVICE_NAME', 'nextroof'),
      version: '1',
      payload,
    };

    try {
      await this.redis.xadd(
        this.streamKey,
        '*',
        'topic', topic,
        'data', JSON.stringify(envelope),
        'key', options?.key ?? randomUUID(),
      );

      // Track metrics
      await this.redis.incr(`metrics:events:${topic}`);
      await this.redis.incr('metrics:events:total');
    } catch (err) {
      this.logger.error(`Failed to emit ${topic}:`, err);
      // Dead letter queue
      await this.redis.lpush('dlq:events', JSON.stringify({
        topic, payload, error: (err as Error).message,
        timestamp: new Date().toISOString(),
      }));
      throw err;
    }
  }

  async emitBatch(events: Array<{ topic: string; payload: Record<string, any> }>): Promise<void> {
    const pipeline = this.redis.pipeline();
    for (const evt of events) {
      const envelope = {
        eventId: randomUUID(),
        eventType: evt.topic,
        timestamp: new Date().toISOString(),
        source: this.config.get('SERVICE_NAME', 'nextroof'),
        version: '1',
        payload: evt.payload,
      };
      pipeline.xadd(
        this.streamKey, '*',
        'topic', evt.topic,
        'data', JSON.stringify(envelope),
        'key', randomUUID(),
      );
    }
    await pipeline.exec();
  }
}

@Injectable()
export class KafkaConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaConsumerService.name);
  private readonly streamKey = 'nr:events';
  private readonly consumerGroup = 'nextroof-consumers';
  private readonly consumerName = `consumer-${randomUUID().slice(0, 8)}`;
  private readonly handlers = new Map<string, Handler[]>();
  private running = false;
  private readonly redis: Redis;

  constructor(private config: ConfigService) {
    // Dedicated connection for blocking stream reads. The shared @InjectRedis()
    // client is used by application handlers (AVM cache, AI client, ...); a
    // long-running XREADGROUP BLOCK on that same connection would queue every
    // other command behind it, hanging request handlers.
    this.redis = new Redis(this.config.get<string>('REDIS_URL')!, {
      maxRetriesPerRequest: null,
    });
    this.redis.on('error', (err) => this.logger.error('Stream consumer Redis error:', err.message));
  }

  async onModuleInit() {
    // Create consumer group (idempotent)
    try {
      await this.redis.xgroup('CREATE', this.streamKey, this.consumerGroup, '0', 'MKSTREAM');
    } catch (err: any) {
      if (!err.message?.includes('BUSYGROUP')) {
        this.logger.warn(`Consumer group create: ${err.message}`);
      }
    }

    this.registerHandlers();
    this.running = true;
    void this.pollLoop();
    this.logger.log('Redis Streams consumer started');
  }

  async onModuleDestroy() {
    this.running = false;
    this.redis.disconnect();
  }

  // ── Handler registration ──────────────────────────────────
  on(topic: string, handler: Handler) {
    if (!this.handlers.has(topic)) this.handlers.set(topic, []);
    this.handlers.get(topic)!.push(handler);
  }

  // Sequential polling: never start a new blocking read until the previous one
  // returns, so blocking commands cannot pile up on the same connection.
  private async pollLoop() {
    while (this.running) {
      try {
        await this.poll();
      } catch (err: any) {
        this.logger.error('Poll error:', err.message ?? err);
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }
  }

  private async poll() {
    const results = await this.redis.xreadgroup(
      'GROUP', this.consumerGroup, this.consumerName,
      'COUNT', 10,
      'BLOCK', 200,
      'STREAMS', this.streamKey,
      '>',
    );

    if (!results || results.length === 0) return;

    for (const [, messages] of results as [string, [string, string[]][]][]) {
      for (const [id, fields] of messages) {
        const topicIdx = fields.indexOf('topic');
        const dataIdx = fields.indexOf('data');
        if (topicIdx === -1 || dataIdx === -1) continue;

        const topic = fields[topicIdx + 1];
        const rawData = fields[dataIdx + 1];

        let payload: any;
        try {
          const parsed = JSON.parse(rawData);
          payload = parsed.data ?? parsed;
        } catch {
          this.logger.warn(`Failed to parse message on ${topic}`);
          await this.redis.xack(this.streamKey, this.consumerGroup, id);
          continue;
        }

        const handlers = this.handlers.get(topic) ?? [];
        for (const h of handlers) {
          try {
            await h(payload);
          } catch (err: any) {
            this.logger.error(`Handler error on ${topic}: ${err.message}`);
            await this.redis.lpush('dlq:consumer_errors', JSON.stringify({
              topic, payload, error: err.message,
              timestamp: new Date().toISOString(),
            }));
          }
        }

        await this.redis.xack(this.streamKey, this.consumerGroup, id);
      }
    }
  }

  // ── Built-in handlers ─────────────────────────────────────
  private registerHandlers() {
    this.on('payments.transaction.completed', async (p) => {
      await this.redis.incrbyfloat('metrics:payments:volume:total', p.amount ?? 0);
      await this.redis.incr('metrics:payments:count:total');
    });

    this.on('payments.wallet.frozen', async (p) => {
      await this.redis.incr('metrics:fraud:wallet_freezes');
      this.logger.warn(`Wallet frozen: ${p.walletId} reason=${p.reason}`);
    });

    this.on('kiki.fraud.detected', async (p) => {
      await this.redis.incr('metrics:fraud:alerts:total');
      if (p.score >= 0.9) {
        await this.redis.lpush('fraud:critical', JSON.stringify(p));
        this.logger.warn(`CRITICAL fraud detected score=${p.score} entity=${p.entityId}`);
      }
    });

    this.on('crm.offer.accepted', async (p) => {
      await this.redis.incr('metrics:crm:offers:accepted');
    });

    this.on('crm.sale.completed', async (p) => {
      await this.redis.incr('metrics:crm:sales:completed');
      await this.redis.incrbyfloat('metrics:crm:revenue:total', p.salePrice ?? 0);
    });

    this.on('portal.property.published', async (p) => {
      await this.redis.incr('metrics:portal:properties:live');
    });

    this.on('tenancy.rent.overdue', async (p) => {
      await this.redis.incr('metrics:tenancy:arrears:count');
      if (p.daysLate >= 14) {
        await this.redis.lpush('arrears:escalation', JSON.stringify({
          ...p, escalatedAt: new Date().toISOString(),
        }));
        this.logger.warn(`Arrears escalated: tenancy=${p.tenancyId} daysLate=${p.daysLate}`);
      }
    });

    this.on('crm.viewing.scheduled', async (p) => {
      await this.redis.lpush('notifications:queue', JSON.stringify({
        type: 'viewing_confirmation', userId: p.clientId, data: p,
      }));
    });

    this.on('tenancy.tenancy.activated', async (p) => {
      await this.redis.lpush('notifications:queue', JSON.stringify({
        type: 'tenancy_active', userId: p.landlordId, data: p,
      }));
    });

    this.on('contracts.contract.signed', async (p) => {
      const unsigned = (p.parties ?? []).filter((party: any) => !party.hasSigned);
      for (const party of unsigned) {
        await this.redis.lpush('notifications:queue', JSON.stringify({
          type: 'contract_awaiting_signature', userId: party.userId,
          data: { contractId: p.contractId },
        }));
      }
    });
  }

  // ── Metrics ───────────────────────────────────────────────
  async getConsumerMetrics(): Promise<Record<string, any>> {
    const [volume, count, fraudAlerts, freezes, sales] = await Promise.all([
      this.redis.get('metrics:payments:volume:total'),
      this.redis.get('metrics:payments:count:total'),
      this.redis.get('metrics:fraud:alerts:total'),
      this.redis.get('metrics:fraud:wallet_freezes'),
      this.redis.get('metrics:crm:sales:completed'),
    ]);
    return {
      payments: { volumeTotal: parseFloat(volume ?? '0'), count: parseInt(count ?? '0', 10) },
      fraud: { alertsTotal: parseInt(fraudAlerts ?? '0', 10), walletFreezes: parseInt(freezes ?? '0', 10) },
      crm: { salesCompleted: parseInt(sales ?? '0', 10) },
    };
  }
}
