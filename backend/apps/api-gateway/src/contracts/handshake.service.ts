import { Injectable, NotFoundException, ForbiddenException, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { createHash } from 'crypto';
import { Handshake } from '../common/entities/entities';

@Injectable()
export class HandshakeService {
  private readonly logger = new Logger(HandshakeService.name);

  constructor(
    @InjectRepository(Handshake) private readonly handshakes: Repository<Handshake>,
  ) {}

  async list(
    agencyId: string,
    status?: string,
    limit = 40,
  ): Promise<{ results: Handshake[]; total: number }> {
    const where: any = { agencyId };
    if (status && status !== 'all') where.status = status;

    const [results, total] = await this.handshakes.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      take: Math.min(100, Math.max(1, limit)),
    });
    return { results, total };
  }

  async respond(
    handshakeId: string,
    action: 'accept' | 'decline',
    agencyId: string,
    actorId: string,
  ): Promise<Handshake> {
    const handshake = await this.handshakes.findOne({ where: { id: handshakeId } });
    if (!handshake) throw new NotFoundException('Handshake not found');
    if (handshake.agencyId !== agencyId) throw new ForbiddenException('Not your agreement');
    if (handshake.status !== 'pending') {
      throw new BadRequestException(`Handshake is already ${handshake.status}`);
    }

    const updates: Partial<Handshake> = { status: 'declined' };
    if (action === 'accept') {
      const hash = createHash('sha256')
        .update(`${handshake.id}:${handshake.type}:accepted:${Date.now()}`)
        .digest('hex');
      updates.status = 'active';
      updates.blockchainHash = hash;
    }
    updates.updatedAt = new Date();

    await this.handshakes.update(handshakeId, updates);
    const saved = await this.handshakes.findOne({ where: { id: handshakeId } });
    this.logger.log(`Handshake ${handshakeId} ${action} by ${actorId}`);
    return saved!;
  }

  async create(input: Partial<Handshake>): Promise<Handshake> {
    return this.handshakes.save(this.handshakes.create(input));
  }
}
