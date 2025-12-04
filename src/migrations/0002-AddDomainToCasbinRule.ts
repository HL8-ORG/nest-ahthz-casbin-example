import { Migration } from '@mikro-orm/migrations';

/**
 * 为 casbin_rule 表添加 domain 列。
 *
 * 遵循 Casbin 的命名习惯，使用 domain 作为多租户隔离字段。
 * domain 字段对应 Casbin 模型中的 domain 维度，用于策略隔离。
 * 
 * 注意：此迁移会为现有数据设置默认 domain 值（tenant_default）。
 */
export class AddDomainToCasbinRule extends Migration {
  async up(): Promise<void> {
    // 添加 domain 列
    this.addSql(
      `alter table "casbin_rule" add column "domain" varchar(50) null;`,
    );
    
    // 为现有数据设置默认 domain 值
    this.addSql(
      `update "casbin_rule" set "domain" = 'tenant_default' where "domain" is null;`,
    );
    
    // 创建索引以提高查询性能
    this.addSql(
      `create index "casbin_rule_domain_index" on "casbin_rule" ("domain");`,
    );
  }

  async down(): Promise<void> {
    this.addSql(`drop index if exists "casbin_rule_domain_index";`);
    this.addSql(`alter table "casbin_rule" drop column "domain";`);
  }
}

