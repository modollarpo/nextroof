import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StorageService, StorageObject, StorageUploadOptions } from './storage.interface';
import * as fs from 'fs/promises';
import * as path from 'path';
import { createReadStream } from 'fs';
import { Readable } from 'stream';

@Injectable()
export class LocalStorageService extends StorageService {
  readonly provider = 'azure' as const;
  private readonly logger = new Logger(LocalStorageService.name);
  private readonly uploadDir: string;
  private readonly baseUrl: string;

  constructor(private readonly config: ConfigService) {
    super();
    this.uploadDir = config.get('LOCAL_STORAGE_DIR', '/tmp/nextroof-uploads');
    this.baseUrl = config.get('STORAGE_PUBLIC_BASE_URL', 'http://localhost:3000/uploads');
    this.ensureDir(this.uploadDir);
  }

  private async ensureDir(dir: string) {
    await fs.mkdir(dir, { recursive: true });
  }

  private filePath(bucket: string, key: string): string {
    return path.join(this.uploadDir, bucket, key);
  }

  async upload(bucket: string, key: string, body: Buffer | NodeJS.ReadableStream, options?: StorageUploadOptions): Promise<StorageObject> {
    const t0 = Date.now();
    const filePath = this.filePath(bucket, key);
    await this.ensureDir(path.dirname(filePath));

    if (Buffer.isBuffer(body)) {
      await fs.writeFile(filePath, body);
    } else {
      const chunks: Buffer[] = [];
      for await (const chunk of body) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      await fs.writeFile(filePath, Buffer.concat(chunks));
    }

    const stat = await fs.stat(filePath);
    const url = `${this.baseUrl.replace(/\/+$/, '')}/${bucket}/${key}`;

    this.logger.debug(`Local upload ${bucket}/${key} (${stat.size} bytes) in ${Date.now() - t0}ms`);
    return { key, url, contentType: options?.contentType, size: stat.size };
  }

  async signedUrl(bucket: string, key: string, expiresIn = 3600): Promise<string> {
    return `${this.baseUrl.replace(/\/+$/, '')}/${bucket}/${key}`;
  }

  async download(bucket: string, key: string): Promise<Buffer> {
    return fs.readFile(this.filePath(bucket, key));
  }

  async delete(bucket: string, key: string): Promise<void> {
    const fp = this.filePath(bucket, key);
    await fs.unlink(fp).catch(() => {});
  }

  async list(bucket: string, prefix?: string): Promise<StorageObject[]> {
    const dir = path.join(this.uploadDir, bucket, prefix ?? '');
    const results: StorageObject[] = [];
    try {
      const entries = await fs.readdir(dir, { recursive: true });
      for (const entry of entries) {
        const fp = path.join(dir, String(entry));
        const stat = await fs.stat(fp).catch(() => null);
        if (stat?.isFile()) {
          const rel = path.relative(path.join(this.uploadDir, bucket), fp);
          results.push({
            key: rel,
            url: `${this.baseUrl.replace(/\/+$/, '')}/${bucket}/${rel}`,
            size: stat.size,
          });
        }
      }
    } catch {}
    return results;
  }

  async exists(bucket: string, key: string): Promise<boolean> {
    try {
      await fs.access(this.filePath(bucket, key));
      return true;
    } catch {
      return false;
    }
  }

  async copy(srcBucket: string, srcKey: string, dstBucket: string, dstKey: string): Promise<void> {
    const dstPath = this.filePath(dstBucket, dstKey);
    await this.ensureDir(path.dirname(dstPath));
    await fs.copyFile(this.filePath(srcBucket, srcKey), dstPath);
  }

  async healthCheck(bucket: string): Promise<{ reachable: boolean; latencyMs: number }> {
    const t0 = Date.now();
    try {
      await this.ensureDir(path.join(this.uploadDir, bucket));
      return { reachable: true, latencyMs: Date.now() - t0 };
    } catch {
      return { reachable: false, latencyMs: Date.now() - t0 };
    }
  }
}
