/**
 * AdminTenantController · 8 endpoints
 *
 * 后端类: com.sea.star.ai.ec.enterprise.connector.controller.AdminTenantController
 * 软删/恢复/物理删 三段式 · purge 需 X-Purge-Api-Key
 */
import { http, withHeaders } from '@shared/http/client';
import type { Page, PageParams, PurgeOpts } from '@shared/http/types';

export type Tier = 'STANDARD' | 'PREMIUM';

export interface TenantConfig {
  tenantId: string;
  tenantName: string;
  tier: Tier;
  rateLimitQps: number;
  enabled: boolean;
  deleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TenantCreateRequest {
  tenantId: string;
  tenantName: string;
  tier: Tier;
  rateLimitQps: number;
}

export interface TenantUpdateRequest {
  tenantName?: string;
  tier?: Tier;
  rateLimitQps?: number;
  enabled?: boolean;
}

export interface TenantListParams extends PageParams {
  enabled?: boolean;
  /** deleted=true: 回收站视图, 只返回已软删租户 (后端绕开 Flex 逻辑删除过滤) */
  deleted?: boolean;
}

const base = '/admin/tenants';

export const tenantsApi = {
  /** [R] 1. GET /admin/tenants · 分页列表 */
  list: (params: TenantListParams = {}) =>
    http.get<Page<TenantConfig>>(base, { params }).then(r => r.data),

  /** [R] 2. GET /admin/tenants/{id} · 单个详情 */
  get: (tenantId: string) =>
    http.get<TenantConfig>(`${base}/${tenantId}`).then(r => r.data),

  /** [C] 3. POST /admin/tenants · 创建 */
  create: (body: TenantCreateRequest) =>
    http.post<{ tenantId: string }>(base, body).then(r => r.data),

  /** [U] 4. PUT /admin/tenants/{id} · PATCH 更新 (非 null 字段) */
  update: (tenantId: string, body: TenantUpdateRequest) =>
    http.put<TenantConfig>(`${base}/${tenantId}`, body).then(r => r.data),

  /** [D-soft] 5. DELETE /admin/tenants/{id} · 软删 (不级联) */
  softDelete: (tenantId: string) =>
    http.delete<void>(`${base}/${tenantId}`).then(r => r.data),

  /** [R] 6. POST /admin/tenants/{id}/refresh · 强制清缓存 */
  refreshCache: (tenantId: string) =>
    http.post<void>(`${base}/${tenantId}/refresh`).then(r => r.data),

  /** [Restore] 7. POST /admin/tenants/{id}/restore · 恢复软删 */
  restore: (tenantId: string) =>
    http.post<TenantConfig>(`${base}/${tenantId}/restore`).then(r => r.data),

  /**
   * [Purge] 8. DELETE /admin/tenants/{id}/purge · 物理删除 (级联 ds/grants)
   * 需 X-Purge-Api-Key (per-call header, 不进 store)
   */
  purge: (tenantId: string, opts: PurgeOpts) =>
    http
      .delete<void>(`${base}/${tenantId}/purge`, withHeaders({ 'X-Purge-Api-Key': opts.purgeKey }))
      .then(r => r.data),
};
