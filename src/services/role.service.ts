import {
  BadRequestException,
  NotFoundException,
  Injectable,
} from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/core';
import { Role as RoleEntity } from '../entities/role.entity';
import { Permission as PermissionEntity } from '../entities/permission.entity';
import { Role, CoreRBACRole } from '../interfaces';
import { AuthAction, AuthZRBACService } from '../nest-authz';
import { UserService } from './user.service';
import { ResourceGroup, Resource } from '../resources';
import { TenantContextService } from './tenant-context.service';
import { DEFAULT_TENANT_ID } from '../constants/tenant.constant';

/**
 * 角色相关业务逻辑服务。
 *
 * 实现 `CoreRBACRole` 接口，负责角色的增删、用户与角色的绑定关系，以及角色权限的授予和撤销等。
 */
@Injectable()
export class RoleService implements CoreRBACRole {
  constructor(
    @InjectRepository(RoleEntity)
    private readonly roleRepository: EntityRepository<RoleEntity>,
    @InjectRepository(PermissionEntity)
    private readonly permissionRepository: EntityRepository<PermissionEntity>,
    private readonly em: EntityManager,
    private readonly userSrv: UserService,
    private readonly authzService: AuthZRBACService,
    private readonly tenantContext: TenantContextService,
  ) {}

  /**
   * 新增角色。
   *
   * @param role - 角色数据
   * @param tenantId - 租户 ID，如果未提供则使用默认租户
   * @throws BadRequestException 当角色名已经存在时抛出
   */
  async addRole(role: Role, tenantId?: string) {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const existingRole = await this.roleRepository.findOne({
      name: role.name,
      tenantId: targetTenantId,
    });

    if (existingRole) {
      throw new BadRequestException(`The role ${role.name} already exists`);
    }

    const newRole = this.roleRepository.create({
      name: role.name,
      description: role.description,
      isActive: true,
      tenantId: targetTenantId,
    } as Partial<RoleEntity>);

    await this.em.persistAndFlush(newRole);
    return newRole;
  }

  /**
   * 删除指定名称的角色。
   *
   * @param role - 角色名
   * @param tenantId - 租户 ID，如果未提供则使用默认租户
   * @throws NotFoundException 当角色不存在时抛出
   */
  async deleteRole(role: string, tenantId?: string) {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const roleEntity = await this.roleRepository.findOne({
      name: role,
      tenantId: targetTenantId,
    });

    if (!roleEntity) {
      throw new NotFoundException(`The role ${role} not found.`);
    }

    await this.em.removeAndFlush(roleEntity);
    // 注意：deleteRole 方法不支持 domain 参数，需要手动删除该租户下的所有相关策略
    // 这里暂时保留原调用，后续可以扩展 deleteRole 方法以支持 domain
    await this.authzService.deleteRole(role);
  }

  async assignUser(
    user: string,
    role: string,
    tenantId?: string,
  ): Promise<boolean> {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const [isUserExists, isRoleExists] = await Promise.all([
      this.userSrv.exists(user, targetTenantId),
      this.exists(role, targetTenantId),
    ]);
    if (!isUserExists) {
      throw new NotFoundException(`The user ${user} not found`);
    }

    if (!isRoleExists) {
      throw new NotFoundException(`The role ${role} not found`);
    }

    return this.authzService.addRoleForUser(user, role, targetTenantId);
  }

  async deAssignUser(
    user: string,
    role: string,
    tenantId?: string,
  ): Promise<boolean> {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const [isUserExists, isRoleExists] = await Promise.all([
      this.userSrv.exists(user, targetTenantId),
      this.exists(role, targetTenantId),
    ]);
    if (!isUserExists) {
      throw new NotFoundException(`The user ${user} not found`);
    }

    if (!isRoleExists) {
      throw new NotFoundException(`The role ${role} not found`);
    }

    const hasRole = await this.authzService.hasRoleForUser(
      user,
      role,
      targetTenantId,
    );

    if (!hasRole) {
      throw new BadRequestException(
        `The user ${user} does not have role ${role}`,
      );
    }

    return this.authzService.deleteRoleForUser(user, role, targetTenantId);
  }

  async grantPermission(
    role: string,
    operation: AuthAction,
    object: ResourceGroup | Resource,
    tenantId?: string,
  ): Promise<boolean> {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const isRoleExists = await this.exists(role, targetTenantId);
    if (!isRoleExists) {
      throw new NotFoundException(`The role ${role} not found`);
    }

    // 注意：addPermissionForUser 目前不支持 domain 参数，需要检查 Casbin 模型是否支持
    // 如果模型支持 domain，需要在策略中添加 domain 字段
    return this.authzService.addPermissionForUser(role, object, operation);
  }

  async revokePermission(
    role: string,
    operation: AuthAction,
    object: ResourceGroup | Resource,
    tenantId?: string,
  ) {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const isRoleExists = await this.exists(role, targetTenantId);
    if (!isRoleExists) {
      throw new NotFoundException(`The role ${role} not found`);
    }

    // 注意：hasPermissionForUser 和 deletePermissionForUser 目前不支持 domain 参数
    // 如果模型支持 domain，需要在策略中添加 domain 字段
    if (
      !(await this.authzService.hasPermissionForUser(role, object, operation))
    ) {
      throw new BadRequestException(
        `The permission ${operation} ${object} isn't assigned to the role ${role}`,
      );
    }

    return this.authzService.deletePermissionForUser(role, object, operation);
  }

  async assignedUsers(role: string, tenantId?: string): Promise<string[]> {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const isRoleExists = await this.exists(role, targetTenantId);
    if (!isRoleExists) {
      throw new NotFoundException(`The role ${role} not found`);
    }

    return this.authzService.getUsersForRole(role, targetTenantId);
  }

  async rolePermissions(
    role: string,
    tenantId?: string,
  ): Promise<string[][]> {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const isRoleExists = await this.exists(role, targetTenantId);
    if (!isRoleExists) {
      throw new NotFoundException(`The role ${role} not found`);
    }

    // 注意：getPermissionsForUser 目前不支持 domain 参数
    // 如果模型支持 domain，需要在策略中添加 domain 字段
    return this.authzService.getPermissionsForUser(role);
  }

  async findPermissionsForRole(role: string, tenantId?: string) {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const isRoleExists = await this.exists(role, targetTenantId);
    if (!isRoleExists) {
      throw new NotFoundException(`The role ${role} not found`);
    }

    // 注意：getPermissionsForUser 目前不支持 domain 参数
    return this.authzService.getPermissionsForUser(role);
  }

  async exists(name: string, tenantId?: string) {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const count = await this.roleRepository.count({
      name,
      tenantId: targetTenantId,
    });
    return count > 0;
  }

  async findAllRoles(tenantId?: string): Promise<Role[]> {
    const targetTenantId = tenantId || DEFAULT_TENANT_ID;
    
    const roles = await this.roleRepository.find(
      { tenantId: targetTenantId },
      {
        populate: ['permissions'],
      },
    );
    return roles.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description || '',
    }));
  }

  async findById(id: string, tenantId?: string): Promise<Role | null> {
    const query: any = { id };
    if (tenantId) {
      query.tenantId = tenantId;
    }
    
    const role = await this.roleRepository.findOne(query, {
      populate: ['permissions'],
    });
    if (!role) {
      return null;
    }
    return {
      id: role.id,
      name: role.name,
      description: role.description || '',
    };
  }
}
