import { MikroORM } from '@mikro-orm/core';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import * as dotenv from 'dotenv';
import { CasbinRule } from '../src/mikro-orm-adapter/casbin-rule';

// 加载环境变量
dotenv.config();

/**
 * 检查数据库中的 Casbin 策略规则。
 */
async function checkPolicies() {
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
    const connection = orm.em.getConnection();

    // 查询所有策略规则
    const policies = await connection.execute(`
      SELECT ptype, v0, v1, v2, v3, v4, v5, v6, domain
      FROM casbin_rule
      ORDER BY ptype, v0, v1, v2;
    `);

    console.log('\n📋 Casbin 策略规则:');
    console.log('='.repeat(80));
    
    // 按类型分组显示
    const pRules = policies.filter((r: any) => r.ptype === 'p');
    const gRules = policies.filter((r: any) => r.ptype === 'g');
    const g2Rules = policies.filter((r: any) => r.ptype === 'g2');

    console.log('\n策略规则 (p):');
    pRules.forEach((rule: any) => {
      const parts = [rule.v0, rule.v1, rule.v2, rule.v3].filter(Boolean);
      console.log(`  p, ${parts.join(', ')} [domain: ${rule.domain || 'NULL'}]`);
    });

    console.log('\n角色定义 (g):');
    gRules.forEach((rule: any) => {
      const parts = [rule.v0, rule.v1, rule.v2].filter(Boolean);
      console.log(`  g, ${parts.join(', ')} [domain: ${rule.domain || 'NULL'}]`);
    });

    console.log('\n资源组定义 (g2):');
    g2Rules.forEach((rule: any) => {
      const parts = [rule.v0, rule.v1].filter(Boolean);
      console.log(`  g2, ${parts.join(', ')}`);
    });

    // 检查 alice 的权限
    console.log('\n\n🔍 检查 alice 的权限:');
    console.log('='.repeat(80));
    
    const aliceRoles = gRules.filter((r: any) => r.v0 === 'alice');
    console.log('\nalice 的角色:');
    aliceRoles.forEach((rule: any) => {
      console.log(`  - ${rule.v1} (domain: ${rule.domain || 'NULL'})`);
    });

    // 查找 superuser 角色的权限
    const superuserPermissions = pRules.filter((r: any) => r.v0 === 'superuser');
    console.log('\nsuperuser 角色的权限:');
    superuserPermissions.forEach((rule: any) => {
      console.log(`  - ${rule.v2}:${rule.v3} (domain: ${rule.domain || 'NULL'})`);
    });

    // 检查 alice 在 tenant_default domain 下的权限
    console.log('\n\nalice 在 tenant_default domain 下的权限:');
    const aliceTenantRoles = gRules.filter(
      (r: any) => r.v0 === 'alice' && (r.domain === 'tenant_default' || r.v2 === 'tenant_default')
    );
    console.log('角色:', aliceTenantRoles.map((r: any) => r.v1).join(', '));

    const tenantPermissions = pRules.filter(
      (r: any) => r.v0 === 'superuser' && (r.domain === 'tenant_default' || r.v1 === 'tenant_default')
    );
    console.log('权限:', tenantPermissions.map((r: any) => `${r.v2}:${r.v3}`).join(', '));

  } catch (error) {
    console.error('检查失败:', error);
    process.exit(1);
  } finally {
    await orm.close();
  }
}

checkPolicies()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error('检查失败:', error);
    process.exit(1);
  });

