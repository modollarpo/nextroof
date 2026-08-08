import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface BrowserPoolConfig {
  maxBrowsers: number;
  maxPagesPerBrowser: number;
  idleTimeoutMs: number;
  navigationTimeoutMs: number;
  userAgent: string;
  viewport: { width: number; height: number };
  proxy?: {
    server: string;
    username?: string;
    password?: string;
  };
}

export interface PageTask {
  id: string;
  url: string;
  actions: PageAction[];
  extractors: DataExtractor[];
  timeout?: number;
  retries?: number;
}

export interface PageAction {
  type: 'click' | 'fill' | 'select' | 'wait' | 'screenshot' | 'scroll' | 'hover';
  selector?: string;
  value?: string;
  timeout?: number;
}

export interface DataExtractor {
  name: string;
  selector: string;
  attribute?: string;
  type?: 'text' | 'html' | 'attribute' | 'count' | 'list';
}

export interface ScrapedData {
  task: string;
  url: string;
  data: Record<string, any>;
  screenshot?: string;
  timestamp: Date;
  duration: number;
  success: boolean;
  error?: string;
}

const DEFAULT_CONFIG: BrowserPoolConfig = {
  maxBrowsers: 3,
  maxPagesPerBrowser: 10,
  idleTimeoutMs: 300000,
  navigationTimeoutMs: 30000,
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  viewport: { width: 1920, height: 1080 },
};

@Injectable()
export class PlaywrightPoolService implements OnModuleDestroy {
  private readonly logger = new Logger(PlaywrightPoolService.name);
  private browsers: any[] = [];
  private pages: Map<string, any> = new Map();
  private config: BrowserPoolConfig;
  private cleanupInterval: NodeJS.Timeout;
  private initialized = false;

  constructor(private readonly configService: ConfigService) {
    this.config = {
      ...DEFAULT_CONFIG,
      proxy: this.configService.get('PLAYWRIGHT_PROXY') ? {
        server: this.configService.get('PLAYWRIGHT_PROXY')!,
        username: this.configService.get('PLAYWRIGHT_PROXY_USER'),
        password: this.configService.get('PLAYWRIGHT_PROXY_PASS'),
      } : undefined,
    };
    this.cleanupInterval = setInterval(() => this.cleanupIdlePages(), 60000);
  }

  async onModuleDestroy() {
    clearInterval(this.cleanupInterval);
    await this.closeAll();
  }

  private async ensureInitialized() {
    if (this.initialized) return;
    try {
      // Use require to avoid TypeScript compile-time error when playwright is not installed
      this.playwright = require('playwright');
      this.logger.log('Playwright Chromium pool initialized');
      this.initialized = true;
    } catch (error) {
      this.logger.warn('Playwright not installed — run "npm install playwright" to enable web scraping');
      this.initialized = false;
    }
  }

  private playwright: any = null;

  async getBrowser(): Promise<any> {
    await this.ensureInitialized();
    if (!this.initialized || !this.playwright) throw new Error('Playwright not available — run "npm install playwright"');

    if (this.browsers.length < this.config.maxBrowsers) {
      const browser = await this.playwright.chromium.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--disable-gpu',
        ],
        proxy: this.config.proxy,
      });
      this.browsers.push(browser);
      this.logger.debug(`Browser launched (pool: ${this.browsers.length})`);
      return browser;
    }
    return this.browsers[0];
  }

  async getPage(contextId?: string): Promise<{ page: any; release: () => void }> {
    const browser = await this.getBrowser();
    const context = await browser.newContext({
      userAgent: this.config.userAgent,
      viewport: this.config.viewport,
      locale: 'en-GB',
      timezoneId: 'Europe/London',
    });
    const page = await context.newPage();
    const id = contextId || `page-${Date.now()}-${Math.random().toString(36).slice(2)}`;

    const release = async () => {
      try { await page.close(); } catch {}
      try { await context.close(); } catch {}
      this.pages.delete(id);
    };

    this.pages.set(id, { page, context, release, lastUsed: Date.now() });
    return { page, release };
  }

  async scrape(url: string, options: {
    extractors: DataExtractor[];
    actions?: PageAction[];
    waitFor?: string;
    screenshot?: boolean;
    timeout?: number;
  }): Promise<ScrapedData> {
    const start = Date.now();
    const { page, release } = await this.getPage();

    try {
      await page.setViewportSize(this.config.viewport);
      await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: options.timeout || this.config.navigationTimeoutMs,
      });

      if (options.waitFor) {
        await page.waitForSelector(options.waitFor, {
          timeout: options.timeout || this.config.navigationTimeoutMs,
        });
      }

      for (const action of (options.actions || [])) {
        await this.executeAction(page, action);
      }

      const data: Record<string, any> = {};
      for (const extractor of options.extractors) {
        data[extractor.name] = await this.extractData(page, extractor);
      }

      let screenshot: string | undefined;
      if (options.screenshot) {
        const buf = await page.screenshot({ fullPage: false });
        screenshot = buf.toString('base64');
      }

      return {
        task: 'scrape',
        url,
        data,
        screenshot,
        timestamp: new Date(),
        duration: Date.now() - start,
        success: true,
      };
    } catch (error: any) {
      return {
        task: 'scrape',
        url,
        data: {},
        timestamp: new Date(),
        duration: Date.now() - start,
        success: false,
        error: error.message,
      };
    } finally {
      await release();
    }
  }

  private async executeAction(page: any, action: PageAction): Promise<void> {
    const timeout = action.timeout || 10000;
    switch (action.type) {
      case 'click':
        await page.click(action.selector!, { timeout });
        break;
      case 'fill':
        await page.fill(action.selector!, action.value || '', { timeout });
        break;
      case 'select':
        await page.selectOption(action.selector!, action.value || '', { timeout });
        break;
      case 'wait':
        await page.waitForSelector(action.selector!, { timeout });
        break;
      case 'screenshot':
        break;
      case 'scroll':
        await page.evaluate(() => window.scrollBy(0, 500));
        break;
      case 'hover':
        await page.hover(action.selector!, { timeout });
        break;
    }
  }

  private async extractData(page: any, extractor: DataExtractor): Promise<any> {
    try {
      const element = await page.$(extractor.selector);
      if (!element) return null;

      switch (extractor.type) {
        case 'text':
          return await element.textContent();
        case 'html':
          return await element.innerHTML();
        case 'attribute':
          return await element.getAttribute(extractor.attribute || 'href');
        case 'count':
          return await page.$$eval(extractor.selector, (els: any[]) => els.length);
        case 'list':
          return await page.$$eval(extractor.selector, (els: any[]) =>
            els.map((el: any) => el.textContent?.trim())
          );
        default:
          return await element.textContent();
      }
    } catch {
      return null;
    }
  }

  private async cleanupIdlePages(): Promise<void> {
    const now = Date.now();
    for (const [id, entry] of this.pages) {
      if (now - entry.lastUsed > this.config.idleTimeoutMs) {
        await entry.release();
      }
    }
  }

  private async closeAll(): Promise<void> {
    for (const [, entry] of this.pages) {
      try { await entry.release(); } catch {}
    }
    for (const browser of this.browsers) {
      try { await browser.close(); } catch {}
    }
    this.browsers = [];
    this.pages.clear();
    this.logger.log('Playwright pool shut down');
  }
}
