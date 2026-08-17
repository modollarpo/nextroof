// ============================================================
// NextRoof — Email Service
// Primary: Azure Communication Services (ACS) Email via official SDK
// Fallback: Cloudflare Email Workers API (used if ACS is not configured
// or the ACS send fails). Rich HTML templates and MJML-inspired styling.
// ============================================================
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { EmailClient } from '@azure/communication-email';

export type EmailTemplateKey =
  | 'viewing_confirmation'
  | 'offer_received'
  | 'offer_accepted'
  | 'offer_rejected'
  | 'rent_due_reminder'
  | 'rent_overdue'
  | 'contract_ready'
  | 'welcome_agent'
  | 'welcome_tenant'
  | 'property_match'
  | 'password_reset'
  | 'kyc_approved'
  | 'kyc_rejected'
  | 'maintenance_update'
  | 'application_update';

export interface EmailPayload {
  to: string;
  toName?: string;
  replyTo?: string;
  template: EmailTemplateKey;
  variables: Record<string, string>;
  agencyId?: string;
  userId?: string;
}

// ── Rich HTML Template Builder ───────────────────────────────────────────────
const SUBJECTS: Record<EmailTemplateKey, string> = {
  viewing_confirmation: '✅ Your Viewing is Confirmed — NextRoof',
  offer_received:       '💼 New Offer Received on Your Property',
  offer_accepted:       '🎉 Congratulations — Your Offer Has Been Accepted!',
  offer_rejected:       'Update on Your Property Offer',
  rent_due_reminder:    '📅 Rent Payment Reminder — NextRoof',
  rent_overdue:         '⚠️ Action Required: Overdue Rent Payment',
  contract_ready:       '📄 Your Tenancy Agreement Is Ready to Sign',
  welcome_agent:        '🏡 Welcome to NextRoof — Your Agent Account Is Ready',
  welcome_tenant:       '🏠 Welcome to Your New Home — NextRoof',
  property_match:       '🏘️ New Property Match — NextRoof',
  password_reset:       '🔐 Reset Your NextRoof Password',
  kyc_approved:         '✅ Identity Verification Approved — NextRoof',
  kyc_rejected:         '⚠️ Identity Verification — Action Needed',
  maintenance_update:   '🔧 Maintenance Request Update',
  application_update:   '📋 Update on Your Property Application',
};

