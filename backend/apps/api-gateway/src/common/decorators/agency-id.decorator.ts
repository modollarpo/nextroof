import { createParamDecorator, ExecutionContext } from '@nestjs/common';
export const AgencyId = createParamDecorator((_: unknown, ctx: ExecutionContext): string => {
  return ctx.switchToHttp().getRequest().user?.agencyId ?? '';
});
