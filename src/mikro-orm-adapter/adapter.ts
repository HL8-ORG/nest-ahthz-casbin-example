// Copyright 2018 The Casbin Authors. All Rights Reserved.
//
// Licensed under the Apache License, Version 2.0 (the 'License');
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//      http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an 'AS IS' BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import { Helper, Model, FilteredAdapter } from 'casbin';
import { EntityRepository, MikroORM, Options } from '@mikro-orm/core';
import { CasbinRule } from './casbin-rule';

/**
 * 通用的 Casbin 规则类型。
 * 支持 PostgreSQL/MySQL 的 CasbinRule 和 MongoDB 的 CasbinMongoRule。
 */
type GenericCasbinRule = CasbinRule;
type CasbinRuleConstructor = new () => GenericCasbinRule;

interface ExistentConnection {
  connection: MikroORM;
}
export type MikroORMAdapterOptions = ExistentConnection | Options;

export interface MikroORMAdapterConfig {
  customCasbinRuleEntity?: CasbinRuleConstructor;
}

/**
 * MikroORM 适配器，用于将 Casbin 策略存储到数据库。
 *
 * 实现了 Casbin 的 FilteredAdapter 接口，支持：
 * - 从数据库加载策略
 * - 保存策略到数据库
 * - 添加/删除策略规则
 * - 过滤策略加载
 */
export default class MikroORMAdapter implements FilteredAdapter {
  private adapterConfig?: MikroORMAdapterConfig;
  private option: Options;
  private filtered = false;

  private orm: MikroORM;

  private constructor(
    option: MikroORMAdapterOptions,
    adapterConfig?: MikroORMAdapterConfig,
  ) {
    this.adapterConfig = adapterConfig;

    if ((option as ExistentConnection).connection) {
      this.orm = (option as ExistentConnection).connection;
      this.option = this.orm.config.getAll();
    } else {
      this.option = option as Options;
    }
  }

  /**
   * 检查是否使用了过滤策略加载。
   *
   * @returns 如果使用了过滤策略加载则返回 true，否则返回 false
   */
  public isFiltered(): boolean {
    return this.filtered;
  }

  /**
   * 创建新的适配器实例。
   *
   * @param option - MikroORM 连接选项或已存在的连接
   * @param adapterConfig - 适配器配置选项
   * @returns 适配器实例
   */
  public static async newAdapter(
    option: MikroORMAdapterOptions,
    adapterConfig?: MikroORMAdapterConfig
  ) {
    let a: MikroORMAdapter;

    const defaults = {
      // synchronize: true,
      // name: 'node-casbin-official',
    };
    if ((option as ExistentConnection).connection) {
      a = new MikroORMAdapter(option, adapterConfig);
    } else {
      const options = option as Options;
      const entities = {
        entities: [
          this.getCasbinRuleType(options.driver?.name, adapterConfig)
        ]
      };
      const configuration = Object.assign(defaults, options);
      a = new MikroORMAdapter(
        Object.assign(configuration, entities),
        adapterConfig
      );
    }
    await a.open();
    return a;
  }

  /**
   * 打开数据库连接。
   *
   * 如果适配器使用新的连接选项，则初始化 MikroORM 实例；
   * 如果使用已存在的连接，则确保连接已建立。
   */
  private async open() {
    if (!this.orm) {
      this.orm = await MikroORM.init({
        ...this.option,
      });
    }

    const isConnected = await this.orm.isConnected();
    if (!isConnected) {
      await this.orm.connect();
    }
  }

  /**
   * 关闭数据库连接。
   *
   * 释放数据库连接资源。
   */
  public async close() {
    const isConnected = await this.orm.isConnected();
    if (isConnected) {
      await this.orm.close(true);
    }
  }

  /**
   * 清空策略表数据。
   *
   * 在保存新策略前清空现有数据，确保数据一致性。
   */
  private async clearTable() {
    const repository = this.getRepository();
    await repository.nativeDelete({});
  }

  /**
   * 将数据库中的策略规则行加载到 Casbin 模型中。
   *
   * @param line - 策略规则实体
   * @param model - Casbin 模型实例
   */
  private loadPolicyLine(line: GenericCasbinRule, model: Model) {
    const result =
      line.ptype +
      ', ' +
      [line.v0, line.v1, line.v2, line.v3, line.v4, line.v5, line.v6]
        .filter((n) => n)
        .map((n) => `"${n}"`)
        .join(', ');
    Helper.loadPolicyLine(result, model);
  }

