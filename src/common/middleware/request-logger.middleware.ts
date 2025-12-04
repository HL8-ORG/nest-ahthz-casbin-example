import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { FastifyRequest, FastifyReply } from 'fastify';

/**
 * 请求日志中间件
 * 
 * 用于记录请求信息，特别是 Authorization header，便于调试认证问题
 */
@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('RequestLogger');

  use(req: FastifyRequest['raw'], res: FastifyReply['raw'], next: () => void) {
    // 只记录需要认证的路径
    if (req.url?.startsWith('/users') || req.url?.startsWith('/roles')) {
      const authHeader = req.headers.authorization;
      this.logger.debug(
        `${req.method} ${req.url} - Authorization: ${authHeader ? 'Present' : 'Missing'}`,
      );
      if (authHeader) {
        // 只记录 token 的前20个字符，避免泄露完整 token
        const tokenPreview = authHeader.substring(0, 30) + '...';
        this.logger.debug(`Token preview: ${tokenPreview}`);
      }
    }
    next();
  }
}

