import { Injectable, Inject } from '@nestjs/common';
import { AUTHZ_ENFORCER } from '../authz.constants';
import * as casbin from 'casbin';
import * as authzAPI from './authz-api';

/**
 * Casbin RBAC API 的封装服务。
 *
 * 提供基于角色的访问控制（RBAC）相关功能，包括：
 * - 用户-角色关联管理
 * - 角色-权限关联管理
 * - 权限查询和验证
 *
 * 所有方法都转换为异步，以支持未来的 IO 操作。
 *
 * @deprecated 此服务将在后续版本中移除，由 `AuthZService` 替代。
 * 建议新代码使用 `AuthZService`。
 *
 * @example
 * ```typescript
 * constructor(private readonly rbacSrv: AuthZRBACService) {}
 *
 * async assignRole() {
 *   await this.rbacSrv.addRoleForUser('alice', 'admin');
 *   const roles = await this.rbacSrv.getRolesForUser('alice');
 * }
 * ```
 */
@Injectable()
export class AuthZRBACService {
  /**
   * 构造函数。
   *
   * @param enforcer - Casbin 策略执行器实例
   */
  constructor(
    @Inject(AUTHZ_ENFORCER)
    public readonly enforcer: casbin.Enforcer
  ) {}

  /**
   * 获取用户拥有的所有角色。
   *
   * @param name - 用户名
   * @param domain - 域名称（可选，用于多租户场景）
   * @returns 用户拥有的角色名称数组
   *
   * @example
   * ```typescript
   * const roles = await rbacSrv.getRolesForUser('alice');
   * // 返回: ['admin', 'user']
   * ```
   */
  getRolesForUser(name: string, domain?: string): Promise<string[]> {
    return authzAPI.getRolesForUser(this.enforcer, name, domain);
  }

  /**
   * 获取拥有指定角色的所有用户。
   *
   * @param name - 角色名称
   * @param domain - 域名称（可选，用于多租户场景）
   * @returns 拥有该角色的用户名数组
   *
   * @example
   * ```typescript
   * const users = await rbacSrv.getUsersForRole('admin');
   * // 返回: ['alice', 'bob']
   * ```
   */
  getUsersForRole(name: string, domain?: string): Promise<string[]> {
    return authzAPI.getUsersForRole(this.enforcer, name, domain);
  }

  /**
   * 检查用户是否拥有指定角色。
   *
   * @param name - 用户名
   * @param role - 角色名称
   * @param domain - 域名称（可选，用于多租户场景）
   * @returns 如果用户拥有该角色返回 true，否则返回 false
   *
   * @example
   * ```typescript
   * const hasRole = await rbacSrv.hasRoleForUser('alice', 'admin');
   * // 返回: true 或 false
   * ```
   */
  hasRoleForUser(
    name: string,
    role: string,
    domain?: string
  ): Promise<boolean> {
    return authzAPI.hasRoleForUser(this.enforcer, name, role, domain);
  }

  /**
   * 为用户添加角色。
   *
   * 如果用户已经拥有该角色，则返回 false（未受影响）。
   *
   * @param user - 用户名
   * @param role - 角色名称
   * @param domain - 域名称（可选，用于多租户场景）
   * @returns 如果成功添加返回 true，如果用户已拥有该角色返回 false
   *
   * @example
   * ```typescript
   * const success = await rbacSrv.addRoleForUser('alice', 'admin');
   * ```
   */
  addRoleForUser(
    user: string,
    role: string,
    domain?: string
  ): Promise<boolean> {
    return authzAPI.addRoleForUser(this.enforcer, user, role, domain);
  }

  /**
   * 删除用户的角色。
   *
   * 如果用户不拥有该角色，则返回 false（未受影响）。
   *
   * @param user - 用户名
   * @param role - 角色名称
   * @param domain - 域名称（可选，用于多租户场景）
   * @returns 如果成功删除返回 true，如果用户不拥有该角色返回 false
   *
   * @example
   * ```typescript
   * const success = await rbacSrv.deleteRoleForUser('alice', 'admin');
   * ```
   */
  deleteRoleForUser(
    user: string,
    role: string,
    domain?: string
  ): Promise<boolean> {
    return authzAPI.deleteRoleForUser(this.enforcer, user, role, domain);
  }

