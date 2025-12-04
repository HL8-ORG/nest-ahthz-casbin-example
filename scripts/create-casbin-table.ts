import { Pool } from 'pg';
import * as dotenv from 'dotenv';

// 加载环境变量
dotenv.config();

/**
 * 创建 Casbin 策略规则表的脚本。
 *
 * 此脚本直接使用 PostgreSQL 客户端创建 casbin_rule 表，用于存储 Casbin 策略规则。
 */
async function createCasbinTable() {
  const pool = new Pool({
    host: process.env.DATABASE_HOST || 'localhost',
    port: parseInt(process.env.DATABASE_PORT || '5432', 10),
    user: process.env.DATABASE_USERNAME || 'postgres',
    password: process.env.DATABASE_PASSWORD || 'postgres',
    database: process.env.DATABASE_NAME || 'nest_authz',
  });

  const client = await pool.connect();

  try {
    // 检查表是否已存在
    const checkResult = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'casbin_rule'
      );
    `);

    if (checkResult.rows[0]?.exists) {
      console.log('表 casbin_rule 已存在，跳过创建');
      return;
    }

    // 创建表
    await client.query(`
      CREATE TABLE IF NOT EXISTS "casbin_rule" (
        "id" SERIAL PRIMARY KEY,
        "ptype" VARCHAR(255) NULL,
        "v0" VARCHAR(255) NULL,
        "v1" VARCHAR(255) NULL,
        "v2" VARCHAR(255) NULL,
        "v3" VARCHAR(255) NULL,
        "v4" VARCHAR(255) NULL,
        "v5" VARCHAR(255) NULL,
        "v6" VARCHAR(255) NULL
      );
    `);

    console.log('成功创建表 casbin_rule');
  } catch (error) {
    console.error('创建表时出错:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

createCasbinTable()
  .then(() => {
    console.log('脚本执行完成');
    process.exit(0);
  })
  .catch((error) => {
    console.error('脚本执行失败:', error);
    process.exit(1);
  });

