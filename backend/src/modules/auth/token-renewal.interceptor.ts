import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, switchMap } from 'rxjs';
import { Response } from 'express';
import { AuthService } from './auth.service';

@Injectable()
export class TokenRenewalInterceptor implements NestInterceptor {
  constructor(private readonly authService: AuthService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse<Response>();

    return next.handle().pipe(
      switchMap(async (data) => {
        if (req.user?.sub && req.user?.email && res.statusCode < 400) {
          const path = (req as any).originalUrl || req.url || '';
          if (!path.includes('/auth/')) {
            const token = await this.authService.issueAccessToken({
              sub: req.user.sub,
              email: req.user.email,
            });
            res.setHeader('X-New-Access-Token', token);
          }
        }
        return data;
      }),
    );
  }
}
