import { Seeder } from '@mikro-orm/seeder';
import { EntityManager } from '@mikro-orm/core';
import { User } from '../entities/user.entity';
import { Role } from '../entities/role.entity';
import { Permission } from '../entities/permission.entity';
import { CasbinPolicySeeder } from './CasbinPolicySeeder';
import * as bcrypt from 'bcrypt';
import { DEFAULT_TENANT_ID } from '../constants/tenant.constant';

/**
 * 数据库种子数据生成器。
 *
 * 负责初始化数据库的基础数据，包括：
 * - 权限（Permission）
 * - 角色（Role）
 * - 用户（User）
 * - Casbin 策略规则（通过 CasbinPolicySeeder）
 */
export class DatabaseSeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    // 创建权限（如果不存在）
    const permissionData = [
      { resource: 'user', action: 'read:any', tenantId: DEFAULT_TENANT_ID },
      { resource: 'user', action: 'read:own', tenantId: DEFAULT_TENANT_ID },
      {
        resource: 'user_roles',
        action: 'read:any',
        tenantId: DEFAULT_TENANT_ID,
      },
      {
        resource: 'user_permissions',
        action: 'read:any',
        tenantId: DEFAULT_TENANT_ID,
      },
      { resource: 'role', action: 'read:any', tenantId: DEFAULT_TENANT_ID },
      {
        resource: 'role_permissions',
        action: 'read:any',
        tenantId: DEFAULT_TENANT_ID,
      },
    ];

    const permissions: Permission[] = [];
    for (const permData of permissionData) {
      let permission = await em.findOne(Permission, permData);
      if (!permission) {
        permission = em.create(Permission, permData);
        permissions.push(permission);
      } else {
        permissions.push(permission);
      }
    }

    if (permissions.some((p) => !p.id)) {
      await em.persistAndFlush(permissions.filter((p) => !p.id));
    }

    // 创建角色（如果不存在）
    let superuserRole = await em.findOne(Role, {
      name: 'superuser',
      tenantId: DEFAULT_TENANT_ID,
    });
    if (!superuserRole) {
      superuserRole = em.create(Role, {
        name: 'superuser',
        description: 'Super user with all permissions',
        permissions: permissions,
        tenantId: DEFAULT_TENANT_ID,
      });
      await em.persistAndFlush(superuserRole);
    } else {
      // 确保权限关联正确
      await superuserRole.permissions.loadItems();
      const currentPermIds = superuserRole.permissions.getItems().map((p) => p.id);
      const allPermIds = permissions.map((p) => p.id);
      if (currentPermIds.length !== allPermIds.length || !allPermIds.every((id) => currentPermIds.includes(id))) {
        superuserRole.permissions.set(permissions);
        await em.flush();
      }
    }

    let managerRole = await em.findOne(Role, {
      name: 'manager',
      tenantId: DEFAULT_TENANT_ID,
    });
    if (!managerRole) {
      managerRole = em.create(Role, {
        name: 'manager',
        description: 'Manager role',
        permissions: permissions.filter(
          (p) => p.resource === 'user_roles' && p.action === 'read:any',
        ),
        tenantId: DEFAULT_TENANT_ID,
      });
      await em.persistAndFlush(managerRole);
    }

    let guestRole = await em.findOne(Role, {
      name: 'guest',
      tenantId: DEFAULT_TENANT_ID,
    });
    if (!guestRole) {
      guestRole = em.create(Role, {
        name: 'guest',
        description: 'Guest role',
        permissions: permissions.filter(
          (p) => p.resource === 'user' && p.action === 'read:own',
        ),
        tenantId: DEFAULT_TENANT_ID,
      });
      await em.persistAndFlush(guestRole);
    }

    // 创建用户（如果不存在）
    // 注意：所有测试用户的密码都是 "password"
    // 测试账号信息：
    // - root: 密码 "password"，角色: superuser
    // - alice: 密码 "password"，角色: superuser
    // - bob: 密码 "password"，角色: guest
    // - tom: 密码 "password"，角色: manager
    const userData = [
      { username: 'alice', roles: [superuserRole] },
      { username: 'bob', roles: [guestRole] },
      { username: 'tom', roles: [managerRole] },
      { username: 'root', roles: [superuserRole] },
    ];

    const usersToCreate: User[] = [];
    for (const userInfo of userData) {
      let user = await em.findOne(User, {
        username: userInfo.username,
        tenantId: DEFAULT_TENANT_ID,
      });
      if (!user) {
        user = em.create(User, {
          username: userInfo.username,
          password: await bcrypt.hash('password', 10),
          roles: userInfo.roles,
          tenantId: DEFAULT_TENANT_ID,
        });
        usersToCreate.push(user);
      }
    }

    if (usersToCreate.length > 0) {
      await em.persistAndFlush(usersToCreate);
    }

    console.log('Initial data seeded successfully');

    // 导入 Casbin 策略规则
    const casbinSeeder = new CasbinPolicySeeder();
    await casbinSeeder.run(em);
  }
}

