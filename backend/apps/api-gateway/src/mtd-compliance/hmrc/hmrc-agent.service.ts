import { Injectable, Logger } from '@nestjs/common';
import { HmrcClientService } from './hmrc-client.service';
import { Request } from 'express';

@Injectable()
export class HmrcAgentService {
  private readonly logger = new Logger(HmrcAgentService.name);

  constructor(private hmrcClient: HmrcClientService) {}

  async createAuthorisationRequest(agencyId: string, userId: string, req: Request, body: {
    service: 'mtd-vat' | 'mtd-it';
    clientIdentifier?: string;
  }) {
    this.logger.log(`Creating HMRC agent authorisation request for ${body.service}`);
    return this.hmrcClient.apiCall('POST', '/agent-authorisation/authorisation-request', agencyId, userId, req, body);
  }

  async checkAuthorisationStatus(agencyId: string, userId: string, req: Request, authorisationId: string) {
    return this.hmrcClient.apiCall('GET', `/agent-authorisation/authorisation-request/${authorisationId}`, agencyId, userId, req);
  }

  async cancelAuthorisationRequest(agencyId: string, userId: string, req: Request, authorisationId: string) {
    return this.hmrcClient.apiCall('POST', `/agent-authorisation/authorisation-request/${authorisationId}/cancel`, agencyId, userId, req);
  }

  async getAuthorisationRequests(agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', '/agent-authorisation/authorisation-requests', agencyId, userId, req);
  }

  async queryRelationships(agencyId: string, userId: string, req: Request, service: string) {
    return this.hmrcClient.apiCall('GET', `/agent-authorisation/relationships?service=${service}`, agencyId, userId, req);
  }
}
