import { Seeder } from '@mikro-orm/seeder';
import { EntityManager } from '@mikro-orm/core';
import { CasbinRule } from '../mikro-orm-adapter/casbin-rule';
import * as fs from 'fs';
import * as path from 'path';
import { DEFAULT_TENANT_ID } from '../constants/tenant.constant';

/**
 * Casbin 策略数据导入器。
 *
 * 从 policy.csv 文件读取策略规则并导入到数据库。
 * 支持以下策略类型：
 * - p: 策略规则（permission），格式: p, role, domain, resource, action
 * - g: 角色定义（group/role），格式: g, user, role, domain
 * - g2: 资源组定义（resource group），格式: g2, resource, resourceGroup（不支持 domain）
 *
 * 注意：为了支持多租户，策略规则需要包含 domain（租户ID）字段。
 * 如果策略文件中没有 domain 字段，将自动使用默认租户 ID。
 */
export class CasbinPolicySeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    const policyFilePath = path.join(process.cwd(), 'policy.csv');

    // 检查文件是否存在
    if (!fs.existsSync(policyFilePath)) {
      console.warn(`策略文件 ${policyFilePath} 不存在，跳过策略导入`);
      return;
    }

    // 读取文件内容
    const fileContent = fs.readFileSync(policyFilePath, 'utf-8');
    const lines = fileContent.split('\n').map((line) => line.trim());

    const rules: CasbinRule[] = [];

    for (const line of lines) {
      // 跳过空行和注释
      if (!line || line.startsWith('#')) {
        continue;
      }

      // 解析 CSV 行
      const parts = line.split(',').map((part) => part.trim());

      // 跳过空行（只有逗号）
      if (parts.length === 0 || parts.every((p) => !p)) {
        continue;
      }

      const ptype = parts[0];
      let v0: string | null = null;
      let v1: string | null = null;
      let v2: string | null = null;
      let v3: string | null = null;
      let v4: string | null = null;
      let v5: string | null = null;
      let v6: string | null = null;
      let domain: string | null = null;

      // 根据策略类型解析字段
      if (ptype === 'p') {
        // 策略规则: p, role, [domain], resource, action
        // 如果只有 3 个字段（role, resource, action），则添加默认 domain
        if (parts.length === 4) {
          // 旧格式：p, role, resource, action -> 转换为：p, role, domain, resource, action
          v0 = parts[1]; // role
          v1 = DEFAULT_TENANT_ID; // domain (自动添加)
          v2 = parts[2]; // resource
          v3 = parts[3]; // action
          domain = DEFAULT_TENANT_ID;
        } else if (parts.length >= 5) {
          // 新格式：p, role, domain, resource, action
          v0 = parts[1]; // role
          v1 = parts[2] || DEFAULT_TENANT_ID; // domain
          v2 = parts[3]; // resource
          v3 = parts[4]; // action
          domain = parts[2] || DEFAULT_TENANT_ID;
        }
      } else if (ptype === 'g') {
        // 角色定义: g, user, role, [domain]
        // 如果只有 2 个字段（user, role），则添加默认 domain
        if (parts.length === 3) {
          // 旧格式：g, user, role -> 转换为：g, user, role, domain
          v0 = parts[1]; // user
          v1 = parts[2]; // role
          v2 = DEFAULT_TENANT_ID; // domain (自动添加)
          domain = DEFAULT_TENANT_ID;
        } else if (parts.length >= 4) {
          // 新格式：g, user, role, domain
          v0 = parts[1]; // user
          v1 = parts[2]; // role
          v2 = parts[3] || DEFAULT_TENANT_ID; // domain
          domain = parts[3] || DEFAULT_TENANT_ID;
        }
      } else if (ptype === 'g2') {
        // 资源组定义: g2, resource, resourceGroup（不支持 domain）
        v0 = parts[1] || null;
        v1 = parts[2] || null;
        v2 = parts[3] || null;
        // g2 不支持 domain，domain 设为 null
      } else {
        // 其他类型，按原样处理
        v0 = parts[1] || null;
        v1 = parts[2] || null;
        v2 = parts[3] || null;
        v3 = parts[4] || null;
        v4 = parts[5] || null;
        v5 = parts[6] || null;
        v6 = parts[7] || null;
      }

      // 创建策略规则实体
      const rule = em.create(CasbinRule, {
        ptype,
        v0,
        v1,
        v2,
        v3,
        v4,
        v5,
        v6,
        domain,
      });

      rules.push(rule);
    }

    // 批量保存策略规则（跳过已存在的规则）
    if (rules.length > 0) {
      const rulesToInsert: CasbinRule[] = [];
      
      for (const rule of rules) {
        // 检查是否已存在相同的策略规则（包括 domain）
        const existing = await em.findOne(CasbinRule, {
          ptype: rule.ptype,
          v0: rule.v0,
          v1: rule.v1,
          v2: rule.v2,
          v3: rule.v3,
          v4: rule.v4,
          v5: rule.v5,
          v6: rule.v6,
          domain: rule.domain,
        });
        
        if (!existing) {
          rulesToInsert.push(rule);
        }
      }

      if (rulesToInsert.length > 0) {
        await em.persistAndFlush(rulesToInsert);
        console.log(`成功导入 ${rulesToInsert.length} 条 Casbin 策略规则（跳过 ${rules.length - rulesToInsert.length} 条已存在的规则）`);
      } else {
        console.log(`所有策略规则已存在，跳过导入`);
      }
    } else {
      console.warn('未找到有效的策略规则');
    }
  }
}

