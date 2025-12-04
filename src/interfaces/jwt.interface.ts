/**
 * JWT 负载结构定义。
 *
 * 用于在访问令牌中存放用户的基本身份信息及租户信息。
 *
 * @public
 */
export interface JwtPayload {
  id: string;
  username: string;
  /**
   * 租户ID。
   *
   * 在多租户场景下标识用户所属的租户，用于按租户隔离数据与权限。
   */
  tenantId: string;
}
