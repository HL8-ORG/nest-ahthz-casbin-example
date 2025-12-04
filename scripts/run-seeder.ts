import { MikroORM } from '@mikro-orm/core';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { Seeder } from '@mikro-orm/seeder';
import * as dotenv from 'dotenv';
import { User, Role, Permission } from '../src/entities';
import { CasbinRule } from '../src/mikro-orm-adapter';
import { DatabaseSeeder } from '../src/seeders/DatabaseSeeder';

// 加载环境变量
dotenv.config();

/**
 * 运行数据库种子脚本。
 *
 * 此脚本直接使用 MikroORM 运行 DatabaseSeeder，导入初始数据。
 */
async function runSeeder() {
  const orm = await MikroORM.init<PostgreSqlDriver>({
    driver: PostgreSqlDriver,
    host: process.env.DATABASE_HOST || 'localhost',
    port: parseInt(process.env.DATABASE_PORT || '5432', 10),
    user: process.env.DATABASE_USERNAME || 'postgres',
    password: process.env.DATABASE_PASSWORD || 'postgres',
    dbName: process.env.DATABASE_NAME || 'nest_authz',
    entities: [User, Role, Permission, CasbinRule],
    debug: process.env.NODE_ENV === 'development',
    allowGlobalContext: true,
  });

  try {
    const seeder = orm.getSeeder();
    await seeder.seed(DatabaseSeeder);
    console.log('数据库种子数据导入完成');
  } catch (error) {
    console.error('导入种子数据时出错:', error);
    throw error;
  } finally {
    await orm.close();
  }
}

runSeeder()
  .then(() => {
    console.log('脚本执行完成');
    process.exit(0);
  })
  .catch((error) => {
    console.error('脚本执行失败:', error);
    process.exit(1);
  });

