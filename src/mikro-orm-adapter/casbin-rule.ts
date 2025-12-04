// Copyright 2018 The Casbin Authors. All Rights Reserved.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//      http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import { Entity, BaseEntity, Property, PrimaryKey } from '@mikro-orm/core';

/**
 * Casbin 策略规则实体。
 *
 * 用于在关系型数据库（PostgreSQL、MySQL 等）中存储 Casbin 策略规则。
 * 每个规则包含：
 * - ptype: 策略类型（'p' 表示策略，'g' 表示角色定义）
 * - v0-v6: 策略规则的各个字段值
 */
@Entity({ tableName: 'casbin_rule' })
export class CasbinRule extends BaseEntity {
  @PrimaryKey()
  public id: number;

  @Property({
    nullable: true,
  })
  public ptype: string;

  @Property({
    nullable: true,
  })
  public v0: string;

  @Property({
    nullable: true,
  })
  public v1: string;

  @Property({
    nullable: true,
  })
  public v2: string;

  @Property({
    nullable: true,
  })
  public v3: string;

  @Property({
    nullable: true,
  })
  public v4: string;

  @Property({
    nullable: true,
  })
  public v5: string;

  @Property({
    nullable: true,
  })
  public v6: string;

  /**
   * 域（Domain）。
   *
   * 用于多租户场景下的策略隔离，遵循 Casbin 的命名习惯。
   * 在 Casbin 模型中，domain 字段对应策略中的 v1（对于 p 类型）或 v2（对于 g 类型）。
   * 例如：
   * - p, role, domain, resource, action → domain 存储在 v1
   * - g, user, role, domain → domain 存储在 v2
   */
  @Property({
    type: 'varchar',
    length: 50,
    nullable: true,
    columnType: 'varchar(50)',
  })
  public domain?: string;
}