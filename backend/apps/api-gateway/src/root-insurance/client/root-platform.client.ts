import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { RootInsuranceConfig } from '../config/root-insurance.config';

interface RootApiResponse<T> {
  data: T;
  status: number;
}

@Injectable()
export class RootPlatformClient {
  private readonly logger = new Logger(RootPlatformClient.name);

  constructor(private config: RootInsuranceConfig) {}

  private get authHeader(): string {
    return 'Basic ' + Buffer.from(this.config.apiKey + ':').toString('base64');
  }

  private get headers(): Record<string, string> {
    return {
      'Authorization': this.authHeader,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
  }

  async request<T>(method: string, path: string, body?: any): Promise<T> {
    const url = `${this.config.baseUrl}${path}`;
    this.logger.log(`Root API ${method} ${url}`);

    const opts: RequestInit = {
      method,
      headers: this.headers,
    };

    if (body && method !== 'GET') {
      opts.body = JSON.stringify(body);
    }

    try {
      const res = await fetch(url, opts);
      const text = await res.text();
      let data: any;
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }

      if (!res.ok) {
        this.logger.error(`Root API error ${res.status}: ${JSON.stringify(data)}`);
        throw new HttpException(
          { message: `Root API error: ${res.status}`, details: data },
          res.status >= 400 && res.status < 500 ? res.status : HttpStatus.BAD_GATEWAY,
        );
      }

      return data as T;
    } catch (err: any) {
      if (err instanceof HttpException) throw err;
      this.logger.error(`Root API request failed: ${err.message}`);
      throw new HttpException(
        { message: 'Root Platform API unavailable', details: err.message },
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  async get<T>(path: string): Promise<T> {
    return this.request<T>('GET', path);
  }

  async post<T>(path: string, body?: any): Promise<T> {
    return this.request<T>('POST', path, body);
  }

  async put<T>(path: string, body?: any): Promise<T> {
    return this.request<T>('PUT', path, body);
  }

  async patch<T>(path: string, body?: any): Promise<T> {
    return this.request<T>('PATCH', path, body);
  }
}
