import { MikroORM } from '@mikro-orm/core';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import * as dotenv from 'dotenv';
import { CasbinRule } from '../src/mikro-orm-adapter/casbin-rule';
import { DEFAULT_TENANT_ID } from '../src/constants/tenant.constant';

// 加载环境变量
dotenv.config();

/**
 * 为 superuser 角色添加 role 相关的权限。
 *
 * 问题：策略规则中只有 user 相关的权限，没有 role 相关的权限。
 * 修复：为 superuser 角色添加 role:read:any 和 role:create:any 权限。
 */
async function addRolePermissions() {
  const orm = await MikroORM.init<PostgreSqlDriver>({
    driver: PostgreSqlDriver,
    host: process.env.DATABASE_HOST || 'localhost',
    port: parseInt(process.env.DATABASE_PORT || '5432', 10),
    user: process.env.DATABASE_USERNAME || 'postgres',
    password: process.env.DATABASE_PASSWORD || 'postgres',
    dbName: process.env.DATABASE_NAME || 'nest_authz',
    entities: [CasbinRule],
    debug: false,
    allowGlobalContext: true,
  });

  try {
    const em = orm.em;

    console.log('开始为 superuser 角色添加 role 相关权限...');

    // 需要添加的权限规则
    const permissions = [
      { role: 'superuser', domain: DEFAULT_TENANT_ID, resource: 'role', action: 'read:any' },
      { role: 'superuser', domain: DEFAULT_TENANT_ID, resource: 'role', action: 'create:any' },
      { role: 'superuser', domain: DEFAULT_TENANT_ID, resource: 'role_permissions', action: 'read:any' },
      { role: 'superuser', domain: DEFAULT_TENANT_ID, resource: 'role_permissions', action: 'create:any' },
    ];

    let added = 0;
    for (const perm of permissions) {
      // 检查是否已存在
      const existing = await em.findOne(CasbinRule, {
        ptype: 'p',
        v0: perm.role,
        v1: perm.domain,
        v2: perm.resource,
        v3: perm.action,
        domain: perm.domain,
      });

      if (!existing) {
        const rule = em.create(CasbinRule, {
          ptype: 'p',
          v0: perm.role,
          v1: perm.domain,
          v2: perm.resource,
          v3: perm.action,
          domain: perm.domain,
        });
        await em.persist(rule);
        added++;
        console.log(`  ✅ 添加权限: p, ${perm.role}, ${perm.domain}, ${perm.resource}, ${perm.action}`);
      } else {
        console.log(`  ⏭️  权限已存在: p, ${perm.role}, ${perm.domain}, ${perm.resource}, ${perm.action}`);
      }
    }

    if (added > 0) {
      await em.flush();
      console.log(`\n✅ 成功添加 ${added} 条权限规则`);
    } else {
      console.log('\n✅ 所有权限规则已存在，无需添加');
    }

  } catch (error) {
    console.error('添加权限失败:', error);
    process.exit(1);
  } finally {
    await orm.close();
  }
}

addRolePermissions()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error('添加权限失败:', error);
    process.exit(1);
  });