  /**
   * 删除用户的所有角色。
   *
   * 如果用户没有任何角色，则返回 false（未受影响）。
   *
   * @param user - 用户名
   * @param domain - 域名称（可选，用于多租户场景）
   * @returns 如果成功删除返回 true，如果用户没有任何角色返回 false
   *
   * @example
   * ```typescript
   * const success = await rbacSrv.deleteRolesForUser('alice');
   * ```
   */
  deleteRolesForUser(user: string, domain?: string): Promise<boolean> {
    return authzAPI.deleteRolesForUser(this.enforcer, user, domain);
  }

  /**
   * 删除用户。
   *
   * 从 Casbin 策略中移除用户及其所有角色关联。
   * 如果用户不存在，则返回 false（未受影响）。
   *
   * @param user - 用户名
   * @returns 如果成功删除返回 true，如果用户不存在返回 false
   *
   * @example
   * ```typescript
   * const success = await rbacSrv.deleteUser('alice');
   * ```
   */
  async deleteUser(user: string): Promise<boolean> {
    return authzAPI.deleteUser(this.enforcer, user);
  }

  /**
   * 删除角色。
   *
   * 从 Casbin 策略中移除角色及其所有关联。
   *
   * @param role - 角色名称
   * @returns 如果成功删除返回 true，否则返回 false
   *
   * @example
   * ```typescript
   * const success = await rbacSrv.deleteRole('admin');
   * ```
   */
  deleteRole(role: string): Promise<boolean> {
    return authzAPI.deleteRole(this.enforcer, role);
  }

  /**
   * 删除权限。
   *
   * 从 Casbin 策略中移除指定的权限规则。
   * 如果权限不存在，则返回 false（未受影响）。
   *
   * @param permission - 权限参数，按照 Casbin 模型定义
   * @returns 如果成功删除返回 true，如果权限不存在返回 false
   *
   * @example
   * ```typescript
   * const success = await rbacSrv.deletePermission('admin', 'user', 'read:any');
   * ```
   */
  deletePermission(...permission: string[]): Promise<boolean> {
    return authzAPI.deletePermission(this.enforcer, ...permission);
  }

  /**
   * 为用户或角色添加权限。
   *
   * 如果用户或角色已经拥有该权限，则返回 false（未受影响）。
   *
   * @param userOrRole - 用户名或角色名称
   * @param permission - 权限参数，按照 Casbin 模型定义（如 'user', 'read:any'）
   * @returns 如果成功添加返回 true，如果已存在该权限返回 false
   *
   * @example
   * ```typescript
   * // 为角色添加权限
   * await rbacSrv.addPermissionForUser('admin', 'user', 'read:any');
   *
   * // 为用户添加权限
   * await rbacSrv.addPermissionForUser('alice', 'article', 'write:own');
   * ```
   */
  addPermissionForUser(
    userOrRole: string,
    ...permission: string[]
  ): Promise<boolean> {
    return authzAPI.addPermissionForUser(
      this.enforcer,
      userOrRole,
      ...permission
    );
  }

  /**
   * 删除用户或角色的权限。
   *
   * 如果用户或角色不拥有该权限，则返回 false（未受影响）。
   *
   * @param userOrRole - 用户名或角色名称
   * @param permission - 权限参数，按照 Casbin 模型定义
   * @returns 如果成功删除返回 true，如果不存在该权限返回 false
   *
   * @example
   * ```typescript
   * await rbacSrv.deletePermissionForUser('admin', 'user', 'read:any');
   * ```
   */
  deletePermissionForUser(
    userOrRole: string,
    ...permission: string[]
  ): Promise<boolean> {
    return authzAPI.deletePermissionForUser(
      this.enforcer,
      userOrRole,
      ...permission
    );
  }

  /**
   * 删除用户或角色的所有权限。
   *
   * 如果用户或角色没有任何权限，则返回 false（未受影响）。
   *
   * @param userOrRole - 用户名或角色名称
   * @returns 如果成功删除返回 true，如果没有任何权限返回 false
   *
   * @example
   * ```typescript
   * await rbacSrv.deletePermissionsForUser('admin');
   * ```
   */
  deletePermissionsForUser(userOrRole: string): Promise<boolean> {
    return authzAPI.deletePermissionsForUser(this.enforcer, userOrRole);
  }