function renderEmailBody(template: EmailTemplateKey, vars: Record<string, string>): string {
  // Replace all template variables in a format string
  const fill = (s: string) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? `[${k}]`);

  const bodyContent: Record<EmailTemplateKey, string> = {
    viewing_confirmation: `
      <p>Hi <strong>{{name}}</strong>,</p>
      <p>Great news — your viewing has been confirmed! Here are your details:</p>
      <div style="background:#f0fdfa;border-left:4px solid #14b8a6;padding:16px 20px;border-radius:0 8px 8px 0;margin:20px 0;">
        <p style="margin:0 0 8px;"><strong>📍 Property:</strong> {{address}}</p>
        <p style="margin:0 0 8px;"><strong>📅 Date & Time:</strong> {{datetime}}</p>
        <p style="margin:0;"><strong>🏢 Agent:</strong> {{agency}}</p>
      </div>
      <p>Please arrive 5 minutes early. If you need to reschedule, reply to this email or call your agent directly.</p>`,

    offer_received: `
      <p>Hi <strong>{{agentName}}</strong>,</p>
      <p>A new offer has been submitted on your property. Here are the details:</p>
      <div style="background:#f0fdfa;border-left:4px solid #14b8a6;padding:16px 20px;border-radius:0 8px 8px 0;margin:20px 0;">
        <p style="margin:0 0 8px;"><strong>📍 Property:</strong> {{address}}</p>
        <p style="margin:0 0 8px;"><strong>💷 Offer Amount:</strong> {{currency}}{{amount}}</p>
        <p style="margin:0 0 8px;"><strong>👤 From:</strong> {{buyerName}}</p>
        <p style="margin:0;"><strong>💳 Financing:</strong> {{financing}}</p>
      </div>
      <a href="{{link}}" style="display:inline-block;background:#14b8a6;color:#fff;font-weight:700;padding:14px 28px;border-radius:10px;text-decoration:none;margin:8px 0;">Review Offer →</a>`,

    offer_accepted: `
      <p>Hi <strong>{{name}}</strong>,</p>
      <p>🎉 <strong>Congratulations!</strong> Your offer on the following property has been accepted:</p>
      <div style="background:#f0fdf4;border-left:4px solid #22c55e;padding:16px 20px;border-radius:0 8px 8px 0;margin:20px 0;">
        <p style="margin:0 0 8px;"><strong>📍 Property:</strong> {{address}}</p>
        <p style="margin:0;"><strong>💷 Accepted Offer:</strong> {{currency}}{{amount}}</p>
      </div>
      <p>Your agent will be in touch shortly to guide you through the next steps. You can track your progress here:</p>
      <a href="{{link}}" style="display:inline-block;background:#14b8a6;color:#fff;font-weight:700;padding:14px 28px;border-radius:10px;text-decoration:none;">View Transaction →</a>`,

    offer_rejected: `
      <p>Hi <strong>{{name}}</strong>,</p>
      <p>Thank you for your interest in <strong>{{address}}</strong>. Unfortunately, your offer of <strong>{{currency}}{{amount}}</strong> was not accepted by the seller at this time.</p>
      <p>Your agent will be in touch to discuss alternative options. We have many similar properties that may be a perfect fit for you.</p>
      <a href="{{link}}" style="display:inline-block;background:#14b8a6;color:#fff;font-weight:700;padding:14px 28px;border-radius:10px;text-decoration:none;">Browse Similar Properties →</a>`,

    rent_due_reminder: `
      <p>Hi <strong>{{name}}</strong>,</p>
      <p>This is a friendly reminder that your rent payment is due soon:</p>
      <div style="background:#fefce8;border-left:4px solid #eab308;padding:16px 20px;border-radius:0 8px 8px 0;margin:20px 0;">
        <p style="margin:0 0 8px;"><strong>📍 Property:</strong> {{address}}</p>
        <p style="margin:0 0 8px;"><strong>💷 Amount Due:</strong> {{currency}}{{amount}}</p>
        <p style="margin:0;"><strong>📅 Due Date:</strong> {{dueDate}}</p>
      </div>
      <a href="{{link}}" style="display:inline-block;background:#14b8a6;color:#fff;font-weight:700;padding:14px 28px;border-radius:10px;text-decoration:none;">Pay Now →</a>`,

    rent_overdue: `
      <p>Hi <strong>{{name}}</strong>,</p>
      <p style="color:#dc2626;"><strong>⚠️ Important:</strong> Your rent payment is overdue. Please arrange payment immediately to avoid further action.</p>
      <div style="background:#fef2f2;border-left:4px solid #dc2626;padding:16px 20px;border-radius:0 8px 8px 0;margin:20px 0;">
        <p style="margin:0 0 8px;"><strong>💷 Amount Overdue:</strong> {{currency}}{{amount}}</p>
        <p style="margin:0;"><strong>📅 Was Due:</strong> {{dueDate}}</p>
      </div>
      <a href="{{link}}" style="display:inline-block;background:#dc2626;color:#fff;font-weight:700;padding:14px 28px;border-radius:10px;text-decoration:none;">Pay Now →</a>`,

    contract_ready: `
      <p>Hi <strong>{{name}}</strong>,</p>
      <p>Your tenancy agreement for <strong>{{address}}</strong> is ready for your signature. Please review and sign before the deadline:</p>
      <div style="background:#f0fdfa;border-left:4px solid #14b8a6;padding:16px 20px;border-radius:0 8px 8px 0;margin:20px 0;">
        <p style="margin:0;"><strong>⏰ Sign Before:</strong> {{expiry}}</p>
      </div>
      <a href="{{link}}" style="display:inline-block;background:#14b8a6;color:#fff;font-weight:700;padding:14px 28px;border-radius:10px;text-decoration:none;">Sign Agreement →</a>`,

    welcome_agent: `
      <p>Hi <strong>{{name}}</strong>,</p>
      <p>Welcome to <strong>NextRoof</strong>! Your agent account has been created and you are all set to start listing properties, managing tenancies, and closing deals faster than ever.</p>
      <p>Here's what you can do from day one:</p>
      <ul style="padding-left:20px;line-height:2;">
        <li>📋 Create and publish property listings</li>
        <li>📅 Manage viewing schedules</li>
        <li>💬 Communicate with buyers and tenants via ACS</li>
        <li>📊 Access the Kiki AI analytics dashboard</li>
      </ul>
      <a href="{{link}}" style="display:inline-block;background:#14b8a6;color:#fff;font-weight:700;padding:14px 28px;border-radius:10px;text-decoration:none;">Go to Dashboard →</a>`,

    welcome_tenant: `
      <p>Hi <strong>{{name}}</strong>,</p>
      <p>Welcome to your new home at <strong>{{address}}</strong>! Your tenancy starts on <strong>{{startDate}}</strong>. We wish you many happy years here.</p>
      <p>Use the NextRoof Tenant Portal to pay rent, report maintenance, and communicate with your agent — all in one place.</p>
      <a href="{{link}}" style="display:inline-block;background:#14b8a6;color:#fff;font-weight:700;padding:14px 28px;border-radius:10px;text-decoration:none;">Open Tenant Portal →</a>`,

    property_match: `
      <p>Hi <strong>{{name}}</strong>,</p>
      <p>We found a new property that matches your search criteria perfectly:</p>
      <div style="background:#f0fdfa;border-left:4px solid #14b8a6;padding:16px 20px;border-radius:0 8px 8px 0;margin:20px 0;">
        <p style="margin:0 0 8px;"><strong>📍 Address:</strong> {{address}}</p>
        <p style="margin:0 0 8px;"><strong>💷 Price:</strong> {{currency}}{{price}}{{rentSuffix}}</p>
        <p style="margin:0;"><strong>🏠 Type:</strong> {{beds}} bed {{type}}</p>
      </div>
      <a href="{{link}}" style="display:inline-block;background:#14b8a6;color:#fff;font-weight:700;padding:14px 28px;border-radius:10px;text-decoration:none;">View Property →</a>`,

    password_reset: `
      <p>Hi <strong>{{name}}</strong>,</p>
      <p>We received a request to reset your NextRoof account password. Click the button below to set a new password:</p>
      <a href="{{link}}" style="display:inline-block;background:#14b8a6;color:#fff;font-weight:700;padding:14px 28px;border-radius:10px;text-decoration:none;">Reset Password →</a>
      <p style="margin-top:20px;color:#64748b;font-size:14px;">This link expires in 15 minutes. If you didn't request this, please ignore this email and your account will remain secure.</p>`,

    kyc_approved: `
      <p>Hi <strong>{{name}}</strong>,</p>
      <p>✅ <strong>Great news!</strong> Your identity verification has been approved. Your account now has full access to all NextRoof features including property offers and tenancy applications.</p>
      <a href="{{link}}" style="display:inline-block;background:#14b8a6;color:#fff;font-weight:700;padding:14px 28px;border-radius:10px;text-decoration:none;">Continue on NextRoof →</a>`,

    kyc_rejected: `
      <p>Hi <strong>{{name}}</strong>,</p>
      <p>⚠️ Unfortunately, we were unable to verify your identity with the documents provided. <strong>Reason: {{reason}}</strong></p>
      <p>Please submit updated documents to complete your verification:</p>
      <a href="{{link}}" style="display:inline-block;background:#14b8a6;color:#fff;font-weight:700;padding:14px 28px;border-radius:10px;text-decoration:none;">Resubmit Documents →</a>`,

    maintenance_update: `
      <p>Hi <strong>{{name}}</strong>,</p>
      <p>There's an update on your maintenance request for <strong>{{address}}</strong>:</p>
      <div style="background:#f0fdfa;border-left:4px solid #14b8a6;padding:16px 20px;border-radius:0 8px 8px 0;margin:20px 0;">
        <p style="margin:0 0 8px;"><strong>📋 Status:</strong> {{status}}</p>
        <p style="margin:0;"><strong>📝 Details:</strong> {{details}}</p>
      </div>`,

    application_update: `
      <p>Hi <strong>{{name}}</strong>,</p>
      <p>There's an update on your application for <strong>{{address}}</strong>:</p>
      <div style="background:#f0fdfa;border-left:4px solid #14b8a6;padding:16px 20px;border-radius:0 8px 8px 0;margin:20px 0;">
        <p style="margin:0 0 8px;"><strong>📋 Status:</strong> {{status}}</p>
        <p style="margin:0;">{{message}}</p>
      </div>`,
  };

  const rawBody = bodyContent[template] ?? '<p>{{body}}</p>';
  return fill(rawBody);
}

