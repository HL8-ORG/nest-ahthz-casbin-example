import {
  Entity,
  PrimaryKey,
  Property,
  ManyToMany,
  Collection,
  Index,
} from '@mikro-orm/core';
import { Role } from './role.entity';

/**
 * 用户实体
 */
@Entity({ tableName: 'users' })
@Index({ properties: ['username'] })
export class User {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Property({ type: 'varchar', length: 50, unique: true })
  username!: string;

  @Property({ type: 'varchar', length: 255 })
  password!: string; // 存储bcrypt哈希后的密码

  @Property({ type: 'varchar', length: 100, nullable: true })
  email?: string;

  @Property({ type: 'varchar', length: 50, nullable: true })
  fullName?: string;

  /**
   * 租户ID。
   *
   * 用于标识用户所属的租户，在共库共表的多租户场景下进行数据隔离。
   * 默认归属到系统内置的默认租户。
   */
  @Property({ type: 'varchar', length: 50, default: 'tenant_default' })
  tenantId: string = 'tenant_default';

  @Property({ type: 'boolean', default: true })
  isActive: boolean = true;

  @ManyToMany(() => Role, undefined, {
    inversedBy: 'users',
    pivotTable: 'user_roles',
    joinColumn: 'user_id',
    inverseJoinColumn: 'role_id',
  })
  roles = new Collection<Role>(this);

  @Property({ type: 'timestamp', defaultRaw: 'now()' })
  createdAt: Date = new Date();

  @Property({ type: 'timestamp', defaultRaw: 'now()', onUpdate: () => new Date() })
  updatedAt: Date = new Date();

  // 虚拟字段，不存储到数据库
  toJSON() {
    const { password, ...rest } = this;
    return rest;
  }
}

