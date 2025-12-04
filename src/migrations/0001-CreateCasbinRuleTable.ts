import { Migration } from '@mikro-orm/migrations';

/**
 * 创建 Casbin 策略规则表。
 *
 * 此迁移创建 casbin_rule 表，用于存储 Casbin 策略规则。
 * 表结构包含：
 * - id: 主键（自增）
 * - ptype: 策略类型（'p' 表示策略，'g' 表示角色定义）
 * - v0-v6: 策略规则的各个字段值
 */
export class CreateCasbinRuleTable extends Migration {
  async up(): Promise<void> {
    this.addSql(`
      create table if not exists "casbin_rule" (
        "id" serial primary key,
        "ptype" varchar(255) null,
        "v0" varchar(255) null,
        "v1" varchar(255) null,
        "v2" varchar(255) null,
        "v3" varchar(255) null,
        "v4" varchar(255) null,
        "v5" varchar(255) null,
        "v6" varchar(255) null
      );
    `);
  }

  async down(): Promise<void> {
    this.addSql(`drop table if exists "casbin_rule";`);
  }
}

