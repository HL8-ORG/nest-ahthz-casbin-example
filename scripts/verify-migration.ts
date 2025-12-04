import { MikroORM } from '@mikro-orm/core';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import * as dotenv from 'dotenv';
import { CasbinRule } from '../src/mikro-orm-adapter/casbin-rule';

// 加载环境变量
dotenv.config();

/**
 * 验证迁移是否成功执行。
 *
 * 检查 casbin_rule 表是否包含 domain 列。
 */
async function verifyMigration() {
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

    // 检查 domain 列是否存在
    const result = await connection.execute(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_name = 'casbin_rule' AND column_name = 'domain';
    `);

    if (result.length === 0) {
      console.error('❌ 迁移失败：domain 列不存在');
      process.exit(1);
    }

    console.log('✅ domain 列已存在:');
    console.log(JSON.stringify(result[0], null, 2));

    // 检查索引是否存在
    const indexResult = await connection.execute(`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE tablename = 'casbin_rule' AND indexname = 'casbin_rule_domain_index';
    `);

    if (indexResult.length === 0) {
      console.warn('⚠️  警告：domain 索引不存在');
    } else {
      console.log('✅ domain 索引已存在:');
      console.log(JSON.stringify(indexResult[0], null, 2));
    }

    // 检查现有数据的 domain 值
    const dataResult = await connection.execute(`
      SELECT COUNT(*) as total, COUNT(domain) as with_domain, COUNT(*) - COUNT(domain) as null_domain
      FROM casbin_rule;
    `);

    console.log('\n📊 数据统计:');
    console.log(JSON.stringify(dataResult[0], null, 2));

    console.log('\n✅ 迁移验证成功！');
  } catch (error) {
    console.error('验证失败:', error);
    process.exit(1);
  } finally {
    await orm.close();
  }
}

verifyMigration()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error('验证失败:', error);
    process.exit(1);
  });

