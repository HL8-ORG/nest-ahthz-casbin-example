import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserService } from './user.service';
import { JwtPayload, User } from '../interfaces';

/**
 * 认证相关业务逻辑服务。
 *
 * 负责用户登录、注册以及 JWT 校验等功能。
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly userSrv: UserService,
    private readonly jwtSrv: JwtService,
  ) {}

  /**
   * 根据 JWT 负载中的用户 ID 获取完整用户信息。
   *
   * @param payload - JWT 中解析出的负载数据
   * @returns 对应的用户对象
   */
  async validateJwt(payload: JwtPayload): Promise<User | null> {
    // 使用 payload 中的 tenantId 来查找用户，确保租户隔离
    return await this.userSrv.findById(payload.id, payload.tenantId);
  }

  /**
   * 用户登录。
   *
   * - 校验用户名与密码；
   * - 若凭证错误则抛出 `UnauthorizedException`；
   * - 登录成功则签发访问令牌，令牌中包含用户的 tenantId。
   *
   * @param username - 用户名
   * @param password - 明文密码
   * @param tenantId - 租户 ID，如果未提供则使用默认租户
   * @returns 包含 `userId` 与 `accessToken` 的对象
   */
  async login(
    username: string,
    password: string,
    tenantId?: string,
  ) {
    const targetTenantId = tenantId || 'tenant_default';
    const user = await this.userSrv.verifyCredentials(
      username,
      password,
      targetTenantId,
    );

    if (!user) {
      throw new UnauthorizedException('username or password incorrect!');
    }

    // 从数据库获取完整的用户实体以获取 tenantId
    const userEntity = await this.userSrv.findEntityById(
      user.id,
      targetTenantId,
    );
    if (!userEntity) {
      throw new UnauthorizedException('User not found');
    }

    const payload: JwtPayload = {
      id: user.id,
      username: user.username,
      tenantId: userEntity.tenantId || targetTenantId,
    };

    const token = this.jwtSrv.sign(payload);
    return {
      userId: user.id,
      accessToken: token,
    };
  }

  /**
   * 用户注册。
   *
   * @param user - 用户数据
   * @returns 注册结果
   */
  async register(user: User) {
    await this.userSrv.addUser(user);
  }
}
