/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * 表示系统中的用户实体。
 *
 * @public
 */
export interface User {
  id: string;
  username: string;
  password?: string; // 密码字段可选，返回用户信息时通常不包含密码
}

/**
 * 表示系统中的角色实体。
 *
 * @public
 */
export interface Role {
  id: string;
  name: string;
  description: string;
}

/**
 * 核心 RBAC 用户操作接口。
 *
 * 由用户相关服务实现，用于在 RBAC 系统中管理用户、查询角色与权限。
 *
 * @public
 */
export interface CoreRBACUser {
  /**
   * 创建一个新的 RBAC 用户。
   *
   * @param user - 要创建的用户数据
   * @returns 创建结果的 Promise
   */
  addUser(user: User): Promise<any>;

  /**
   * 从 RBAC 数据库中删除指定用户名的用户。
   *
   * @param username - 要删除的用户名
   * @returns 删除结果的 Promise
   */
  deleteUser(username: string): Promise<any>;

  /**
   * 获取指定用户被分配的所有角色名称。
   *
   * @param username - 目标用户名
   * @returns 角色名称数组的 Promise
   */
  assignedRoles(username: string): Promise<string[]>;

  /**
   * 获取指定用户通过其角色所拥有的权限集合。
   *
   * @param username - 目标用户名
   * @returns 权限列表的 Promise
   */
  userPermissions(username: string): Promise<any[]>;
}

/**
 * 核心 RBAC 角色操作接口。
 *
 * 由角色相关服务实现，用于管理角色、角色成员和角色权限。
 *
 * @public
 */
export interface CoreRBACRole {
  /**
   * 创建一个新的角色。
   *
   * @param role - 角色数据
   * @returns 创建结果的 Promise
   */
  addRole(role: Role): Promise<any>;

  /**
   * 从 RBAC 数据库中删除指定角色。
   *
   * @param role - 角色名
   * @returns 删除结果的 Promise
   */
  deleteRole(role: string): Promise<any>;

  /**
   * 将用户分配到指定角色。
   *
   * @param user - 用户名
   * @param role - 角色名
   * @returns 分配结果的 Promise
   */
  assignUser(user: string, role: string): Promise<any>;

  /**
   * 取消用户与指定角色的关联。
   *
   * @param user - 用户名
   * @param role - 角色名
   * @returns 取消结果的 Promise
   */
  deAssignUser(user: string, role: string): Promise<any>;

  /**
   * 为角色授予在某个资源上执行某个操作的权限。
   *
   * @param role - 角色名
   * @param operation - 操作标识
   * @param object - 资源标识
   * @returns 授权结果的 Promise
   */
  grantPermission(role: string, operation: any, object: any): Promise<any>;

  /**
   * 撤销角色在某个资源上执行某个操作的权限。
   *
   * @param role - 角色名
   * @param operation - 操作标识
   * @param object - 资源标识
   * @returns 撤销结果的 Promise
   */
  revokePermission(role: string, operation: any, object: any): Promise<any>;

  /**
   * 获取被分配到指定角色下的所有用户。
   *
   * @param role - 角色名
   * @returns 用户名数组的 Promise
   */
  assignedUsers(role: string): Promise<string[]>;

  /**
   * 获取授予某个角色的权限列表 (资源、操作)。
   *
   * @param role - 角色名
   * @returns 权限列表的 Promise
   */
  rolePermissions(role: string): Promise<any[]>;
}
