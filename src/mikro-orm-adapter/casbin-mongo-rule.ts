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

import { BaseEntity, Property, Entity, PrimaryKey, SerializedPrimaryKey } from '@mikro-orm/core';
// MongoDB 支持（可选，仅在需要时使用）
// 注意：使用 MongoDB 时需要安装 @mikro-orm/mongodb 包
// 当前项目使用 PostgreSQL，因此此文件暂时不使用
// 如需使用 MongoDB，请取消下面的注释并安装 @mikro-orm/mongodb
// import { ObjectId } from '@mikro-orm/mongodb';

// 临时类型定义（避免编译错误）
type ObjectId = any;

/**
 * Casbin MongoDB 策略规则实体。
 *
 * 用于在 MongoDB 中存储 Casbin 策略规则。
 * 注意：当前项目使用 PostgreSQL，此实体暂时不使用。
 * 如需使用 MongoDB，请安装 @mikro-orm/mongodb 包并取消相关注释。
 */
@Entity()
export class CasbinMongoRule extends BaseEntity {
  @PrimaryKey()
  public _id: ObjectId;

  @SerializedPrimaryKey()
  public id!: string;

  @Property({
    nullable: true,
  })
  public ptype!: string;

  @Property({
    nullable: true,
  })
  public v0!: string;

  @Property({
    nullable: true,
  })
  public v1!: string;

  @Property({
    nullable: true,
  })
  public v2!: string;

  @Property({
    nullable: true,
  })
  public v3!: string;

  @Property({
    nullable: true,
  })
  public v4!: string;

  @Property({
    nullable: true,
  })
  public v5!: string;

  @Property({
    nullable: true,
  })
  public v6!: string;
}