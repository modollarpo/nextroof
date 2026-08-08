import {
  ExceptionFilter, Catch, ArgumentsHost, HttpException,
  HttpStatus, Logger, NestInterceptor, ExecutionContext,
  CallHandler, Injectable,
} from '@nestjs/common';
import { Observable, map, tap } from 'rxjs';
import { Request, Response } from 'express';
import { v4 as uuid } from 'uuid';

// ── Global HTTP Exception Filter ──────────────────────────────
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let error = 'InternalServerError';
    let details: any = undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const resp = exception.getResponse();
      if (typeof resp === 'object' && resp !== null) {
        message = (resp as any).message ?? exception.message;
        error   = (resp as any).error ?? exception.name;
        details = (resp as any).details;
      } else {
        message = String(resp);
        error   = exception.name;
      }
    } else if (exception instanceof Error) {
      this.logger.error(`Unhandled error: ${exception.message}`, exception.stack);
    }

    // Don't expose internal errors in production
    if (status === 500 && process.env.NODE_ENV === 'production') {
      message = 'An unexpected error occurred';
    }

    const body = {
      statusCode: status,
      error,
      message: Array.isArray(message) ? message : message,
      ...(details ? { details } : {}),
      path: request.url,
      requestId: (request as any).id ?? uuid(),
      timestamp: new Date().toISOString(),
    };

    if (status >= 500) {
      this.logger.error(`${request.method} ${request.url} → ${status}`, JSON.stringify(body));
    }

    response.status(status).json(body);
  }
}

// ── Request Logging Interceptor ───────────────────────────────
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest<Request>();
    const { method, url } = req;
    const start = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          const ms = Date.now() - start;
          const status = context.switchToHttp().getResponse<Response>().statusCode;
          this.logger.log(`${method} ${url} ${status} +${ms}ms`);
        },
        error: (err) => {
          const ms = Date.now() - start;
          this.logger.warn(`${method} ${url} ERROR +${ms}ms — ${err.message}`);
        },
      }),
    );
  }
}

// ── Response Transform Interceptor ────────────────────────────
// Wraps all successful responses in a consistent envelope
@Injectable()
export class TransformInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(
      map((data) => {
        // Don't double-wrap already-paginated responses
        if (data && typeof data === 'object' && 'results' in data && 'total' in data) {
          return data;
        }
        return data;
      }),
    );
  }
}
