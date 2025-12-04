import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from './config.service';
import { AuthService } from './auth.service';
import { JwtPayload } from '../interfaces';

/**
 * JWT 策略。
 *
 * 集成 Passport，用于从请求头中解析并验证 JWT。
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  private readonly logger = new Logger(JwtStrategy.name);

  constructor(
    private readonly authSrv: AuthService,
    private readonly configService: ConfigService,
  ) {
    // 自定义 token 提取函数，添加日志
    const extractToken = (req: any) => {
      const authHeader = req.headers?.authorization;
      this.logger.debug(`Extracting token from header: ${authHeader ? 'Present' : 'Missing'}`);
      
      if (!authHeader) {
        return null;
      }

      // 支持 "Bearer <token>" 格式
      const parts = authHeader.split(' ');
      if (parts.length !== 2 || parts[0] !== 'Bearer') {
        this.logger.warn(`Invalid Authorization header format: ${authHeader.substring(0, 20)}...`);
        return null;
      }

      const token = parts[1];
      this.logger.debug(`Token extracted: ${token.substring(0, 20)}...`);
      return token;
    };

    super({
      jwtFromRequest: extractToken,
      secretOrKey: configService.jwtSecret,
      ignoreExpiration: false,
      issuer: 'nest-authz-example',
      audience: 'nest-authz-users',
    });
    
    this.logger.debug('JWT Strategy initialized');
  }

  /**
   * 验证解析出的 JWT 负载。
   *
   * @param payload - JWT 中的负载数据
   * @returns 验证通过后的用户对象
   *
   * @throws UnauthorizedException 当用户不存在或无效时抛出
   */
  async validate(payload: JwtPayload) {
    this.logger.debug(`Validating JWT payload: ${JSON.stringify(payload)}`);

    if (!payload || !payload.id || !payload.tenantId) {
      this.logger.warn('Invalid token payload: missing id or tenantId');
      throw new UnauthorizedException('Invalid token payload');
    }

    const user = await this.authSrv.validateJwt(payload);

    if (!user) {
      this.logger.warn(`User not found with id: ${payload.id}`);
      throw new UnauthorizedException(
        `User not found with id: ${payload.id}`,
      );
    }

    this.logger.debug(
      `User validated successfully: ${user.username} in tenant ${payload.tenantId}`,
    );
    // 将租户信息一并附加到返回的用户对象上，供后续上下文使用
    return {
      ...user,
      tenantId: payload.tenantId,
    };
  }
}
