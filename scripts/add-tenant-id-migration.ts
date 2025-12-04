import { MikroORM } from '@mikro-orm/core';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import { User } from '../src/entities/user.entity';
import { Role } from '../src/entities/role.entity';
import { Permission } from '../src/entities/permission.entity';

// 加载环境变量
dotenv.config();

/**
 * 为 users、roles 和 permissions 表添加 tenantId 列的迁移脚本。
 *
 * 绕过 MikroORM CLI 的问题，直接使用 SQL 脚本执行迁移。
 */
async function runMigration() {
  const orm = await MikroORM.init<PostgreSqlDriver>({
    driver: PostgreSqlDriver,
    host: process.env.DATABASE_HOST || 'localhost',
    port: parseInt(process.env.DATABASE_PORT || '5432', 10),
    user: process.env.DATABASE_USERNAME || 'postgres',
    password: process.env.DATABASE_PASSWORD || 'postgres',
    dbName: process.env.DATABASE_NAME || 'nest_authz',
    entities: [User, Role, Permission],
    debug: process.env.NODE_ENV === 'development',
    allowGlobalContext: true,
  });

  try {
    console.log('开始执行迁移：为 users、roles 和 permissions 表添加 tenantId 列...');

    const connection = orm.em.getConnection();

    // 读取 SQL 脚本
    const sqlPath = path.join(process.cwd(), 'scripts/add-tenant-id-to-tables.sql');
    if (!fs.existsSync(sqlPath)) {
      throw new Error(`SQL 脚本不存在: ${sqlPath}`);
    }

    const sql = fs.readFileSync(sqlPath, 'utf-8');

    // 执行 SQL 语句（整个脚本作为一个 DO 块）
    // 移除注释行
    const cleanSql = sql
      .split('\n')
      .filter((line) => !line.trim().startsWith('--'))
      .join('\n')
      .trim();

    console.log('执行 SQL 迁移...');
    try {
      await connection.execute(cleanSql);
      console.log('✅ SQL 执行成功');
    } catch (error: any) {
      console.error('❌ SQL 执行失败:', error.message);
      throw error;
    }

    console.log('迁移执行成功！');
  } catch (error) {
    console.error('迁移执行失败:', error);
    process.exit(1);
  } finally {
    await orm.close();
  }
}

runMigration()
  .then(() => {
    console.log('脚本执行完成');
    process.exit(0);
  })
  .catch((error) => {
    console.error('脚本执行失败:', error);
    process.exit(1);
  });

