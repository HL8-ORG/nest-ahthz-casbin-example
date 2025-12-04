import {
  Entity,
  PrimaryKey,
  Property,
  ManyToMany,
  Collection,
  Index,
} from '@mikro-orm/core';
import { User } from './user.entity';
import { Permission } from './permission.entity';

/**
 * 角色实体
 */
@Entity({ tableName: 'roles' })
@Index({ properties: ['name'] })
export class Role {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Property({ type: 'varchar', length: 50, unique: true })
  name!: string;

  @Property({ type: 'varchar', length: 200, nullable: true })
  description?: string;

  /**
   * 租户ID。
   *
   * 用于标识角色所属的租户，在共库共表的多租户场景下进行数据隔离。
   * 默认归属到系统内置的默认租户。
   */
  @Property({ type: 'varchar', length: 50, default: 'tenant_default' })
  tenantId: string = 'tenant_default';

  @Property({ type: 'boolean', default: true })
  isActive: boolean = true;

  @ManyToMany(() => User, 'roles')
  users = new Collection<User>(this);

  @ManyToMany(() => Permission, undefined, {
    inversedBy: 'roles',
    pivotTable: 'role_permissions',
    joinColumn: 'role_id',
    inverseJoinColumn: 'permission_id',
  })
  permissions = new Collection<Permission>(this);

  @Property({ type: 'timestamp', defaultRaw: 'now()' })
  createdAt: Date = new Date();

  @Property({ type: 'timestamp', defaultRaw: 'now()', onUpdate: () => new Date() })
  updatedAt: Date = new Date();
}

