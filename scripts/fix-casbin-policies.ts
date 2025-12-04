import { MikroORM } from '@mikro-orm/core';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import * as dotenv from 'dotenv';
import { CasbinRule } from '../src/mikro-orm-adapter/casbin-rule';
import { DEFAULT_TENANT_ID } from '../src/constants/tenant.constant';

// 加载环境变量
dotenv.config();

/**
 * 修复数据库中的 Casbin 策略规则，确保 domain 正确插入到策略字段中。
 *
 * 问题：数据库中的策略规则格式不正确，domain 列有值但策略字段中缺少 domain。
 * 修复：将 domain 正确插入到 v1（对于 p 规则）或 v2（对于 g 规则）中。
 */
async function fixPolicies() {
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
    const connection = em.getConnection();

    console.log('开始修复 Casbin 策略规则...');

    // 修复 p 规则：p, role, resource, action -> p, role, domain, resource, action
    // 如果 v1 不是 domain 值，说明格式不对，需要修复
    const pRules = await em.find(CasbinRule, { ptype: 'p' });
    let pFixed = 0;
    for (const rule of pRules) {
      // 如果 v1 不是 domain 值，说明需要修复
      if (rule.v1 !== rule.domain && rule.domain) {
        // 将 v1（当前是 resource）移到 v2，v2（当前是 action）移到 v3
        // 将 domain 插入到 v1
        const oldV1 = rule.v1; // resource
        const oldV2 = rule.v2; // action
        rule.v1 = rule.domain; // domain
        rule.v2 = oldV1; // resource
        rule.v3 = oldV2; // action
        await em.persist(rule);
        pFixed++;
      }
    }

    // 修复 g 规则：g, user, role -> g, user, role, domain
    // 如果 v2 不是 domain 值，说明格式不对，需要修复
    const gRules = await em.find(CasbinRule, { ptype: 'g' });
    let gFixed = 0;
    for (const rule of gRules) {
      // 如果 v2 不是 domain 值，说明需要修复
      if (rule.v2 !== rule.domain && rule.domain) {
        rule.v2 = rule.domain; // domain
        await em.persist(rule);
        gFixed++;
      }
    }

    if (pFixed > 0 || gFixed > 0) {
      await em.flush();
      console.log(`✅ 修复完成：修复了 ${pFixed} 条 p 规则和 ${gFixed} 条 g 规则`);
    } else {
      console.log('✅ 所有策略规则格式正确，无需修复');
    }

  } catch (error) {
    console.error('修复失败:', error);
    process.exit(1);
  } finally {
    await orm.close();
  }
}

fixPolicies()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error('修复失败:', error);
    process.exit(1);
  });

