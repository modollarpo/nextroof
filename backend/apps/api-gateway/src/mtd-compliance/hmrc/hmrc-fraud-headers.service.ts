import { Injectable, Logger } from '@nestjs/common';
import { Request } from 'express';
import { createHash } from 'crypto';

export interface FraudHeaders {
  'Gov-Client-Connection-Method': string;
  'Gov-Client-Device-ID': string;
  'Gov-Client-User-IDs': string;
  // Gov-Client-User-Agent and Gov-Client-Browser-Do-Not-Track are NOT valid for WEB_APP_VIA_SERVER (FPH v3.3)
  'Gov-Client-Browser-JS-User-Agent': string;
  'Gov-Client-Screens'?: string;
  'Gov-Client-Window-Size'?: string;
  'Gov-Client-Timezone': string;
  'Gov-Client-Public-IP': string;
  'Gov-Client-Public-IP-Timestamp': string;
  'Gov-Client-Public-Port': string;
  'Gov-Vendor-Version': string;
  'Gov-Vendor-Product-Name': string;
  'Gov-Vendor-License-IDs': string;
  'Gov-Vendor-Forwarded': string;
  'Gov-Vendor-Public-IP': string;
}

@Injectable()
export class HmrcFraudHeadersService {
  private readonly logger = new Logger(HmrcFraudHeadersService.name);

  buildHeaders(req: Request, userId: string, deviceId?: string): FraudHeaders {
    const publicIp = this.extractPublicIp(req);
    const publicPort = this.extractPublicPort(req);
    const forwarded = this.buildForwarded(req);
    const serverPublicIp = process.env.BACKEND_PUBLIC_IP ?? '51.104.24.18';
    // Gov-Client-User-Agent is NOT valid for WEB_APP_VIA_SERVER — only Browser-JS-User-Agent is
    const browserJsUserAgent = (req.headers['user-agent'] as string)
      ?? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36';

    const screens = req.headers['gov-client-screens'] as string | undefined;
    const windowSize = req.headers['gov-client-window-size'] as string | undefined;
    const licenseHash = createHash('sha256')
      .update(process.env.VENDOR_LICENSE_SECRET ?? 'nextroof-saas-license')
      .digest('hex')
      .substring(0, 32);

    return {
      'Gov-Client-Connection-Method': 'WEB_APP_VIA_SERVER',
      'Gov-Client-Device-ID': deviceId ?? this.getOrCreateDeviceId(req, userId),
      'Gov-Client-User-IDs': `nextroof=${encodeURIComponent(userId)}`,
      'Gov-Client-Browser-JS-User-Agent': browserJsUserAgent,
      ...(screens ? { 'Gov-Client-Screens': screens } : {}),
      ...(windowSize ? { 'Gov-Client-Window-Size': windowSize } : {}),
      'Gov-Client-Timezone': this.extractTimezone(req),
      'Gov-Client-Public-IP': publicIp,
      'Gov-Client-Public-IP-Timestamp': new Date().toISOString(),
      'Gov-Client-Public-Port': publicPort,
      'Gov-Vendor-Version': 'nextroof=1.0.0',
      'Gov-Vendor-Product-Name': 'Nextroof',
      'Gov-Vendor-License-IDs': `nextroof=${licenseHash}`,
      'Gov-Vendor-Public-IP': serverPublicIp,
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
    const serverPublicIp = process.env.BACKEND_PUBLIC_IP ?? '51.104.24.18';
    return `by=${encodeURIComponent(serverPublicIp)}&for=${encodeURIComponent(ip)}`;
  }

  private extractTimezone(req: Request): string {
    const tz = req.headers['gov-client-timezone'];
    if (tz && typeof tz === 'string' && /^UTC[+-]\d{2}:\d{2}$/.test(tz)) {
      return tz;
    }

    // Determine current UK timezone offset: UTC+00:00 (GMT) or UTC+01:00 (BST)
    const now = new Date();
    // British Summer Time begins last Sunday of March and ends last Sunday of October
    const year = now.getUTCFullYear();
    const marchLastSunday = new Date(Date.UTC(year, 2, 31 - new Date(Date.UTC(year, 2, 31)).getUTCDay(), 1));
    const octoberLastSunday = new Date(Date.UTC(year, 9, 31 - new Date(Date.UTC(year, 9, 31)).getUTCDay(), 1));
    const isBST = now >= marchLastSunday && now < octoberLastSunday;

    return isBST ? 'UTC+01:00' : 'UTC+00:00';
  }

  private getOrCreateDeviceId(req: Request, userId: string): string {
    const existing = req.headers['gov-client-device-id'];
    const uuidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
    if (existing && typeof existing === 'string' && uuidRegex.test(existing)) {
      return existing.toLowerCase();
    }

    // Generate deterministic UUID v4 compliant string from IP + UA + userId
    const ip = this.extractPublicIp(req);
    const ua = (req.headers['user-agent'] ?? 'unknown') as string;
    const raw = `${ip}:${ua}:${userId}`;

    const hex = createHash('sha256').update(raw).digest('hex');
    // Format strictly as UUID: 8-4-4-4-12 with version 4 and variant 1
    const p1 = hex.substring(0, 8);
    const p2 = hex.substring(8, 12);
    const p3 = `4${hex.substring(13, 16)}`;
    const p4 = `a${hex.substring(17, 20)}`;
    const p5 = hex.substring(20, 32);

    return `${p1}-${p2}-${p3}-${p4}-${p5}`.toLowerCase();
  }
}
