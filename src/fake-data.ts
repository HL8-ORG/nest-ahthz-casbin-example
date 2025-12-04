import { User } from './interfaces';

/**
 * 示例用户数据。
 *
 * 在演示项目中充当内存数据库的数据源。
 * 
 * 注意：此文件主要用于测试和开发环境。
 * 所有用户的原始密码都是 "password"（已使用 bcrypt 加密）。
 * 
 * 测试账号信息：
 * - root: 密码 "password"
 * - alice: 密码 "password"
 * - bob: 密码 "password"
 * - tom: 密码 "password"
 */
export const users: User[] = [
  {
    id: 'c96da562-96f1-4250-aecb-bc552485733f',
    username: 'root',
    // bcrypt 哈希值，原始密码: "password"
    password: '$2b$10$BcLUNqEIG6wDcuwubJHFM.y36D6dTYbYwneiDMk/8vbnRD/iC30re',
  },
  {
    id: '09466d6c-151e-4fe6-aa29-5ca85c586b6c',
    username: 'alice',
    // bcrypt 哈希值，原始密码: "password"
    password: '$2b$10$V/ULCP27h6y9un26th5DEunOxqL3k2yL.uUxuR0hJbOu5o4b8Xhkq',
  },
  {
    id: '3e59af18-d38a-4c19-92d4-7bd3032b36f0',
    username: 'bob',
    // bcrypt 哈希值，原始密码: "password"
    password: '$2b$10$TgPh8jkJHxnvhg3Mn5x01Ovog7JktS9eqK.FeJ3KehK8f/uQyfK8m',
  },
  {
    id: '4cf3292b-ee40-4e91-89d6-027bc877d193',
    username: 'tom',
    // bcrypt 哈希值，原始密码: "password"
    password: '$2b$10$awOnWFrR/q0zSqfwLSCKLOeX49YWh7NkFSSvAZPfhLY41S0Sr5ZPC',
  },
];
