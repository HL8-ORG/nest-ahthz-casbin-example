import { MikroOrmModuleSyncOptions } from '@mikro-orm/nestjs';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { UnderscoreNamingStrategy } from '@mikro-orm/core';
import { ConfigService } from './services/config.service';
import { User, Role, Permission } from './entities';
import { CasbinRule } from './mikro-orm-adapter';

export const getMikroOrmConfig = (configService: ConfigService): MikroOrmModuleSyncOptions => ({
  driver: PostgreSqlDriver,
  namingStrategy: UnderscoreNamingStrategy, // 确保使用下划线命名策略，tenantId -> tenant_id
  host: configService.database.host,
  port: configService.database.port,
  user: configService.database.username,
  password: configService.database.password,
  dbName: configService.database.database,
  entities: [User, Role, Permission, CasbinRule],
  migrations: {
    path: './src/migrations',
    transactional: true,
    disableForeignKeys: false,
    allOrNothing: true,
    dropTables: false,
    safe: true,
    snapshot: true,
  },
  seeder: {
    path: './src/seeders',
    defaultSeeder: 'DatabaseSeeder',
  },
  debug: configService.isDevelopment(),
  allowGlobalContext: false,
  pool: {
    min: 2,
    max: 10,
  },
  driverOptions: {
    connection: {
      ssl: configService.isProduction()
        ? { rejectUnauthorized: false }
        : false,
    },
  },
});

