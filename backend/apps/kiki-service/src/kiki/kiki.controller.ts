import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { KikiService } from './kiki.service';

@Controller()
export class KikiController {
  constructor(private readonly kiki: KikiService) {}

  @MessagePattern({ cmd: 'kiki.valuate' })
  valuate(@Payload() id: string) { 
    return this.kiki.valuateProperty(id); 
  }

  @MessagePattern({ cmd: 'kiki.scoreLead' })
  scoreLead(@Payload() id: string) { 
    return this.kiki.scoreLead(id); 
  }

  @MessagePattern({ cmd: 'kiki.predictArrears' })
  arrears(@Payload() id: string) { 
    return this.kiki.predictArrears(id); 
  }

  @MessagePattern({ cmd: 'kiki.assessFraud' })
  async fraud(@Payload() data: { entityType: string, entityId: string }) { 
    return this.kiki.assessFraudWithContext(data.entityType, data.entityId); 
  }

  @MessagePattern({ cmd: 'kiki.generatePropertyDescription' })
  description(@Payload() dto: any) { 
    return this.kiki.generatePropertyDescription(dto); 
  }

  @MessagePattern({ cmd: 'kiki.generateEmail' })
  email(@Payload() dto: any) { 
    return this.kiki.generateEmail(dto); 
  }

  @MessagePattern({ cmd: 'kiki.computeDynamicPrice' })
  dynamicPrice(@Payload() id: string) { 
    return this.kiki.computeDynamicPrice(id); 
  }

  @MessagePattern({ cmd: 'kiki.getFraudAlerts' })
  fraudAlerts(@Payload() data: { agencyId: string, status: string, page: number, limit: number }) {
    return this.kiki.getFraudAlerts(data.agencyId, { status: data.status, page: data.page, limit: data.limit });
  }

  @MessagePattern({ cmd: 'kiki.getDashboardAnalytics' })
  analytics(@Payload() agencyId: string) {
    return this.kiki.getDashboardAnalytics(agencyId);
  }

  @MessagePattern({ cmd: 'kiki.analyseListingIntelligence' })
  listingIntelligence(@Payload() id: string) {
    return this.kiki.analyseListingIntelligence(id);
  }

  @MessagePattern({ cmd: 'kiki.screenTenant' })
  screenTenant(@Payload() data: any) {
    return this.kiki.screenTenant(data);
  }

  @MessagePattern({ cmd: 'kiki.auditContractLifecycle' })
  contractAudit(@Payload() agencyId: string) {
    return this.kiki.auditContractLifecycle(agencyId);
  }

  @MessagePattern({ cmd: 'kiki.analyseProjectInventory' })
  developerInventory(@Payload() projectId: string) {
    return this.kiki.analyseProjectInventory(projectId);
  }

  @MessagePattern({ cmd: 'kiki.computeInvestorAnalytics' })
  investorAnalytics(@Payload() data: any) {
    return this.kiki.computeInvestorAnalytics(data);
  }

  @MessagePattern({ cmd: 'kiki.postcodeAvm' })
  postcodeAvm(@Payload() dto: any) {
    return this.kiki.postcodeAvm(dto);
  }
}
