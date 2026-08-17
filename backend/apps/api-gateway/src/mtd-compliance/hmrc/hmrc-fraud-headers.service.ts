import { Injectable, Logger } from '@nestjs/common';
import { Request } from 'express';
import { createHash } from 'crypto';

export interface FraudHeaders {
  'Gov-Client-Connection-Method': string;
  'Gov-Client-Device-ID': string;
  'Gov-Client-User-ID': string;
  'Gov-Client-User-Agent': string;
  'Gov-Client-Timezone': string;
  'Gov-Client-Public-IP': string;
  'Gov-Client-Public-Port': string;
  'Gov-Vendor-Version': string;
  'Gov-Vendor-Forwarded': string;
}

@Injectable()
export class HmrcFraudHeadersService {
  private readonly logger = new Logger(HmrcFraudHeadersService.name);

  buildHeaders(req: Request, userId: string, deviceId?: string): FraudHeaders {
    const publicIp = this.extractPublicIp(req);
    const publicPort = this.extractPublicPort(req);
    const forwarded = this.buildForwarded(req);

    return {
      'Gov-Client-Connection-Method': 'WEB_APP_VIA_SERVER',
      'Gov-Client-Device-ID': deviceId ?? this.getOrCreateDeviceId(req, userId),
      'Gov-Client-User-ID': userId,
      'Gov-Client-User-Agent': req.headers['user-agent'] ?? 'NextRoof/1.0',
      'Gov-Client-Timezone': this.extractTimezone(req),
      'Gov-Client-Public-IP': publicIp,
      'Gov-Client-Public-Port': publicPort,
      'Gov-Vendor-Version': `nextroof-api=${process.env.npm_package_version ?? '1.0.0'}`,
      'Gov-Vendor-Forwarded': forwarded,
    };
  }

  private extractPublicIp(req: Request): string {
    // Cloudflare: cf-connecting-ip is the real client IP
    const cfIp = req.headers['cf-connecting-ip'];
    if (cfIp) return Array.isArray(cfIp) ? cfIp[0] : cfIp;

    // Standard proxy chain: x-forwarded-for
    const forwarded = req.headers['x-forwarded-for'];
    if (forwarded) {
      const ips = Array.isArray(forwarded) ? forwarded[0] : forwarded;
      // Take the first IP (leftmost = original client)
      return ips.split(',')[0].trim();
    }

    // nginx real_ip module
    const realIp = req.headers['x-real-ip'];
    if (realIp) return Array.isArray(realIp) ? realIp[0] : realIp;

    // AWS ALB
    const forwardedFor = req.headers['x-forwarded'];
    if (forwardedFor) {
      const match = (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor).match(/for=([^;,\s]+)/);
      if (match) return match[1];
    }

    const addr = req.socket?.remoteAddress;
    if (addr) {
      // Strip IPv6 prefix (e.g. ::ffff:127.0.0.1 → 127.0.0.1)
      const stripped = addr.replace(/^::ffff:/, '');
      if (stripped !== '127.0.0.1' && stripped !== '::1') return stripped;
    }

    this.logger.warn('Could not determine public IP — HMRC may reject this request');
    return '0.0.0.0';
  }

  private extractPublicPort(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'];
    if (forwarded) {
      const ips = Array.isArray(forwarded) ? forwarded[0] : forwarded;
      const firstIp = ips.split(',')[0].trim();
      // IPv6: [::1]:port  IPv4: 1.2.3.4:port
      const colonIdx = firstIp.lastIndexOf(':');
      if (colonIdx > 0) {
        const port = firstIp.substring(colonIdx + 1);
        if (/^\d+$/.test(port)) return port;
      }
    }

    const cfPort = req.headers['cf-connecting-ip'];
    if (cfPort) return '443';

    return String(req.socket?.remotePort ?? 443);
  }

  private buildForwarded(req: Request): string {
    const ip = this.extractPublicIp(req);
    const port = this.extractPublicPort(req);
    const proto = req.headers['x-forwarded-proto'] ?? req.protocol ?? 'https';
    return `for=${ip};port=${port};proto=${proto}`;
  }

  private extractTimezone(req: Request): string {
    const tz = req.headers['gov-client-timezone'];
    if (tz && typeof tz === 'string') return tz;

    const acceptLang = req.headers['accept-language'];
    if (acceptLang && typeof acceptLang === 'string') {
      // Try to infer from Accept-Language (e.g. "en-GB" → "Europe/London")
      const lang = acceptLang.split(',')[0].trim().split('-')[0];
      const tzMap: Record<string, string> = {
        en: 'Europe/London',
        fr: 'Europe/Paris',
        de: 'Europe/Berlin',
        es: 'Europe/Madrid',
        it: 'Europe/Rome',
        pt: 'Europe/Lisbon',
        nl: 'Europe/Amsterdam',
        pl: 'Europe/Warsaw',
      };
      if (tzMap[lang]) return tzMap[lang];
    }

    return 'Europe/London';
  }

  private getOrCreateDeviceId(req: Request, userId: string): string {
    const existing = req.headers['gov-client-device-id'];
    if (existing && typeof existing === 'string') return existing;

    // Deterministic hash: IP + User-Agent + userId → stable per device+user combo
    const ip = this.extractPublicIp(req);
    const ua = (req.headers['user-agent'] ?? 'unknown') as string;
    const raw = `${ip}:${ua}:${userId}`;

    const hash = createHash('sha256').update(raw).digest('base64url').substring(0, 24);
    return `nr-${hash}`;
  }
}
