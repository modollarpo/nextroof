export interface StorageUploadOptions {
  contentType?: string;
  metadata?:    Record<string, string>;
  public?:      boolean;
  ttlSeconds?:  number;
}

export interface StorageObject {
  key:         string;
  url:         string;
  signedUrl?:  string;
  size?:       number;
  contentType?: string;
  metadata?:   Record<string, string>;
  createdAt?:  Date;
}

export abstract class StorageService {
  abstract readonly provider: 'azure' | 'local';

  abstract upload(
    bucket:  string,
    key:     string,
    body:    Buffer | NodeJS.ReadableStream,
    options?: StorageUploadOptions,
  ): Promise<StorageObject>;

  abstract signedUrl(
    bucket:     string,
    key:        string,
    expiresIn?: number,
  ): Promise<string>;

  abstract download(bucket: string, key: string): Promise<Buffer>;

  abstract delete(bucket: string, key: string): Promise<void>;

  abstract list(bucket: string, prefix?: string): Promise<StorageObject[]>;

  abstract exists(bucket: string, key: string): Promise<boolean>;

  abstract copy(srcBucket: string, srcKey: string, dstBucket: string, dstKey: string): Promise<void>;

  abstract healthCheck(bucket: string): Promise<{ reachable: boolean; latencyMs: number }>;
}
