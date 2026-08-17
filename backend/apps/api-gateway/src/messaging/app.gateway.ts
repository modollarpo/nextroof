import {
  WebSocketGateway, WebSocketServer, SubscribeMessage,
  OnGatewayConnection, OnGatewayDisconnect, OnGatewayInit,
  MessageBody, ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';

export interface AuthenticatedSocket extends Socket {
  userId:   string;
  agencyId: string;
  role:     string;
}

@WebSocketGateway({
  cors: {
    origin: (origin: string, cb: Function) => cb(null, true),
    credentials: true,
  },
  namespace: '/',
  transports: ['websocket', 'polling'],
})
export class AppGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;
  private readonly logger = new Logger(AppGateway.name);

  /** userId → Set of socket IDs */
  private userSockets = new Map<string, Set<string>>();

  constructor(
    private jwt:    JwtService,
    @InjectRedis() private redis: Redis,
    private config: ConfigService,
  ) {}

  afterInit(server: Server) {
    this.logger.log('WebSocket Gateway initialised');

    // Subscribe to Redis pub/sub — bridge server-side events to connected clients
    const sub = new Redis(this.config.get<string>('REDIS_URL') || 'redis://localhost:6379');
    sub.psubscribe('ws:user:*', 'ws:agency:*', 'ws:broadcast');

    sub.on('pmessage', (_pattern, channel, message) => {
      try {
        const payload = JSON.parse(message);

        if (channel.startsWith('ws:user:')) {
          const userId = channel.split('ws:user:')[1];
          this.emitToUser(userId, payload.type ?? 'event', payload.payload ?? payload);

        } else if (channel.startsWith('ws:agency:')) {
          const agencyId = channel.split('ws:agency:')[1];
          server.to(`agency:${agencyId}`).emit(payload.type ?? 'event', payload.payload ?? payload);

        } else if (channel === 'ws:broadcast') {
          server.emit(payload.type ?? 'broadcast', payload.payload ?? payload);
        }
      } catch (e) {
        this.logger.warn(`Redis pub/sub parse error: ${e}`);
      }
    });
  }

  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token
        ?? client.handshake.headers.authorization?.replace('Bearer ', '');

      if (!token) { client.disconnect(true); return; }

      const payload = await this.jwt.verifyAsync(token, {
        secret: this.config.getOrThrow('JWT_SECRET'),
      });

      const ws = client as AuthenticatedSocket;
      ws.userId   = payload.sub;
      ws.agencyId = payload.agencyId;
      ws.role     = payload.role;

      // Join personal room + agency room
      await client.join(`user:${payload.sub}`);
      await client.join(`agency:${payload.agencyId}`);

      // Track socket
      if (!this.userSockets.has(payload.sub)) {
        this.userSockets.set(payload.sub, new Set());
      }
      this.userSockets.get(payload.sub)!.add(client.id);

      // Mark user online in Redis
      await this.redis.setex(`presence:${payload.sub}`, 120, 'online');

      this.logger.log(`Connected: userId=${payload.sub} role=${payload.role} socketId=${client.id}`);

      // Send any queued notifications
      const queued = await this.redis.lrange(`notif:inapp:${payload.sub}`, 0, 9);
      if (queued.length) {
        client.emit('notifications:queued', queued.map(q => JSON.parse(q)));
      }

    } catch (err) {
      this.logger.warn(`Unauthenticated WS connection: ${err.message}`);
      client.disconnect(true);
    }
  }

  async handleDisconnect(client: Socket) {
    const ws = client as AuthenticatedSocket;
    if (!ws.userId) return;

    const sockets = this.userSockets.get(ws.userId);
    sockets?.delete(client.id);
    if (!sockets?.size) {
      this.userSockets.delete(ws.userId);
      await this.redis.del(`presence:${ws.userId}`);
    }
    this.logger.log(`Disconnected: userId=${ws.userId} socketId=${client.id}`);
  }

  // ── Message handlers ──────────────────────────────────────

  @SubscribeMessage('chat:send')
  async handleChatMessage(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() body: { conversationId: string; content: string; type?: string },
  ) {
    const { conversationId, content, type = 'text' } = body;
    if (!content?.trim() || !conversationId) return;

    const message = {
      id:             `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      conversationId,
      senderId:       client.userId,
      agencyId:       client.agencyId,
      content:        content.trim(),
      type,
      readBy:         [client.userId],
      createdAt:      new Date().toISOString(),
    };

    // Persist to Redis list (lightweight — production would use PostgreSQL)
    await this.redis.lpush(`chat:messages:${conversationId}`, JSON.stringify(message));
    await this.redis.ltrim(`chat:messages:${conversationId}`, 0, 499);
    await this.redis.expire(`chat:messages:${conversationId}`, 365 * 86400);

    // Update conversation last message
    await this.redis.hset(`chat:conv:${conversationId}`, {
      lastMessage:  content.trim().slice(0, 100),
      lastSenderId: client.userId,
      lastAt:       new Date().toISOString(),
      updatedAt:    new Date().toISOString(),
    });

    // Increment unread for other participants
    const members = await this.redis.smembers(`chat:conv:members:${conversationId}`);
    for (const memberId of members) {
      if (memberId !== client.userId) {
        await this.redis.hincrby(`chat:unread:${memberId}`, conversationId, 1);
      }
    }

    // Broadcast to all participants in conversation room
    this.server.to(`conv:${conversationId}`).emit('chat:message', message);

    return { ok: true, messageId: message.id };
  }

  @SubscribeMessage('chat:join')
  async handleJoinConversation(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() body: { conversationId: string },
  ) {
    const { conversationId } = body;
    await client.join(`conv:${conversationId}`);

    // Clear unread for this user
    await this.redis.hdel(`chat:unread:${client.userId}`, conversationId);

    // Return last 30 messages
    const raw = await this.redis.lrange(`chat:messages:${conversationId}`, 0, 29);
    const messages = raw.map(m => JSON.parse(m)).reverse();

    return { ok: true, messages };
  }

  @SubscribeMessage('chat:leave')
  async handleLeaveConversation(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() body: { conversationId: string },
  ) {
    await client.leave(`conv:${body.conversationId}`);
    return { ok: true };
  }

  @SubscribeMessage('chat:typing')
  handleTyping(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() body: { conversationId: string; typing: boolean },
  ) {
    client.to(`conv:${body.conversationId}`).emit('chat:typing', {
      userId:   client.userId,
      typing:   body.typing,
      convId:   body.conversationId,
    });
  }

  @SubscribeMessage('presence:ping')
  async handlePing(@ConnectedSocket() client: AuthenticatedSocket) {
    await this.redis.setex(`presence:${client.userId}`, 120, 'online');
    return { ok: true, ts: Date.now() };
  }

  // ── WebRTC call signaling (relayed via user rooms) ────────

  @SubscribeMessage('call:offer')
  async handleCallOffer(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() body: { to: string; conversationId: string; callType: 'audio' | 'video'; offer: any },
  ) {
    if (!body.to || body.to === client.userId) return { ok: false };
    this.emitToUser(body.to, 'call:incoming', {
      callId: `call-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      from: client.userId,
      callerName: `Agency call from ${client.agencyId}`,
      conversationId: body.conversationId,
      callType: body.callType,
      offer: body.offer,
    });
    return { ok: true };
  }

  @SubscribeMessage('call:answer')
  async handleCallAnswer(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() body: { to: string; answer: any },
  ) {
    if (!body.to) return { ok: false };
    this.emitToUser(body.to, 'call:answered', { from: client.userId, answer: body.answer });
    return { ok: true };
  }

  @SubscribeMessage('call:ice')
  async handleCallIce(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() body: { to: string; candidate: any },
  ) {
    if (!body.to) return { ok: false };
    this.emitToUser(body.to, 'call:ice', { from: client.userId, candidate: body.candidate });
    return { ok: true };
  }

  @SubscribeMessage('call:decline')
  async handleCallDecline(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() body: { to: string },
  ) {
    if (!body.to) return { ok: false };
    this.emitToUser(body.to, 'call:declined', { from: client.userId });
    return { ok: true };
  }

  @SubscribeMessage('call:end')
  async handleCallEnd(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() body: { to: string; reason?: string },
  ) {
    if (!body.to) return { ok: false };
    this.emitToUser(body.to, 'call:ended', { from: client.userId, reason: body.reason ?? 'ended' });
    return { ok: true };
  }

  // ── Public helpers (called by other services) ─────────────

  emitToUser(userId: string, event: string, data: any) {
    this.server.to(`user:${userId}`).emit(event, data);
  }

  emitToAgency(agencyId: string, event: string, data: any) {
    this.server.to(`agency:${agencyId}`).emit(event, data);
  }

  async isOnline(userId: string): Promise<boolean> {
    const v = await this.redis.get(`presence:${userId}`);
    return v === 'online';
  }
}
