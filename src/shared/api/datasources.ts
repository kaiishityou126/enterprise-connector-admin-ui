/**
 * AdminDatasourceController · 7 endpoints
 *
 * 后端类: com.sea.star.ai.ec.enterprise.connector.controller.AdminDatasourceController
 * 复合主键 (tenantId, dsName)
 * 创建/更新时 dbPassword/apiToken 传明文, 服务端用 EncryptionUtils 加密入库
 * 列表/详情响应已剥离敏感字段 (dbPasswordEnc/apiTokenEnc 不返回)
 */
import { http, withHeaders } from '@shared/http/client';
import type { PurgeOpts } from '@shared/http/types';

/** access_type 在 Phase 7 之后融合"接入方式 + 方言" */
export type AccessType = 'POSTGRES' | 'MYSQL' | 'ORACLE' | 'SQLSERVER' | 'API';
export type ApiAuthType = 'NONE' | 'BEARER' | 'BASIC' | 'API_KEY';

export interface TenantDatasource {
  tenantId: string;
  dsName: string;
  accessType: AccessType;
  // DB 字段
  dbUrl?: string;
  dbUsername?: string;
  dbDriver?: string;
  // API 字段
  apiBaseUrl?: string;
  apiAuthType?: ApiAuthType;
  apiHeaders?: Record<string, string>;
  // 元数据
  enabled: boolean;
  deleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DatasourceCreateRequest {
  accessType: AccessType;
  dbUrl?: string;
  dbUsername?: string;
  dbPassword?: string; // 明文, 服务端加密
  dbDriver?: string;
  apiBaseUrl?: string;
  apiAuthType?: ApiAuthType;
  apiToken?: string;   // 明文, 服务端加密
  apiHeaders?: Record<string, string>;
}

export interface DatasourceUpdateRequest extends Partial<DatasourceCreateRequest> {
  enabled?: boolean;
}

const path = (tid: string, ds?: string) =>
  ds ? `/admin/datasources/${tid}/${ds}` : `/admin/datasources/${tid}`;

export const datasourcesApi = {
  /**
   * [R] 20. GET /admin/datasources/{tid} · 列出该租户所有数据源
   * deleted=true: 回收站视图, 只返回该租户已软删的数据源 (后端绕开 Flex 逻辑删除过滤)
   */
  list: (tenantId: string, params?: { deleted?: boolean }) =>
    http.get<TenantDatasource[]>(path(tenantId), { params }).then(r => r.data),

  /** [R] 21. GET /admin/datasources/{tid}/{ds} · 单条详情 */
  get: (tenantId: string, dsName: string) =>
    http.get<TenantDatasource>(path(tenantId, dsName)).then(r => r.data),

  /** [C] 22. POST /admin/datasources/{tid}/{ds} · 创建 */
  create: (tenantId: string, dsName: string, body: DatasourceCreateRequest) =>
    http.post<TenantDatasource>(path(tenantId, dsName), body).then(r => r.data),

  /** [U] 23. PUT /admin/datasources/{tid}/{ds} · PATCH 更新 */
  update: (tenantId: string, dsName: string, body: DatasourceUpdateRequest) =>
    http.put<TenantDatasource>(path(tenantId, dsName), body).then(r => r.data),

  /** [D-soft] 24. DELETE /admin/datasources/{tid}/{ds} · 软删 */
  softDelete: (tenantId: string, dsName: string) =>
    http.delete<void>(path(tenantId, dsName)).then(r => r.data),

  /** [Restore] 25. POST /admin/datasources/{tid}/{ds}/restore · 恢复软删 */
  restore: (tenantId: string, dsName: string) =>
    http.post<TenantDatasource>(`${path(tenantId, dsName)}/restore`).then(r => r.data),

  /**
   * [Purge] 26. DELETE /admin/datasources/{tid}/{ds}/purge · 物理删除
   * 需 X-Purge-Api-Key (per-call)
   */
  purge: (tenantId: string, dsName: string, opts: PurgeOpts) =>
    http
      .delete<void>(`${path(tenantId, dsName)}/purge`, withHeaders({ 'X-Purge-Api-Key': opts.purgeKey }))
      .then(r => r.data),
};
