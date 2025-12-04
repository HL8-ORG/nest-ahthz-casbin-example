-- 为 users、roles 和 permissions 表添加 tenantId 列
-- 支持多租户场景下的数据隔离

DO $$
BEGIN
  -- 为 users 表添加 tenantId 列
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'users' AND column_name = 'tenant_id'
  ) THEN
    ALTER TABLE "users" ADD COLUMN "tenant_id" VARCHAR(50) NOT NULL DEFAULT 'tenant_default';
    -- 为现有数据设置默认 tenantId 值
    UPDATE "users" SET "tenant_id" = 'tenant_default' WHERE "tenant_id" IS NULL;
    -- 创建索引以提高查询性能
    CREATE INDEX "users_tenant_id_index" ON "users" ("tenant_id");
    RAISE NOTICE 'Column "tenant_id" added to "users" table and indexed.';
  ELSE
    RAISE NOTICE 'Column "tenant_id" already exists in "users" table.';
  END IF;
  
  -- 为 roles 表添加 tenantId 列
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'roles' AND column_name = 'tenant_id'
  ) THEN
    ALTER TABLE "roles" ADD COLUMN "tenant_id" VARCHAR(50) NOT NULL DEFAULT 'tenant_default';
    -- 为现有数据设置默认 tenantId 值
    UPDATE "roles" SET "tenant_id" = 'tenant_default' WHERE "tenant_id" IS NULL;
    -- 创建索引以提高查询性能
    CREATE INDEX "roles_tenant_id_index" ON "roles" ("tenant_id");
    RAISE NOTICE 'Column "tenant_id" added to "roles" table and indexed.';
  ELSE
    RAISE NOTICE 'Column "tenant_id" already exists in "roles" table.';
  END IF;
  
  -- 为 permissions 表添加 tenantId 列
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'permissions' AND column_name = 'tenant_id'
  ) THEN
    ALTER TABLE "permissions" ADD COLUMN "tenant_id" VARCHAR(50) NOT NULL DEFAULT 'tenant_default';
    -- 为现有数据设置默认 tenantId 值
    UPDATE "permissions" SET "tenant_id" = 'tenant_default' WHERE "tenant_id" IS NULL;
    -- 创建索引以提高查询性能
    CREATE INDEX "permissions_tenant_id_index" ON "permissions" ("tenant_id");
    RAISE NOTICE 'Column "tenant_id" added to "permissions" table and indexed.';
  ELSE
    RAISE NOTICE 'Column "tenant_id" already exists in "permissions" table.';
  END IF;
END
$$;

