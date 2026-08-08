import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { randomBytes } from 'crypto';
import { KafkaProducerService } from '../kafka/kafka-producer.service';

@Injectable()
export class MessagingService {
  private readonly logger = new Logger(MessagingService.name);

  constructor(
    @InjectRedis() private redis: Redis,
    private kafka: KafkaProducerService,
  ) {}

  // ── Create or get conversation ────────────────────────────
  async getOrCreateConversation(params: {
    agencyId:     string;
    initiatorId:  string;
    participantIds: string[];
    context?:     { type: 'lead' | 'tenancy' | 'maintenance' | 'contract' | 'general'; refId?: string; title?: string };
  }): Promise<any> {
    const { agencyId, initiatorId, participantIds, context } = params;
    const allMembers = [...new Set([initiatorId, ...participantIds])].sort();

    // Check if conversation already exists for these members + context
    const contextKey = context ? `${context.type}:${context.refId ?? 'general'}` : 'general';
    const lookupKey  = `chat:lookup:${agencyId}:${allMembers.join(',')}:${contextKey}`;
    const existingId = await this.redis.get(lookupKey);

    if (existingId) {
      return this.getConversation(existingId, initiatorId);
    }

    // Create new conversation
    const convId = `conv-${randomBytes(8).toString('hex')}`;
    const conv = {
      id:           convId,
      agencyId,
      members:      allMembers,
      context:      context ?? { type: 'general' },
      title:        context?.title ?? null,
      lastMessage:  null,
      lastAt:       new Date().toISOString(),
      createdAt:    new Date().toISOString(),
      createdBy:    initiatorId,
    };

    // Store conversation metadata
    await this.redis.hset(`chat:conv:${convId}`, {
      ...conv,
      members:  JSON.stringify(allMembers),
      context:  JSON.stringify(context ?? { type: 'general' }),
    });

    // Store member set for efficient lookup
    await this.redis.sadd(`chat:conv:members:${convId}`, ...allMembers);

    // Add to each member's conversation list
    for (const memberId of allMembers) {
      await this.redis.zadd(`chat:user:convs:${agencyId}:${memberId}`, Date.now(), convId);
    }

    // Store lookup index
    await this.redis.setex(lookupKey, 365 * 86400, convId);

    await this.kafka.emit('messaging.conversation.created', { convId, agencyId, members: allMembers });
    return conv;
  }

  // ── Get single conversation ──────────────────────────────
  async getConversation(convId: string, userId: string): Promise<any> {
    const raw = await this.redis.hgetall(`chat:conv:${convId}`);
    if (!raw || !raw.id) throw new NotFoundException(`Conversation ${convId} not found`);

    const members = JSON.parse(raw.members ?? '[]');
    if (!members.includes(userId)) {
      throw new ForbiddenException('You are not a member of this conversation');
    }

    const unread = await this.redis.hget(`chat:unread:${userId}`, convId);
    return {
      ...raw,
      members,
      context: JSON.parse(raw.context ?? '{}'),
      unreadCount: parseInt(unread ?? '0', 10),
    };
  }

  // ── List conversations for user ───────────────────────────
  async listConversations(userId: string, agencyId: string, page = 1, limit = 20): Promise<any> {
    const offset = (page - 1) * limit;
    const convIds = await this.redis.zrevrange(
      `chat:user:convs:${agencyId}:${userId}`, offset, offset + limit - 1,
    );

    const conversations = await Promise.all(
      convIds.map(async (convId) => {
        try {
          const raw = await this.redis.hgetall(`chat:conv:${convId}`);
          if (!raw?.id) return null;
          const unread = await this.redis.hget(`chat:unread:${userId}`, convId);
          return {
            ...raw,
            members:     JSON.parse(raw.members ?? '[]'),
            context:     JSON.parse(raw.context ?? '{}'),
            unreadCount: parseInt(unread ?? '0', 10),
          };
        } catch { return null; }
      }),
    );

    const total = await this.redis.zcard(`chat:user:convs:${agencyId}:${userId}`);
    return {
      results: conversations.filter(Boolean),
      total,
      page,
      limit,
    };
  }

  // ── Get messages for conversation ─────────────────────────
  async getMessages(convId: string, userId: string, page = 1, limit = 30): Promise<any> {
    // Verify membership
    const isMember = await this.redis.sismember(`chat:conv:members:${convId}`, userId);
    if (!isMember) throw new ForbiddenException('Not a conversation member');

    const offset = (page - 1) * limit;
    const raw    = await this.redis.lrange(`chat:messages:${convId}`, offset, offset + limit - 1);
    const total  = await this.redis.llen(`chat:messages:${convId}`);

    // Clear unread on fetch
    await this.redis.hdel(`chat:unread:${userId}`, convId);

    return {
      results: raw.map(m => JSON.parse(m)).reverse(),
      total,
      page,
      limit,
    };
  }

  // ── Total unread count for user ───────────────────────────
  async getTotalUnread(userId: string): Promise<number> {
    const unreadMap = await this.redis.hgetall(`chat:unread:${userId}`);
    return Object.values(unreadMap ?? {}).reduce((s, v) => s + parseInt(v, 10), 0);
  }

  // ── Mark conversation as read ────────────────────────────
  async markRead(convId: string, userId: string): Promise<void> {
    await this.redis.hdel(`chat:unread:${userId}`, convId);
  }

  // ── Delete message (soft) ────────────────────────────────
  async deleteMessage(convId: string, messageId: string, userId: string): Promise<void> {
    const raw = await this.redis.lrange(`chat:messages:${convId}`, 0, -1);
    const idx = raw.findIndex(m => {
      try { return JSON.parse(m).id === messageId; } catch { return false; }
    });
    if (idx === -1) throw new NotFoundException('Message not found');

    const msg = JSON.parse(raw[idx]);
    if (msg.senderId !== userId) throw new ForbiddenException('Cannot delete another user\'s message');

    // Replace with deleted placeholder
    const deleted = JSON.stringify({ ...msg, content: '[Message deleted]', deletedAt: new Date().toISOString() });
    await this.redis.lset(`chat:messages:${convId}`, idx, deleted);
  }

  // ── Get online presence ──────────────────────────────────
  async getPresence(userIds: string[]): Promise<Record<string, boolean>> {
    const result: Record<string, boolean> = {};
    for (const uid of userIds) {
      const v = await this.redis.get(`presence:${uid}`);
      result[uid] = v === 'online';
    }
    return result;
  }
}
