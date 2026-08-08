import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { StorageService } from '../common/storage/storage.interface';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';

export interface HealthStatus {
  status: 'ok' | 'degraded' | 'down';
  uptime: number;
  timestamp: string;
  version: string;
  region: string;
  cloudProvider: string;
  checks: Record<string, ComponentHealth>;
}

export interface ComponentHealth {
  status: 'up' | 'down' | 'degraded';
  latencyMs?: number;
  detail?: string;
  error?: string;
}

@Injectable()
export class HealthService {
  private readonly startTime = Date.now();

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRedis() private readonly redis: Redis,
    private readonly config: ConfigService,
    private readonly storage: StorageService,
    private readonly ai: AzureOpenAIClient,
  ) {}

  async check(): Promise<HealthStatus> {
    const checks = await Promise.all([
      this.checkDatabase(),
      this.checkRedis(),
      this.checkStorage(),
      this.checkAzureOpenAI(),
    ]);

    const [database, redis, storage, azureOpenAi] = checks;
    const components = { database, redis, storage, azureOpenAi };
    const allUp  = checks.every(c => c.status === 'up');
    const anyDown = checks.some(c => c.status === 'down');

    return {
      status:        allUp ? 'ok' : anyDown ? 'down' : 'degraded',
      uptime:        Math.floor((Date.now() - this.startTime) / 1000),
      timestamp:     new Date().toISOString(),
      version:       process.env.npm_package_version ?? '4.0.0',
      region:        this.config.get('DEFAULT_REGION', 'GB'),
      cloudProvider: this.storage.provider,
      checks:        components,
    };
  }

  async checkDatabase(): Promise<ComponentHealth> {
    const t0 = Date.now();
    try {
      await this.dataSource.query('SELECT 1');
      return { status: 'up', latencyMs: Date.now() - t0 };
    } catch (err: any) {
      return { status: 'down', error: err.message };
    }
  }

  async checkRedis(): Promise<ComponentHealth> {
    const t0 = Date.now();
    try {
      await this.redis.ping();
      return { status: 'up', latencyMs: Date.now() - t0 };
    } catch (err: any) {
      return { status: 'down', error: err.message };
    }
  }

  async checkStorage(): Promise<ComponentHealth> {
    const bucket = this.config.get('AZURE_STORAGE_CONTAINER', 'media');

    const result = await this.storage.healthCheck(bucket);
    return {
      status:    result.reachable ? 'up' : 'down',
      latencyMs: result.latencyMs,
      detail:    `${this.storage.provider}://${bucket}`,
    };
  }

  async checkAzureOpenAI(): Promise<ComponentHealth> {
    const t0 = Date.now();
    if (!this.ai.isConfigured()) return { status: 'degraded', detail: 'Azure OpenAI not configured' };

    try {
      const result = await this.ai.chatCompletion(
        [{ role: 'user', content: 'Respond with the word OK.' }],
        { maxTokens: 10, temperature: 0 },
      );
      return { status: 'up', latencyMs: Date.now() - t0 };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { status: 'down', error: message, latencyMs: Date.now() - t0 };
    }
  }

  liveness()  { return { alive: true, uptime: Math.floor((Date.now() - this.startTime) / 1000) }; }

  async readiness() {
    const db = await this.checkDatabase();
    return { ready: db.status === 'up', detail: db.error ?? 'ok' };
  }
}
