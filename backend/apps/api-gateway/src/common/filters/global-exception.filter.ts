import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus, Logger } from '@nestjs/common';
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse();
    const req = ctx.getRequest();
    // A guard may already have written the response (e.g. an OAuth failure
    // redirect). Don't attempt to send a second one.
    if (res.headersSent) return;
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: any = 'Internal server error';
    let error = 'InternalServerError';
    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const r = exception.getResponse() as any;
      message = r.message ?? exception.message;
      error = r.error ?? exception.name;
    } else if (exception instanceof Error) {
      this.logger.error(exception.message, exception.stack);
    }
    res.status(status).json({ statusCode: status, error, message, path: req.url, timestamp: new Date().toISOString() });
  }
}
