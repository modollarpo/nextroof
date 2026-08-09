import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { BlockchainService } from './blockchain.service';

@Controller()
export class BlockchainController {
  constructor(private readonly svc: BlockchainService) {}

  @MessagePattern({ cmd: 'blockchain.anchor' })
  anchor(@Payload() data: any) {
    return this.svc.anchorTitle(data);
  }

  @MessagePattern({ cmd: 'blockchain.getPropertyAnchors' })
  getAnchors(@Payload() propertyId: string) { 
    return this.svc.getPropertyAnchors(propertyId); 
  }

  @MessagePattern({ cmd: 'blockchain.listAnchors' })
  listAnchors(@Payload() filter: { agencyId?: string; propertyId?: string; limit?: number }) {
    return this.svc.listAnchors(filter);
  }

  @MessagePattern({ cmd: 'blockchain.verify' })
  verify(@Payload() data: { anchorId: string, userId: string, ip: string }) {
    return this.svc.verifyAnchor(data.anchorId, data.userId, data.ip);
  }

  @MessagePattern({ cmd: 'blockchain.lookup' })
  lookup(@Payload() hash: string) { 
    return this.svc.lookupByHash(hash); 
  }

  @MessagePattern({ cmd: 'blockchain.revoke' })
  revoke(@Payload() data: { anchorId: string, reason: string, userId: string }) {
    return this.svc.revokeAnchor(data.anchorId, data.reason, data.userId);
  }
}
