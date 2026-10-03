// backend/src/communications/whatsapp-scheduler.service.ts
// WhatsApp-native viewing booking via 360dialog Business API
// Tenant expresses interest → Kiki sends WhatsApp with time slots
// Tenant replies with number → viewing booked automatically
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

export interface WhatsAppMessage {
  to: string;           // E.164 phone number e.g. +447700900000
  templateName: string; // Pre-approved WhatsApp template name
  params: string[];     // Template variable substitutions
}

export interface ViewingSlot {
  datetime: Date;
  propertyAddress: string;
  agentName: string;
}

@Injectable()
export class WhatsAppSchedulerService {
  private readonly logger = new Logger(WhatsAppSchedulerService.name);
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly fromNumber: string;

  constructor(private readonly config: ConfigService) {
    this.baseUrl   = 'https://waba.360dialog.io/v1';
    this.apiKey    = config.get('DIALOG360_API_KEY') || config.get('WHATSAPP_360DIALOG_API_KEY', '');
    this.fromNumber = config.get('WHATSAPP_FROM_NUMBER') || config.get('DIALOG360_FROM_NUMBER', '');
  }

  // Send viewing slots to prospective tenant via WhatsApp
  async sendViewingSlots(
    tenantPhone: string,
    tenantName: string,
    property: string,
    slots: ViewingSlot[],
    sessionId: string,
  ): Promise<void> {
    if (!this.apiKey) {
      this.logger.warn('WhatsApp API key not configured — skipping message');
      return;
    }

    // Build numbered slot list for the template
    const slotText = slots
      .slice(0, 4)
      .map((s, i) =>
        `${i + 1}. ${new Date(s.datetime).toLocaleDateString('en-GB', {
          weekday: 'short', day: 'numeric', month: 'short',
        })} at ${new Date(s.datetime).toLocaleTimeString('en-GB', {
          hour: '2-digit', minute: '2-digit',
        })}`
      )
      .join('\n');

    await this.sendTemplate({
      to: tenantPhone,
      templateName: 'nextroof_viewing_slots',  // Pre-approved template
      params: [
        tenantName,
        property,
        slotText,
        sessionId,
      ],
    });
    this.logger.log(`Viewing slots sent via WhatsApp to ${tenantPhone}`);
  }

  // Send viewing confirmation
  async sendViewingConfirmation(
    tenantPhone: string,
    tenantName: string,
    property: string,
    datetime: Date,
    agentName: string,
    agentPhone: string,
  ): Promise<void> {
    if (!this.apiKey) return;

    await this.sendTemplate({
      to: tenantPhone,
      templateName: 'nextroof_viewing_confirmed',
      params: [
        tenantName,
        new Date(datetime).toLocaleDateString('en-GB', {
          weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
        }),
        new Date(datetime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        property,
        agentName,
        agentPhone,
      ],
    });
    this.logger.log(`Viewing confirmation sent to ${tenantPhone}`);
  }

  // Send rent reminder
  async sendRentReminder(
    tenantPhone: string,
    tenantName: string,
    amount: string,
    dueDate: string,
    paymentLink: string,
  ): Promise<void> {
    if (!this.apiKey) return;
    await this.sendTemplate({
      to: tenantPhone,
      templateName: 'nextroof_rent_reminder',
      params: [tenantName, amount, dueDate, paymentLink],
    });
  }

  private async sendTemplate(msg: WhatsAppMessage): Promise<void> {
    try {
      await axios.post(
        `${this.baseUrl}/messages`,
        {
          recipient_type: 'individual',
          to: msg.to,
          type: 'template',
          template: {
            namespace: 'nextroof',
            name: msg.templateName,
            language: { policy: 'deterministic', code: 'en_GB' },
            components: [
              {
                type: 'body',
                parameters: msg.params.map(p => ({ type: 'text', text: p })),
              },
            ],
          },
        },
        {
          headers: {
            'D360-API-KEY': this.apiKey,
            'Content-Type': 'application/json',
          },
          timeout: 10_000,
        },
      );
    } catch (err: any) {
      this.logger.error(`WhatsApp send failed: ${err.message}`, err.response?.data);
      // Don't throw — WhatsApp is a nice-to-have, not a blocker
    }
  }
}
