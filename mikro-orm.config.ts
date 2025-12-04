import { defineConfig } from '@mikro-orm/postgresql';
import { User, Role, Permission } from './src/entities';
import { CasbinRule } from './src/mikro-orm-adapter';
import * as dotenv from 'dotenv';

// 加载环境变量
dotenv.config();

// 注意：这个文件用于CLI工具，需要直接读取环境变量
// 因为CLI工具不会启动NestJS应用
const configService = new (class {
  private getEnv(key: string, defaultValue?: string): string {
    return process.env[key] || defaultValue || '';
  }

  get database() {
    return {
      host: this.getEnv('DATABASE_HOST', 'localhost'),
      port: parseInt(this.getEnv('DATABASE_PORT', '5432'), 10),
      username: this.getEnv('DATABASE_USERNAME', 'postgres'),
      password: this.getEnv('DATABASE_PASSWORD', 'postgres'),
      database: this.getEnv('DATABASE_NAME', 'nest_authz'),
    };
  }

  isDevelopment(): boolean {
    return this.getEnv('NODE_ENV', 'development') === 'development';
  }

  isProduction(): boolean {
    return this.getEnv('NODE_ENV') === 'production';
  }
})();

export default defineConfig({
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

