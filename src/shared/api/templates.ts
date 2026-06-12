/**
 * AdminTemplateController · 7 endpoints
 *
 * 后端类: com.sea.star.ai.ec.enterprise.connector.controller.AdminTemplateController
 * 多方言: 同 action 可以有 PG/MYSQL/ORACLE/SQLSERVER/API 多行, 模板族
 *   description/paramSchema/datasourceName 必须一致, 否则 INCONSISTENT_TEMPLATE_FAMILY
 * is_long_running=true 的模板走异步路径 (AsyncTaskService)
 */
import { http, withHeaders } from '@shared/http/client';
import type { Page, PageParams, PurgeOpts } from '@shared/http/types';
import type { AccessType } from './datasources';

/** paramSchema JSON, key=参数名, value=元信息 */
export interface ParamSchemaEntry {
  type: 'string' | 'number' | 'boolean' | 'date' | 'datetime';
  required?: boolean;
  maxLength?: number;
  pattern?: string;
  description?: string;
}

export type ParamSchema = Record<string, ParamSchemaEntry>;

export interface ActionTemplate {
  templateId: number;
  action: string;
  accessType: AccessType;
  name: string;
  description: string;
  datasourceName: string;
  sqlTemplate?: string;
  apiPath?: string;
  apiMethod?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  apiBodyTemplate?: string;
  paramSchema: ParamSchema;
  maxRows: number;
  isLongRunning: boolean;
  timeoutSeconds: number;
  enabled: boolean;
  deleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TemplateCreateRequest {
  action: string;
  accessType: AccessType;
  name: string;
  description: string;
  datasourceName?: string; // 缺省 'default'
  sqlTemplate?: string;
  apiPath?: string;
  apiMethod?: string;
  apiBodyTemplate?: string;
  paramSchema: ParamSchema;
  maxRows?: number;
  isLongRunning?: boolean;
  timeoutSeconds?: number;
}

export interface TemplateUpdateRequest extends Partial<Omit<TemplateCreateRequest, 'action' | 'accessType'>> {
  enabled?: boolean;
}

export interface TemplateListParams extends PageParams {
  accessType?: AccessType;
  action?: string;
  enabled?: boolean;
  /** deleted=true: 回收站视图, 只返回已软删模板 (后端绕开 Flex 逻辑删除过滤) */
  deleted?: boolean;
}

const base = '/admin/templates';

/**
 * 兜底: 后端 MyBatis-Flex JSONB 列没装 typeHandler, paramSchema/apiHeaders
 * 这种 jsonb 字段返回的是 JSON 字符串而不是对象. 这里集中解开, 上层拿到正常 object.
 */
function normalizeTemplate(t: ActionTemplate): ActionTemplate {
  const raw = t.paramSchema as unknown;
  if (typeof raw === 'string') {
    try { t.paramSchema = JSON.parse(raw); } catch { t.paramSchema = {}; }
  }
  return t;
}

/**
 * 写入前序列化: 后端 paramSchema 列是 String (JSONB 无 typeHandler), 期望收到 JSON 字符串
 * 而非对象, 直接发对象会 Jackson 反序列化失败报「请求体格式错误」. 与 normalizeTemplate 对称.
 */
function serializeForWrite(
  body: TemplateCreateRequest | TemplateUpdateRequest,
): Record<string, unknown> {
  return body.paramSchema !== undefined
    ? { ...body, paramSchema: JSON.stringify(body.paramSchema) }
    : { ...body };
}

export const templatesApi = {
  /** [R] 27. GET /admin/templates · 分页列表 */
  list: (params: TemplateListParams = {}) =>
    http.get<Page<ActionTemplate>>(base, { params }).then(r => {
      r.data.records = r.data.records.map(normalizeTemplate);
      return r.data;
    }),

  /** [R] 28. GET /admin/templates/{id} · 详情 */
  get: (templateId: number) =>
    http.get<ActionTemplate>(`${base}/${templateId}`).then(r => normalizeTemplate(r.data)),

  /** [C] 29. POST /admin/templates · 创建 */
  create: (body: TemplateCreateRequest) =>
    http.post<{ templateId: number }>(base, serializeForWrite(body)).then(r => r.data),

  /** [U] 30. PUT /admin/templates/{id} · PATCH 更新 */
  update: (templateId: number, body: TemplateUpdateRequest) =>
    http.put<ActionTemplate>(`${base}/${templateId}`, serializeForWrite(body)).then(r => r.data),

  /** [D-soft] 31. DELETE /admin/templates/{id} · 软删 */
  softDelete: (templateId: number) =>
    http.delete<void>(`${base}/${templateId}`).then(r => r.data),

  /** [Restore] 32. POST /admin/templates/{id}/restore · 恢复 */
  restore: (templateId: number) =>
    http.post<ActionTemplate>(`${base}/${templateId}/restore`).then(r => r.data),

  /** [Purge] 33. DELETE /admin/templates/{id}/purge · 物理删除 (需 X-Purge-Api-Key) */
  purge: (templateId: number, opts: PurgeOpts) =>
    http
      .delete<void>(`${base}/${templateId}/purge`, withHeaders({ 'X-Purge-Api-Key': opts.purgeKey }))
      .then(r => r.data),
};
