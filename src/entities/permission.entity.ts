import {
  Entity,
  PrimaryKey,
  Property,
  ManyToMany,
  Collection,
  Unique,
} from '@mikro-orm/core';
import { Role } from './role.entity';

/**
 * 权限实体
 */
@Entity({ tableName: 'permissions' })
@Unique({ properties: ['resource', 'action'] })
export class Permission {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  /**
   * 资源标识符。
   *
   * 用于标识权限控制的目标资源，这是业务层面的概念，不是数据库表名。
   * 可以是：
   * - 资源组：如 'user'（用户资源组）、'role'（角色资源组）
   * - 具体资源：如 'user_roles'（用户角色）、'user_permissions'（用户权限）、'users_list'（用户列表）
   *
   * 注意：resource 与数据库表名的对应关系：
   * - 'user' 对应 users 表（User 实体）
   * - 'role' 对应 roles 表（Role 实体）
   * - 'user_roles' 是业务概念，可能涉及 users 和 roles 两个表的关系
   * - 'users_list' 是业务概念，表示用户列表这个功能点
   *
   * @example
   * - 'user' - 用户资源组
   * - 'role' - 角色资源组
   * - 'user_roles' - 用户角色关联
   * - 'user_permissions' - 用户权限查询
   * - 'users_list' - 用户列表功能
   */
  @Property({ type: 'varchar', length: 100 })
  resource!: string;

  @Property({ type: 'varchar', length: 50 })
  action!: string; // 操作，如 'read:any', 'write:own'

  @Property({ type: 'varchar', length: 200, nullable: true })
  description?: string;

  /**
   * 租户ID。
   *
   * 用于标识权限所属的租户，在共库共表的多租户场景下进行数据隔离。
   * 默认归属到系统内置的默认租户。
   */
  @Property({ type: 'varchar', length: 50, default: 'tenant_default' })
  tenantId: string = 'tenant_default';

  @ManyToMany(() => Role, 'permissions')
  roles = new Collection<Role>(this);

  @Property({ type: 'timestamp', defaultRaw: 'now()' })
  createdAt: Date = new Date();

  @Property({ type: 'timestamp', defaultRaw: 'now()', onUpdate: () => new Date() })
  updatedAt: Date = new Date();
}