function wrapInLayout(content: string, subject: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;background:#f1f5f9;">
  <!-- Preheader -->
  <div style="display:none;max-height:0;overflow:hidden;">${subject}</div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
    <tr><td align="center" style="padding:40px 20px;">
      <table role="presentation" width="600" style="max-width:600px;width:100%;" cellspacing="0" cellpadding="0">

        <!-- Header -->
        <tr><td style="background:linear-gradient(135deg,#0f2942,#0e7490);border-radius:16px 16px 0 0;padding:28px 40px;text-align:center;">
          <a href="https://nextroof.co.uk" style="text-decoration:none;">
            <span style="font-size:28px;font-weight:900;color:#ffffff;letter-spacing:-0.5px;">Next<span style="color:#14b8a6;">Roof</span></span>
          </a>
        </td></tr>

        <!-- Body -->
        <tr><td style="background:#ffffff;padding:36px 40px;color:#1e293b;font-size:15px;line-height:1.7;">
          ${content}
        </td></tr>

        <!-- Footer -->
        <tr><td style="background:#f8fafc;border-radius:0 0 16px 16px;padding:24px 40px;text-align:center;border-top:1px solid #e2e8f0;">
          <p style="margin:0 0 8px;font-size:13px;color:#64748b;">
            NextRoof Ltd · 1 Canada Square · London E14 5AB
          </p>
          <p style="margin:0;font-size:12px;color:#94a3b8;">
            <a href="https://nextroof.co.uk/unsubscribe" style="color:#94a3b8;">Unsubscribe</a> &nbsp;|&nbsp;
            <a href="https://nextroof.co.uk/privacy" style="color:#94a3b8;">Privacy Policy</a> &nbsp;|&nbsp;
            <a href="https://nextroof.co.uk" style="color:#94a3b8;">nextroof.co.uk</a>
          </p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ── Cloudflare Email Routing Service ─────────────────────────────────────────
@Injectable()
export class CloudflareEmailService {
  private readonly logger = new Logger(CloudflareEmailService.name);
  private readonly cfApiToken: string;
  private readonly cfZoneId: string;
  private readonly cfEmailWorkerUrl: string;
  private readonly fromEmail: string;
  private readonly fromName: string;
  // ACS settings (primary provider)
  private readonly acsConnectionString: string;
  private readonly acsSenderEmail: string;
  private readonly acsSenderName: string;

  constructor(
    @InjectRedis() private redis: Redis,
    private config: ConfigService,
  ) {
    this.cfApiToken = config.get('CLOUDFLARE_API_TOKEN', '');
    this.cfZoneId = config.get('CLOUDFLARE_ZONE_ID', '');
    this.cfEmailWorkerUrl = config.get('CLOUDFLARE_EMAIL_WORKER_URL', '');
    this.fromEmail = config.get('FROM_EMAIL', 'hello@nextroof.co.uk');
    this.fromName = config.get('FROM_NAME', 'NextRoof');
    this.acsConnectionString = config.get('ACS_CONNECTION_STRING', '');
    this.acsSenderEmail = config.get('ACS_SENDER_EMAIL', this.fromEmail);
    this.acsSenderName = config.get('ACS_SENDER_NAME', this.fromName);
  }

  // ────────────────────────────────────────────────────────────────────────────
  // PUBLIC: Send a transactional email
  // Priority: ACS Email → Cloudflare Worker → Log warning
  // ────────────────────────────────────────────────────────────────────────────
  async send(payload: EmailPayload): Promise<{ success: boolean; messageId?: string; provider?: string; error?: string }> {
    const subject = SUBJECTS[payload.template];
    const bodyHtml = wrapInLayout(renderEmailBody(payload.template, payload.variables), subject);
    const bodyText = renderEmailBody(payload.template, payload.variables).replace(/<[^>]+>/g, '').trim();

    // Track send attempt in Redis for analytics
    const dayKey = new Date().toISOString().slice(0, 10);
    await this.redis.incr(`email:sent:${dayKey}:${payload.template}`).catch(() => {});

    // ── Attempt 1: Azure Communication Services (ACS) Email ────────────────
    if (this.acsConnectionString && this.acsSenderEmail) {
      try {
        const client = new EmailClient(this.acsConnectionString);
        const poller = await client.beginSend({
          senderAddress: this.acsSenderEmail,
          content: { subject, html: bodyHtml, plainText: bodyText },
          recipients: {
            to: [{ address: payload.to, displayName: payload.toName ?? payload.to.split('@')[0] }],
          },
          replyTo: payload.replyTo ? [{ address: payload.replyTo }] : undefined,
          headers: { 'X-NextRoof-Template': payload.template },
        });
        const result = await poller.pollUntilDone();

        if (result.status === 'Succeeded') {
          this.logger.log(`Email sent via ACS: ${payload.template} → ${payload.to}`);
          return { success: true, messageId: result.id, provider: 'acs' };
        }

        this.logger.error(`ACS email failed: ${result.status} ${result.error?.message ?? ''}`);
        return { success: false, error: result.error?.message ?? result.status, provider: 'acs' };
      } catch (err: any) {
        this.logger.warn(`ACS email error: ${err.message} — falling back to Cloudflare`);
      }
    }

    // ── Attempt 2: Cloudflare Email Worker ──────────────────────────────────
    if (this.cfEmailWorkerUrl) {
      try {
        const res = await fetch(this.cfEmailWorkerUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Auth-Token': this.cfApiToken,
          },
          body: JSON.stringify({
            from: { email: this.fromEmail, name: this.fromName },
            to: [{ email: payload.to, name: payload.toName ?? payload.to.split('@')[0] }],
            replyTo: payload.replyTo ? [{ email: payload.replyTo }] : undefined,
            subject,
            html: bodyHtml,
            text: bodyText,
            tags: [{ name: 'template', value: payload.template }],
          }),
          signal: AbortSignal.timeout(10000),
        });

        if (res.ok) {
          const data = await res.json() as any;
          this.logger.log(`Email sent via Cloudflare: ${payload.template} → ${payload.to}`);
          return { success: true, messageId: data?.id, provider: 'cloudflare' };
        }

        const errText = await res.text();
        this.logger.error(`Cloudflare email failed: ${res.status} ${errText}`);
        return { success: false, error: errText, provider: 'cloudflare' };
      } catch (err: any) {
        this.logger.error(`Cloudflare email error: ${err.message}`);
        return { success: false, error: err.message, provider: 'cloudflare' };
      }
    }

    this.logger.warn(`No email provider configured — skipping send for ${payload.template} → ${payload.to}`);
    return { success: false, error: 'No email provider configured' };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // PUBLIC: Batch send (max 100 per call)
  // ────────────────────────────────────────────────────────────────────────────
  async sendBatch(payloads: EmailPayload[]): Promise<void> {
    const chunks = [];
    for (let i = 0; i < payloads.length; i += 25) {
      chunks.push(payloads.slice(i, i + 25));
    }
    for (const chunk of chunks) {
      await Promise.allSettled(chunk.map(p => this.send(p)));
    }
  }

  // ────────────────────────────────────────────────────────────────────────────
  // PUBLIC: Get delivery analytics
  // ────────────────────────────────────────────────────────────────────────────
  async getStats(days = 7): Promise<{ date: string; template: string; count: number }[]> {
    const results = [];
    for (let d = 0; d < days; d++) {
      const date = new Date();
      date.setDate(date.getDate() - d);
      const dayKey = date.toISOString().slice(0, 10);
      const keys = await this.redis.keys(`email:sent:${dayKey}:*`);
      for (const key of keys) {
        const template = key.split(':').pop()!;
        const count = parseInt(await this.redis.get(key) ?? '0', 10);
        if (count > 0) results.push({ date: dayKey, template, count });
      }
    }
    return results;
  }
}
