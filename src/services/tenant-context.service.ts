import { Injectable, ExecutionContext } from '@nestjs/common';

/**
 * 租户上下文服务。
 *
 * 用于从请求上下文中提取当前租户信息。
 * 租户信息通常来自 JWT token 中的 tenantId 字段，由 JwtStrategy 注入到 request.user 中。
 */
@Injectable()
export class TenantContextService {
  /**
   * 从执行上下文中获取当前租户 ID。
   *
   * @param context - NestJS 执行上下文
   * @returns 当前租户 ID，如果无法获取则返回默认租户 ID
   */
  getTenantId(context?: ExecutionContext): string {
    if (!context) {
      return 'tenant_default';
    }

    const request = context.switchToHttp().getRequest();
    const user = request?.user;

    // 从 request.user 中提取 tenantId
    if (user && typeof user === 'object' && 'tenantId' in user) {
      return user.tenantId as string;
    }

    // 如果无法获取，返回默认租户
    return 'tenant_default';
  }

  /**
   * 从请求对象中获取当前租户 ID。
   *
   * @param request - HTTP 请求对象
   * @returns 当前租户 ID，如果无法获取则返回默认租户 ID
   */
  getTenantIdFromRequest(request: any): string {
    const user = request?.user;

    if (user && typeof user === 'object' && 'tenantId' in user) {
      return user.tenantId as string;
    }

    return 'tenant_default';
  }
}