  /**
   * 获取用户或角色的所有权限。
   *
   * @param userOrRole - 用户名或角色名称
   * @returns 权限数组，每个权限是一个字符串数组
   *
   * @example
   * ```typescript
   * const permissions = await rbacSrv.getPermissionsForUser('admin');
   * // 返回: [['user', 'read:any'], ['role', 'write:any']]
   * ```
   */
  getPermissionsForUser(userOrRole: string): Promise<string[][]> {
    return authzAPI.getPermissionsForUser(this.enforcer, userOrRole);
  }

  /**
   * 检查用户是否拥有指定权限。
   *
   * @param user - 用户名
   * @param permission - 权限参数，按照 Casbin 模型定义（如 'user', 'read:any'）
   * @returns 如果用户拥有该权限返回 true，否则返回 false
   *
   * @example
   * ```typescript
   * const hasPermission = await rbacSrv.hasPermissionForUser('alice', 'user', 'read:any');
   * ```
   */
  hasPermissionForUser(
    user: string,
    ...permission: string[]
  ): Promise<boolean> {
    return authzAPI.hasPermissionForUser(this.enforcer, user, ...permission);
  }

  /**
   * Gets implicit roles that a user has.
   * Compared to getRolesForUser(), this function retrieves indirect roles besides direct roles.\
   *
   * For example:
   *
   * g, alice, role:admin\
   * g, role:admin, role:user
   *
   *
   * getRolesForUser("alice") can only get: ["role:admin"].
   * But getImplicitRolesForUser("alice") will get: ["role:admin", "role:user"].
   *
   * @param {string} name username
   * @param {...string[]} domain domains
   * @returns {Promise<string[]>}
   * @memberof AuthZRBACService
   */
  getImplicitRolesForUser(
    name: string,
    ...domain: string[]
  ): Promise<string[]> {
    return authzAPI.getImplicitRolesForUser(this.enforcer, name, ...domain);
  }

  /**
   * 获取用户的隐式权限（包括直接和间接权限）。
   *
   * 与 `getPermissionsForUser()` 不同，此函数会检索通过角色继承获得的权限。
   *
   * 例如，策略中有：
   * ```
   * p, admin, data1, read
   * p, alice, data2, read
   * g, alice, admin
   * ```
   *
   * `getPermissionsForUser("alice")` 只能获取: `[["alice", "data2", "read"]]`
   * `getImplicitPermissionsForUser("alice")` 会获取: `[["admin", "data1", "read"], ["alice", "data2", "read"]]`
   *
   * @param user - 用户名
   * @param domain - 域名称（可选，用于多租户场景）
   * @returns 用户的所有权限（包括直接和间接权限）
   *
   * @example
   * ```typescript
   * const permissions = await rbacSrv.getImplicitPermissionsForUser('alice');
   * ```
   */
  getImplicitPermissionsForUser(
    user: string,
    ...domain: string[]
  ): Promise<string[][]> {
    return authzAPI.getImplicitPermissionsForUser(
      this.enforcer,
      user,
      ...domain
    );
  }

  /**
   * 获取拥有指定权限的隐式用户。
   *
   * 返回所有拥有该权限的用户，包括通过角色继承获得权限的用户。
   *
   * 例如，策略中有：
   * ```
   * p, admin, data1, read
   * p, bob, data1, read
   * g, alice, admin
   * ```
   *
   * `getImplicitUsersForPermission("data1", "read")` 会返回: `["alice", "bob"]`
   *
   * 注意：只返回用户，角色（在 "g" 规则中作为第二个参数）会被排除。
   *
   * @param permission - 权限参数，按照 Casbin 模型定义
   * @returns 拥有该权限的用户名数组
   *
   * @example
   * ```typescript
   * const users = await rbacSrv.getImplicitUsersForPermission('data1', 'read');
   * // 返回: ['alice', 'bob']
   * ```
   */
  getImplicitUsersForPermission(...permission: string[]): Promise<string[]> {
    return authzAPI.getImplicitUsersForPermission(this.enforcer, ...permission);
  }
}
