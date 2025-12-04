-- 为 casbin_rule 表添加 domain 列
-- 遵循 Casbin 的命名习惯，使用 domain 作为多租户隔离字段

DO $$
BEGIN
  -- 添加 domain 列（如果不存在）
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'casbin_rule' AND column_name = 'domain'
  ) THEN
    ALTER TABLE "casbin_rule" ADD COLUMN "domain" VARCHAR(50) NULL;
    RAISE NOTICE 'Column "domain" added to "casbin_rule" table.';
  ELSE
    RAISE NOTICE 'Column "domain" already exists in "casbin_rule" table.';
  END IF;
  
  -- 为现有数据设置默认 domain 值
  UPDATE "casbin_rule" SET "domain" = 'tenant_default' WHERE "domain" IS NULL;
  
  -- 创建索引（如果不存在）
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE tablename = 'casbin_rule' AND indexname = 'casbin_rule_domain_index'
  ) THEN
    CREATE INDEX "casbin_rule_domain_index" ON "casbin_rule" ("domain");
    RAISE NOTICE 'Index "casbin_rule_domain_index" created.';
  ELSE
    RAISE NOTICE 'Index "casbin_rule_domain_index" already exists.';
  END IF;
END
$$;

