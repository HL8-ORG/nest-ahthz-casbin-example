import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/core';
import { User as UserEntity } from '../entities/user.entity';
import { User, CoreRBACUser } from '../interfaces';
import { AuthZRBACService } from '../nest-authz';
import { PasswordService } from './password.service';
import { TenantContextService } from './tenant-context.service';
import { DEFAULT_TENANT_ID } from '../constants/tenant.constant';

/**
 * 用户相关业务逻辑服务。
 *
 * 实现 `CoreRBACUser` 接口，封装用户的增删查、角色查询及权限查询等操作。
 */
@Injectable()
export class UserService implements CoreRBACUser {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: EntityRepository<UserEntity>,
    private readonly em: EntityManager,
    private readonly authzSrv: AuthZRBACService,
    private readonly passwordService: PasswordService,
    private readonly tenantContext: TenantContextService,
  ) {}

  /**
   * 新增用户。
   *
   * - 会先检查用户名是否已存在（在同一租户内）；
   * - 若存在则抛出 `BadRequestException`；
   * - 否则将用户保存到数据库。
   *
   * @param user - 待新增的用户对象
   * @param tenantId - 租户 ID，如果未提供则使用默认租户
   */
  async addUser(user: User, tenantId?: string) {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const existingUser = await this.userRepository.findOne({
      username: user.username,
      tenantId: targetTenantId,
    });

    if (existingUser) {
      throw new BadRequestException(
        `The user ${user.username} already exists.`,
      );
    }

    // 加密密码
    const hashedPassword = await this.passwordService.hashPassword(
      user.password,
    );

    const newUser = this.userRepository.create({
      username: user.username,
      password: hashedPassword,
      isActive: true,
      tenantId: targetTenantId,
    } as Partial<UserEntity>);

    await this.em.persistAndFlush(newUser);
    return newUser;
  }

  /**
   * 删除指定用户名的用户。
   *
   * - 若用户不存在则抛出 `NotFoundException`；
   * - 从数据库移除用户；
   * - 同时调用 `AuthZRBACService` 从授权系统中删除用户。
   *
   * @param username - 要删除的用户名
   * @param tenantId - 租户 ID，如果未提供则使用默认租户
   * @returns 授权系统删除结果
   */
  async deleteUser(username: string, tenantId?: string) {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const user = await this.userRepository.findOne({
      username,
      tenantId: targetTenantId,
    });

    if (!user) {
      throw new NotFoundException(`The user ${username} not found.`);
    }

    await this.em.removeAndFlush(user);
    return await this.authzSrv.deleteUser(username);
  }

  /**
   * 查询用户被分配的所有角色名称。
   *
   * @param username - 用户名
   * @param tenantId - 租户 ID，如果未提供则使用默认租户
   * @returns 角色名称数组
   *
   * @throws NotFoundException 当用户不存在时抛出
   */
  async assignedRoles(username: string, tenantId?: string): Promise<string[]> {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const user = await this.userRepository.findOne(
      { username, tenantId: targetTenantId },
      { populate: ['roles'] },
    );

    if (!user) {
      throw new NotFoundException(`The user ${username} not found.`);
    }

    // 从数据库角色获取（需要过滤同一租户的角色）
    await user.roles.loadItems();
    const dbRoles = user.roles
      .getItems()
      .filter((role) => role.tenantId === targetTenantId)
      .map((role) => role.name);

    // 从Casbin获取隐式角色（需要传入 domain）
    const casbinRoles = await this.authzSrv.getImplicitRolesForUser(
      username,
      targetTenantId,
    );

    // 合并并去重
    return [...new Set([...dbRoles, ...casbinRoles])];
  }

  /**
   * 查询用户通过角色所拥有的所有权限。
   *
   * @param username - 用户名
   * @param tenantId - 租户 ID，如果未提供则使用默认租户
   * @returns 权限集合，通常为二维数组 `[subject, object, action]`
   *
   * @throws NotFoundException 当用户不存在时抛出
   */
  async userPermissions(
    username: string,
    tenantId?: string,
  ): Promise<string[][]> {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const user = await this.userRepository.findOne({
      username,
      tenantId: targetTenantId,
    });

    if (!user) {
      throw new NotFoundException(`The user ${username} not found.`);
    }

    return this.authzSrv.getImplicitPermissionsForUser(
      username,
      targetTenantId,
    );
  }

  /**
   * 判断指定用户名的用户是否存在。
   *
   * @param username - 用户名
   * @param tenantId - 租户 ID，如果未提供则使用默认租户
   * @returns 存在则为 `true`，否则为 `false`
   */
  async exists(username: string, tenantId?: string): Promise<boolean> {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const count = await this.userRepository.count({
      username,
      tenantId: targetTenantId,
    });
    return count > 0;
  }

  /**
   * 获取所有用户列表。
   *
   * @param tenantId - 租户 ID，如果未提供则使用默认租户
   * @returns 所有用户数组
   */
  async findAll(tenantId?: string): Promise<User[]> {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const users = await this.userRepository.find(
      { tenantId: targetTenantId },
      {
        populate: ['roles'],
        fields: [
          'id',
          'username',
          'email',
          'fullName',
          'isActive',
          'createdAt',
          'updatedAt',
        ],
      },
    );
    return users.map((u) => ({
      id: u.id,
      username: u.username,
      // 不返回密码字段，确保安全
    }));
  }

  /**
   * 根据用户 ID 查找用户。
   *
   * @param id - 用户 ID
   * @param tenantId - 租户 ID，如果未提供则不按租户过滤（用于兼容旧代码）
   * @returns 若找到则返回用户对象，否则返回 `null`
   */
  async findById(id: string, tenantId?: string): Promise<User | null> {
    const query: any = { id };
    if (tenantId) {
      query.tenantId = tenantId;
    }
    
    const user = await this.userRepository.findOne(query, {
      populate: ['roles'],
    });
    if (!user) {
      return null;
    }
    return {
      id: user.id,
      username: user.username,
      // 不返回密码字段，确保安全
    };
  }

  /**
   * 根据用户 ID 查找用户实体（包含 tenantId 等完整信息）。
   *
   * @param id - 用户 ID
   * @param tenantId - 租户 ID，如果未提供则不按租户过滤
   * @returns 若找到则返回用户实体，否则返回 `null`
   */
  async findEntityById(
    id: string,
    tenantId?: string,
  ): Promise<UserEntity | null> {
    const query: any = { id };
    if (tenantId) {
      query.tenantId = tenantId;
    }
    
    return await this.userRepository.findOne(query, {
      populate: ['roles'],
    });
  }

  /**
   * 根据用户名查找用户。
   *
   * @param username - 用户名
   * @param tenantId - 租户 ID，如果未提供则使用默认租户
   * @returns 若找到则返回用户对象，否则返回 `null`
   */
  async findByUserName(
    username: string,
    tenantId?: string,
  ): Promise<User | null> {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const user = await this.userRepository.findOne(
      { username, tenantId: targetTenantId },
      { populate: ['roles'] },
    );
    if (!user) {
      return null;
    }
    return {
      id: user.id,
      username: user.username,
      // 不返回密码字段，确保安全
    };
  }

  /**
   * 校验用户凭证（用户名和密码）。
   *
   * @param username - 用户名
   * @param password - 明文密码
   * @param tenantId - 租户 ID，如果未提供则使用默认租户
   * @returns 若凭证正确则返回对应用户对象，否则返回 `null`
   */
  async verifyCredentials(
    username: string,
    password: string,
    tenantId?: string,
  ): Promise<User | null> {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const user = await this.userRepository.findOne({
      username,
      tenantId: targetTenantId,
      isActive: true,
    });

    if (!user) {
      return null;
    }

    // 使用bcrypt验证密码
    const isPasswordCorrect = await this.passwordService.comparePassword(
      password,
      user.password,
    );

    if (!isPasswordCorrect) {
      return null;
    }

    return {
      id: user.id,
      username: user.username,
      // 不返回密码字段，确保安全
    };
  }
}
