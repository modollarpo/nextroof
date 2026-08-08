import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class PaystackProvider {
  private readonly logger = new Logger(PaystackProvider.name);
  private readonly baseUrl = 'https://api.paystack.co';
  private readonly secretKey: string;

  constructor(config: ConfigService) {
    this.secretKey = config.getOrThrow('PAYSTACK_SECRET_KEY');
  }

  private get headers() {
    return { Authorization: `Bearer ${this.secretKey}`, 'Content-Type': 'application/json' };
  }

  async initializeTransaction(data: { email: string; amount: number; currency?: string; reference?: string; metadata?: any }) {
    const res = await axios.post(`${this.baseUrl}/transaction/initialize`, {
      email: data.email, amount: data.amount * 100, // kobo
      currency: data.currency ?? 'NGN',
      reference: data.reference ?? `NR-${Date.now()}`,
      metadata: data.metadata,
    }, { headers: this.headers });
    return res.data.data;
  }

  async verifyTransaction(reference: string) {
    const res = await axios.get(`${this.baseUrl}/transaction/verify/${reference}`, { headers: this.headers });
    return res.data.data;
  }

  async createTransferRecipient(data: { name: string; accountNumber: string; bankCode: string; currency?: string }) {
    const res = await axios.post(`${this.baseUrl}/transferrecipient`, {
      type: 'nuban', name: data.name, account_number: data.accountNumber,
      bank_code: data.bankCode, currency: data.currency ?? 'NGN',
    }, { headers: this.headers });
    return res.data.data;
  }

  async initiateTransfer(data: { amount: number; recipient: string; reason?: string; reference?: string }) {
    const res = await axios.post(`${this.baseUrl}/transfer`, {
      source: 'balance', amount: data.amount * 100,
      recipient: data.recipient, reason: data.reason,
      reference: data.reference ?? `NR-T-${Date.now()}`,
    }, { headers: this.headers });
    return res.data.data;
  }

  async createCustomer(data: { email: string; firstName: string; lastName: string; phone?: string }) {
    const res = await axios.post(`${this.baseUrl}/customer`, {
      email: data.email, first_name: data.firstName, last_name: data.lastName, phone: data.phone,
    }, { headers: this.headers });
    return res.data.data;
  }

  verifyWebhook(payload: string, signature: string): boolean {
    const crypto = require('crypto');
    const hash = crypto.createHmac('sha512', this.secretKey).update(payload).digest('hex');
    return hash === signature;
  }
}
