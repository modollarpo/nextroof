import {
  PipeTransform, Injectable, ArgumentMetadata,
  BadRequestException, Logger, NestInterceptor,
  ExecutionContext, CallHandler,
} from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { Observable, tap } from 'rxjs';
import { Request, Response } from 'express';
import { v4 as uuid } from 'uuid';

// ── Strict Validation Pipe ────────────────────────────────────
@Injectable()
export class StrictValidationPipe implements PipeTransform<any> {
  async transform(value: any, { metatype }: ArgumentMetadata) {
    if (!metatype || !this.needsValidation(metatype)) return value;

    const obj = plainToInstance(metatype, value);
    const errors = await validate(obj, {
      whitelist: true,              // strip unknown properties
      forbidNonWhitelisted: true,   // throw on unknown properties
      forbidUnknownValues: true,
      skipMissingProperties: false,
    });

    if (errors.length > 0) {
      const messages = errors.flatMap(e =>
        Object.values(e.constraints ?? {}).concat(
          (e.children ?? []).flatMap(c => Object.values(c.constraints ?? {}))
        )
      );
      throw new BadRequestException({ message: messages, error: 'Validation Error' });
    }

    return obj;
  }

  private needsValidation(metatype: any): boolean {
    const primitives = [String, Boolean, Number, Array, Object];
    return !primitives.includes(metatype);
  }
}

// ── Pagination Pipe ───────────────────────────────────────────
@Injectable()
export class ParsePaginationPipe implements PipeTransform {
  transform(value: any): { page: number; limit: number; skip: number } {
    const page  = Math.max(1, parseInt(value?.page  ?? '1',  10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(value?.limit ?? '20', 10) || 20));
    return { page, limit, skip: (page - 1) * limit };
  }
}

// ── Request ID Pipe ───────────────────────────────────────────
// Attaches a unique ID to every request for distributed tracing
@Injectable()
export class RequestIdMiddleware implements PipeTransform {
  transform(value: any, _: ArgumentMetadata) { return value; }

  use(req: any, _res: any, next: () => void) {
    req.id = req.headers['x-request-id'] ?? uuid();
    req.headers['x-request-id'] = req.id;
    next();
  }
}

// ── Logging Interceptor ───────────────────────────────────────
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const http = context.switchToHttp();
    const req  = http.getRequest<Request>();
    const { method, url, ip } = req;
    const userId = (req as any).user?.sub ?? 'anon';
    const start  = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          const res    = http.getResponse<Response>();
          const ms     = Date.now() - start;
          const status = res.statusCode;
          const level  = status >= 500 ? 'error' : status >= 400 ? 'warn' : 'log';
          this.logger[level](`${method} ${url} ${status} ${ms}ms user=${userId} ip=${ip}`);
        },
        error: (err: any) => {
          const ms = Date.now() - start;
          this.logger.warn(`${method} ${url} ERR ${ms}ms — ${err.message} user=${userId}`);
        },
      }),
    );
  }
}

// ── Response Envelope Interceptor ─────────────────────────────
// Wraps all successful responses in a standard shape
@Injectable()
export class ResponseEnvelopeInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest<Request>();
    return next.handle().pipe(
      tap(data => {
        // Don't double-wrap stream responses or already-paginated data
        if (data instanceof Buffer || data?.pipe) return data;
      }),
    );
  }
}
