import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class PaypalProvider {
  private readonly logger = new Logger(PaypalProvider.name);
  private readonly baseUrl: string;
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly webhookId: string;

  constructor(config: ConfigService) {
    this.clientId = config.getOrThrow('PAYPAL_CLIENT_ID');
    this.clientSecret = config.getOrThrow('PAYPAL_CLIENT_SECRET');
    this.webhookId = config.getOrThrow('PAYPAL_WEBHOOK_ID');
    const env = (config.get<string>('PAYPAL_ENV') ?? 'production').toLowerCase();
    this.baseUrl = env === 'sandbox' ? 'https://api-m.sandbox.paypal.com' : 'https://api-m.paypal.com';
  }

  private async getAccessToken(): Promise<string> {
    const auth = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');
    const res = await axios.post(
      `${this.baseUrl}/v1/oauth2/token`,
      new URLSearchParams({ grant_type: 'client_credentials' }),
      {
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        timeout: 10000,
      },
    );
    return res.data.access_token;
  }

  private get headers() {
    return { 'Content-Type': 'application/json' };
  }

  async createOrder(data: { reference: string; amount: number; currency: string; returnUrl: string; cancelUrl: string }) {
    const token = await this.getAccessToken();
    const res = await axios.post(
      `${this.baseUrl}/v2/checkout/orders`,
      {
        intent: 'CAPTURE',
        purchase_units: [{
          reference_id: data.reference,
          custom_id: data.reference,
          invoice_id: data.reference,
          amount: { currency_code: data.currency, value: Number(data.amount).toFixed(2) },
        }],
        application_context: {
          brand_name: 'NextRoof',
          user_action: 'PAY_NOW',
          shipping_preference: 'NO_SHIPPING',
          return_url: data.returnUrl,
          cancel_url: data.cancelUrl,
        },
      },
      { headers: { ...this.headers, Authorization: `Bearer ${token}` }, timeout: 15000 },
    );
    const order = res.data;
    const approve = order.links?.find((l: any) => l.rel === 'approve');
    return { id: order.id, status: order.status, checkoutUrl: approve?.href, reference: data.reference };
  }

  async captureOrder(orderId: string) {
    const token = await this.getAccessToken();
    const res = await axios.post(
      `${this.baseUrl}/v2/checkout/orders/${orderId}/capture`,
      {},
      { headers: { ...this.headers, Authorization: `Bearer ${token}` }, timeout: 15000 },
    );
    return res.data;
  }

  async verifyWebhook(payload: string, headers: Record<string, string>): Promise<boolean> {
    const transmissionId = headers['paypal-transmission-id'];
    const transmissionTime = headers['paypal-transmission-time'];
    const transmissionSig = headers['paypal-transmission-sig'];
    const certUrl = headers['paypal-cert-url'];
    const authAlgo = headers['paypal-auth-algo'];
    if (!transmissionId || !transmissionTime || !transmissionSig || !certUrl || !authAlgo) return false;

    let event: any;
    try { event = JSON.parse(payload); } catch { return false; }

    try {
      const token = await this.getAccessToken();
      const res = await axios.post(
        `${this.baseUrl}/v1/notifications/verify-webhook-signature`,
        {
          auth_algo: authAlgo,
          cert_url: certUrl,
          transmission_id: transmissionId,
          transmission_sig: transmissionSig,
          transmission_time: transmissionTime,
          webhook_id: this.webhookId,
          webhook_event: event,
        },
        { headers: { ...this.headers, Authorization: `Bearer ${token}` }, timeout: 10000 },
      );
      return res.data?.verification_status === 'SUCCESS';
    } catch (err: any) {
      this.logger.warn(`PayPal webhook verification failed: ${err?.message}`);
      return false;
    }
  }
}
