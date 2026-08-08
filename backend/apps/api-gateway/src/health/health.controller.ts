import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { HealthService } from './health.service';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'Full platform health check — DB, Redis, Kafka, ES, Storage' })
  @ApiResponse({ status: 200, description: 'Platform healthy' })
  @ApiResponse({ status: 503, description: 'One or more components degraded or down' })
  async check() {
    const status = await this.health.check();
    return status;
  }

  @Get('live')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Kubernetes liveness probe' })
  liveness() {
    return this.health.liveness();
  }

  @Get('ready')
  @Public()
  @ApiOperation({ summary: 'Kubernetes readiness probe — checks DB connectivity' })
  async readiness() {
    const result = await this.health.readiness();
    if (!result.ready) throw new Error('Not ready: ' + result.detail);
    return result;
  }

  @Get('version')
  @Public()
  @ApiOperation({ summary: 'Platform version and build info' })
  version() {
    return {
      version: process.env.npm_package_version ?? '4.0.0',
      name: 'nextroof-api',
      nodeEnv: process.env.NODE_ENV,
      buildTime: process.env.BUILD_TIME ?? new Date().toISOString(),
      commitSha: process.env.GIT_COMMIT_SHA ?? 'local',
    };
  }
}
