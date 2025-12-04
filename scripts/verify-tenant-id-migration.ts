import { MikroORM } from '@mikro-orm/core';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import * as dotenv from 'dotenv';
import { User } from '../src/entities/user.entity';
import { Role } from '../src/entities/role.entity';
import { Permission } from '../src/entities/permission.entity';

// 加载环境变量
dotenv.config();

/**
 * 验证 tenantId 列迁移是否成功。
 */
async function verifyMigration() {
  const orm = await MikroORM.init<PostgreSqlDriver>({
    driver: PostgreSqlDriver,
    host: process.env.DATABASE_HOST || 'localhost',
    port: parseInt(process.env.DATABASE_PORT || '5432', 10),
    user: process.env.DATABASE_USERNAME || 'postgres',
    password: process.env.DATABASE_PASSWORD || 'postgres',
    dbName: process.env.DATABASE_NAME || 'nest_authz',
    entities: [User, Role, Permission],
    debug: false,
    allowGlobalContext: true,
  });

  try {
    const connection = orm.em.getConnection();

    // 检查 users 表的 tenant_id 列
    const usersResult = await connection.execute(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_name = 'users' AND column_name = 'tenant_id';
    `);

    if (usersResult.length === 0) {
      console.error('❌ users 表的 tenant_id 列不存在');
      process.exit(1);
    }

    console.log('✅ users 表的 tenant_id 列已存在:');
    console.log(JSON.stringify(usersResult[0], null, 2));

    // 检查 roles 表的 tenant_id 列
    const rolesResult = await connection.execute(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_name = 'roles' AND column_name = 'tenant_id';
    `);

    if (rolesResult.length === 0) {
      console.error('❌ roles 表的 tenant_id 列不存在');
      process.exit(1);
    }

    console.log('✅ roles 表的 tenant_id 列已存在:');
    console.log(JSON.stringify(rolesResult[0], null, 2));

    // 检查 permissions 表的 tenant_id 列
    const permissionsResult = await connection.execute(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_name = 'permissions' AND column_name = 'tenant_id';
    `);

    if (permissionsResult.length === 0) {
      console.error('❌ permissions 表的 tenant_id 列不存在');
      process.exit(1);
    }

    console.log('✅ permissions 表的 tenant_id 列已存在:');
    console.log(JSON.stringify(permissionsResult[0], null, 2));

    // 检查索引
    const indexesResult = await connection.execute(`
      SELECT indexname, tablename
      FROM pg_indexes
      WHERE indexname IN ('users_tenant_id_index', 'roles_tenant_id_index', 'permissions_tenant_id_index');
    `);

    console.log('\n📊 索引统计:');
    console.log(JSON.stringify(indexesResult, null, 2));

    // 检查数据
    const dataResult = await connection.execute(`
      SELECT 
        (SELECT COUNT(*) FROM users) as users_count,
        (SELECT COUNT(*) FROM roles) as roles_count,
        (SELECT COUNT(*) FROM permissions) as permissions_count,
        (SELECT COUNT(*) FROM users WHERE tenant_id = 'tenant_default') as users_with_tenant,
        (SELECT COUNT(*) FROM roles WHERE tenant_id = 'tenant_default') as roles_with_tenant,
        (SELECT COUNT(*) FROM permissions WHERE tenant_id = 'tenant_default') as permissions_with_tenant;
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