  /**
   * 从存储中加载所有策略规则。
   *
   * @param model - Casbin 模型实例
   */
  public async loadPolicy(model: Model) {
    const lines = await this.getRepository().find({});

    for (const line of lines) {
      this.loadPolicyLine(line, model);
    }
  }

  /**
   * 根据过滤条件加载策略规则。
   *
   * @param model - Casbin 模型实例
   * @param filter - 过滤条件对象
   */
  public async loadFilteredPolicy(model: Model, filter: object) {
    // const filteredLines = await getRepository(
    //   this.getCasbinRuleConstructor(),
    //   this.option.name,
    // ).find(filter);
    const filteredLines = await this.getRepository().find(filter);
    for (const line of filteredLines) {
      this.loadPolicyLine(line, model);
    }
    this.filtered = true;
  }

  /**
   * 将策略规则转换为数据库实体。
   *
   * @param ptype - 策略类型（'p' 表示策略，'g' 表示角色定义）
   * @param rule - 策略规则数组
   * @returns 策略规则实体
   */
  private savePolicyLine(ptype: string, rule: string[]): GenericCasbinRule {
    const line = new (this.getCasbinRuleConstructor())();

    line.ptype = ptype;
    if (rule.length > 0) {
      line.v0 = rule[0];
    }
    if (rule.length > 1) {
      line.v1 = rule[1];
    }
    if (rule.length > 2) {
      line.v2 = rule[2];
    }
    if (rule.length > 3) {
      line.v3 = rule[3];
    }
    if (rule.length > 4) {
      line.v4 = rule[4];
    }
    if (rule.length > 5) {
      line.v5 = rule[5];
    }
    if (rule.length > 6) {
      line.v6 = rule[6];
    }

    return line;
  }

  /**
   * 将所有策略规则保存到存储中。
   *
   * @param model - Casbin 模型实例
   * @returns 保存是否成功
   */
  public async savePolicy(model: Model) {
    await this.clearTable();

    const lines: GenericCasbinRule[] = [];
    // 处理策略规则（p 类型）
    const pMap = model.model.get('p');
    if (pMap) {
      // Casbin Model 内部类型定义不完整，使用类型断言
      const pMapTyped = pMap as Map<string, { policy: string[][] }>;
      for (const [ptype, ast] of pMapTyped) {
        for (const rule of ast.policy) {
          const line = this.savePolicyLine(ptype, rule);
          lines.push(line);
        }
      }
    }

    // 处理角色定义（g 类型）
    const gMap = model.model.get('g');
    if (gMap) {
      // Casbin Model 内部类型定义不完整，使用类型断言
      const gMapTyped = gMap as Map<string, { policy: string[][] }>;
      for (const [ptype, ast] of gMapTyped) {
        for (const rule of ast.policy) {
          const line = this.savePolicyLine(ptype, rule);
          lines.push(line);
        }
      }
    }

    await this.orm.em.fork().persistAndFlush(lines);
    return true;
  }

  /**
   * 添加一条策略规则到存储中。
   *
   * @param sec - 安全部分（通常为 'p' 或 'g'）
   * @param ptype - 策略类型
   * @param rule - 策略规则数组
   */
  public async addPolicy(sec: string, ptype: string, rule: string[]) {
    const line = this.savePolicyLine(ptype, rule);
    await this.orm.em.fork().persistAndFlush(line);
  }

  /**
   * 批量添加策略规则到存储中。
   *
   * @param sec - 安全部分（通常为 'p' 或 'g'）
   * @param ptype - 策略类型
   * @param rules - 策略规则数组的数组
   */
  public async addPolicies(sec: string, ptype: string, rules: string[][]) {
    const lines: GenericCasbinRule[] = [];
    for (const rule of rules) {
      const line = this.savePolicyLine(ptype, rule);
      lines.push(line);
    }

    await this.orm.em.fork().persistAndFlush(lines);
  }

