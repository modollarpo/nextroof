import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  BlobServiceClient,
  StorageSharedKeyCredential,
  BlobSASPermissions,
  generateBlobSASQueryParameters,
  SASProtocol,
} from '@azure/storage-blob';
import { StorageService, StorageObject, StorageUploadOptions } from './storage.interface';

@Injectable()
export class AzureBlobStorageService extends StorageService {
  readonly provider = 'azure' as const;
  private readonly logger = new Logger(AzureBlobStorageService.name);
  private readonly client: BlobServiceClient;
  private readonly accountName: string;
  private readonly accountKey: string;

  constructor(private readonly config: ConfigService) {
    super();
    this.accountName = config.getOrThrow('AZURE_STORAGE_ACCOUNT_NAME');
    this.accountKey  = config.getOrThrow('AZURE_STORAGE_ACCOUNT_KEY');

    // Support both connection string and account key auth
    const connStr = config.get<string>('AZURE_STORAGE_CONNECTION_STRING');
    this.client = connStr
      ? BlobServiceClient.fromConnectionString(connStr)
      : new BlobServiceClient(
          `https://${this.accountName}.blob.core.windows.net`,
          new StorageSharedKeyCredential(this.accountName, this.accountKey),
        );
  }

  // Azure "bucket" = Container
  private container(bucket: string) {
    return this.client.getContainerClient(bucket);
  }

  async upload(bucket: string, key: string, body: Buffer | NodeJS.ReadableStream, options?: StorageUploadOptions): Promise<StorageObject> {
    const t0          = Date.now();
    const container   = this.container(bucket);
    // Idempotently create the container so uploads to new buckets (e.g. property
    // videos) succeed without a manual provisioning step.
    await container.createIfNotExists().catch(() => {});
    const blobClient  = container.getBlockBlobClient(key);
    const contentType = options?.contentType ?? 'application/octet-stream';
    const headers     = { blobContentType: contentType };
    const meta        = options?.metadata ?? {};

    if (Buffer.isBuffer(body)) {
      await blobClient.uploadData(body, { blobHTTPHeaders: headers, metadata: meta });
    } else {
      const chunks: Buffer[] = [];
      for await (const chunk of body) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      const buf = Buffer.concat(chunks);
      await blobClient.uploadData(buf, { blobHTTPHeaders: headers, metadata: meta });
    }

    if (options?.public) {
      // Container must have public blob access enabled
      await container.setAccessPolicy('blob');
    }

    const url = options?.public
      ? blobClient.url
      : await this.signedUrl(bucket, key, options?.ttlSeconds);

    this.logger.debug(`Azure Blob upload ${bucket}/${key} in ${Date.now() - t0}ms`);
    return { key, url, contentType };
  }

  async signedUrl(bucket: string, key: string, expiresIn = 3600): Promise<string> {
    const credential  = new StorageSharedKeyCredential(this.accountName, this.accountKey);
    const startsOn    = new Date();
    const expiresOn   = new Date(Date.now() + expiresIn * 1000);

    const sas = generateBlobSASQueryParameters(
      {
        containerName: bucket,
        blobName:      key,
        permissions:   BlobSASPermissions.parse('r'),
        protocol:      SASProtocol.Https,
        startsOn,
        expiresOn,
      },
      credential,
    ).toString();

    return `https://${this.accountName}.blob.core.windows.net/${bucket}/${key}?${sas}`;
  }

  async download(bucket: string, key: string): Promise<Buffer> {
    const blobClient = this.container(bucket).getBlockBlobClient(key);
    const downloaded = await blobClient.downloadToBuffer();
    return downloaded;
  }

  async delete(bucket: string, key: string): Promise<void> {
    await this.container(bucket).getBlockBlobClient(key).deleteIfExists();
  }

  async list(bucket: string, prefix?: string): Promise<StorageObject[]> {
    const results: StorageObject[] = [];
    const container = this.container(bucket);
    for await (const blob of container.listBlobsFlat({ prefix })) {
      results.push({
        key:         blob.name,
        url:         `https://${this.accountName}.blob.core.windows.net/${bucket}/${blob.name}`,
        size:        blob.properties.contentLength,
        contentType: blob.properties.contentType,
        createdAt:   blob.properties.createdOn,
      });
    }
    return results;
  }

  async exists(bucket: string, key: string): Promise<boolean> {
    return this.container(bucket).getBlockBlobClient(key).exists();
  }

  async copy(srcBucket: string, srcKey: string, dstBucket: string, dstKey: string): Promise<void> {
    const src = this.container(srcBucket).getBlockBlobClient(srcKey);
    const dst = this.container(dstBucket).getBlockBlobClient(dstKey);
    const op  = await dst.beginCopyFromURL(src.url);
    await op.pollUntilDone();
  }

  async healthCheck(bucket: string): Promise<{ reachable: boolean; latencyMs: number }> {
    const t0 = Date.now();
    try {
      await this.container(bucket).exists();
      return { reachable: true, latencyMs: Date.now() - t0 };
    } catch {
      return { reachable: false, latencyMs: Date.now() - t0 };
    }
  }
}
