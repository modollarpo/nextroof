import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class FlutterwaveProvider {
  private readonly logger = new Logger(FlutterwaveProvider.name);
  private readonly baseUrl = 'https://api.flutterwave.com/v3';
  private readonly secretKey: string;
  private readonly publicKey: string;

  constructor(config: ConfigService) {
    this.secretKey = config.getOrThrow('FLUTTERWAVE_SECRET_KEY');
    this.publicKey = config.getOrThrow('FLUTTERWAVE_PUBLIC_KEY');
  }

  private get headers() {
    return { Authorization: `Bearer ${this.secretKey}`, 'Content-Type': 'application/json' };
  }

  async initiatePayment(data: { txRef: string; amount: number; currency: string; email: string; name: string; redirectUrl: string; meta?: any }) {
    const res = await axios.post(`${this.baseUrl}/payments`, {
      tx_ref: data.txRef, amount: data.amount, currency: data.currency,
      redirect_url: data.redirectUrl,
      customer: { email: data.email, name: data.name },
      meta: data.meta,
    }, { headers: this.headers });
    return res.data.data;
  }

  async verifyTransaction(id: string) {
    const res = await axios.get(`${this.baseUrl}/transactions/${id}/verify`, { headers: this.headers });
    return res.data.data;
  }

  async initiateDiasporaTransfer(data: { amount: number; sourceCurrency: string; destCurrency: string; accountNumber: string; bankCode: string; beneficiaryName: string; reference: string }) {
    const res = await axios.post(`${this.baseUrl}/transfers`, {
      account_bank: data.bankCode, account_number: data.accountNumber,
      amount: data.amount, narration: `NextRoof diaspora transfer`,
      currency: data.destCurrency, reference: data.reference,
      beneficiary_name: data.beneficiaryName,
      debit_currency: data.sourceCurrency,
    }, { headers: this.headers });
    return res.data.data;
  }

  async getTransferRate(sourceCurrency: string, destCurrency: string, amount: number) {
    const res = await axios.get(
      `${this.baseUrl}/transfers/rates?amount=${amount}&source_currency=${sourceCurrency}&destination_currency=${destCurrency}`,
      { headers: this.headers }
    );
    return res.data.data;
  }

  verifyWebhook(payload: string, signature: string): boolean {
    const crypto = require('crypto');
    const hash = crypto.createHmac('sha256', this.secretKey).update(payload).digest('hex');
    return hash === signature;
  }
}
