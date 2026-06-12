/**
 * AdminActionConfigController · 6 endpoints
 *
 * 后端类: com.sea.star.ai.ec.enterprise.connector.controller.AdminActionConfigController
 * tenant_action_config 复合主键 (tenantId, action), 物理删 (撤销即清)
 * PREMIUM 租户的 customSql 写入路径会校验占位符 ⊆ (templateParam ∪ customParams), 否则
 *   CUSTOM_SQL_REFERENCES_UNKNOWN_PARAM 400
 */
import { http } from '@shared/http/client';
import type { ParamSchema } from './templates';

export interface TenantActionConfig {
  tenantId: string;
  action: string;
  templateId: number;
  datasourceNameOverride?: string;
  customSql?: string;
  customApiPath?: string;
  /** 租户额外参数 (paramSchema 形状), 与模板 paramSchema 合并后做子集校验; 后端是 JSON 字符串列, 已 normalize 成对象 */
  customParams?: ParamSchema;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GrantRequest {
  templateId: number;
  datasourceNameOverride?: string;
  customSql?: string;
  customApiPath?: string;
  customParams?: ParamSchema;
  enabled?: boolean;
}

export interface GrantUpdateRequest {
  datasourceNameOverride?: string;
  customSql?: string;
  customApiPath?: string;
  customParams?: ParamSchema;
  enabled?: boolean;
}

const path = (tid: string, action?: string) =>
  action ? `/admin/tenants/${tid}/actions/${action}/grant` : `/admin/tenants/${tid}/action-configs`;

/**
 * customParams 是后端 JSONB-无-typeHandler 列, 线上返回 JSON 字符串而非对象 (同 templates paramSchema).
 * 这里集中解开, 上层拿到正常 object. 与 serializeGrant 对称。
 */
function normalizeGrant(c: TenantActionConfig): TenantActionConfig {
  const raw = c.customParams as unknown;
  if (typeof raw === 'string') {
    try { c.customParams = raw.trim() ? JSON.parse(raw) : undefined; }
    catch { c.customParams = undefined; }
  }
  return c;
}

/** 写入前把 customParams 对象序列化成 JSON 字符串 (后端 DTO 是 String). */
function serializeGrant(body: GrantRequest | GrantUpdateRequest): Record<string, unknown> {
  return body.customParams !== undefined
    ? { ...body, customParams: JSON.stringify(body.customParams) }
    : { ...body };
}

export const actionConfigsApi = {
  /** [R] 9. GET .../action-configs · 列出该租户所有授权 */
  list: (tenantId: string) =>
    http.get<TenantActionConfig[]>(path(tenantId)).then(r => r.data.map(normalizeGrant)),

  /** [R] 10. GET .../actions/{action}/grant · 查单条 */
  get: (tenantId: string, action: string) =>
    http.get<TenantActionConfig>(path(tenantId, action)).then(r => normalizeGrant(r.data)),

  /** [C] 11. POST .../actions/{action}/grant · 授权 */
  grant: (tenantId: string, action: string, body: GrantRequest) =>
    http.post<TenantActionConfig>(path(tenantId, action), serializeGrant(body)).then(r => r.data),

  /** [U] 12. PUT .../actions/{action}/grant · 修改配置 */
  update: (tenantId: string, action: string, body: GrantUpdateRequest) =>
    http.put<TenantActionConfig>(path(tenantId, action), serializeGrant(body)).then(r => r.data),

  /** [D] 13. DELETE .../actions/{action}/grant · 撤销 (物理删) */
  revoke: (tenantId: string, action: string) =>
    http.delete<void>(path(tenantId, action)).then(r => r.data),

  /** [Batch] 14. POST .../actions/grant-all-defaults · 批量授权所有 enabled 模板 */
  grantAllDefaults: (tenantId: string) =>
    http.post<string[]>(`/admin/tenants/${tenantId}/actions/grant-all-defaults`).then(r => r.data),
};