  /**
   * 从存储中移除一条策略规则。
   *
   * @param sec - 安全部分（通常为 'p' 或 'g'）
   * @param ptype - 策略类型
   * @param rule - 策略规则数组
   */
  public async removePolicy(sec: string, ptype: string, rule: string[]) {
    const line = this.savePolicyLine(ptype, rule);
    await this.getRepository().nativeDelete({ ...line });
  }

  /**
   * 批量从存储中移除策略规则。
   *
   * @param sec - 安全部分（通常为 'p' 或 'g'）
   * @param ptype - 策略类型
   * @param rules - 策略规则数组的数组
   */
  public async removePolicies(sec: string, ptype: string, rules: string[][]) {
    for (const rule of rules) {
      const line = this.savePolicyLine(ptype, rule);
      await this.getRepository().nativeDelete({ ...line });
    }
  }

  /**
   * 从存储中移除匹配过滤条件的策略规则。
   *
   * @param sec - 安全部分（通常为 'p' 或 'g'）
   * @param ptype - 策略类型
   * @param fieldIndex - 字段索引
   * @param fieldValues - 字段值数组
   */
  public async removeFilteredPolicy(
    sec: string,
    ptype: string,
    fieldIndex: number,
    ...fieldValues: string[]
  ) {
    const line = new (this.getCasbinRuleConstructor())();

    line.ptype = ptype;

    if (fieldIndex <= 0 && 0 < fieldIndex + fieldValues.length) {
      line.v0 = fieldValues[0 - fieldIndex];
    }
    if (fieldIndex <= 1 && 1 < fieldIndex + fieldValues.length) {
      line.v1 = fieldValues[1 - fieldIndex];
    }
    if (fieldIndex <= 2 && 2 < fieldIndex + fieldValues.length) {
      line.v2 = fieldValues[2 - fieldIndex];
    }
    if (fieldIndex <= 3 && 3 < fieldIndex + fieldValues.length) {
      line.v3 = fieldValues[3 - fieldIndex];
    }
    if (fieldIndex <= 4 && 4 < fieldIndex + fieldValues.length) {
      line.v4 = fieldValues[4 - fieldIndex];
    }
    if (fieldIndex <= 5 && 5 < fieldIndex + fieldValues.length) {
      line.v5 = fieldValues[5 - fieldIndex];
    }
    if (fieldIndex <= 6 && 6 < fieldIndex + fieldValues.length) {
      line.v6 = fieldValues[6 - fieldIndex];
    }

    await this.getRepository().nativeDelete({ ...line });
  }

  /**
   * 获取 MikroORM 实例。
   *
   * @returns MikroORM 实例
   */
  public getOrm() {
    return this.orm;
  }

  /**
   * 获取 Casbin 规则实体构造函数。
   *
   * @returns Casbin 规则实体构造函数
   */
  private getCasbinRuleConstructor(): CasbinRuleConstructor {
    return MikroORMAdapter.getCasbinRuleType(
      this.option.driver?.name,
      this.adapterConfig
    );
  }

  /**
   * 根据数据库类型返回对应的 Casbin 规则实体类。
   *
   * 对于 MongoDB，返回 CasbinMongoRule（需要 ObjectID 字段）；
   * 对于其他数据库，返回 CasbinRule。
   *
   * @param type - 数据库驱动类型
   * @param adapterConfig - 适配器配置
   * @returns Casbin 规则实体构造函数
   */
  private static getCasbinRuleType(
    type: string | undefined,
    adapterConfig?: MikroORMAdapterConfig,
  ): CasbinRuleConstructor {
    if (adapterConfig?.customCasbinRuleEntity) {
      return adapterConfig.customCasbinRuleEntity;
    }

    // MongoDB 支持（如果项目需要 MongoDB，需要安装 @mikro-orm/mongodb 并取消注释）
    // if (type === 'MongoDriver') {
    //   // eslint-disable-next-line @typescript-eslint/no-require-imports
    //   const { CasbinMongoRule } = require('./casbin-mongo-rule');
    //   return CasbinMongoRule;
    // }
    return CasbinRule;
  }

  /**
   * 获取策略规则实体的仓储实例。
   *
   * 使用独立的 EntityManager fork 来避免事务冲突。
   *
   * @returns 策略规则实体仓储
   */
  private getRepository(): EntityRepository<GenericCasbinRule> {
    const em = this.orm.em.fork();
    return em.getRepository(this.getCasbinRuleConstructor());
  }
}