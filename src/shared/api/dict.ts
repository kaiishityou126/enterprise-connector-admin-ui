/**
 * AdminDictController · 3 endpoints
 *
 * 后端类: com.sea.star.ai.ec.enterprise.connector.controller.AdminDictController
 * 不提供 POST/DELETE: dict key 由 seed SQL (sql/04_seed_dict.sql) 预定义,
 * 运行时只允许改 value, 不允许新增/删除 key。
 * PUT 后走 Redis Pub/Sub (channel: dict:refresh) 广播给所有实例热更新。
 */
import { http } from '@shared/http/client';

export type DictValueType = 'INT' | 'LONG' | 'STRING' | 'BOOL';

/** 与后端 com.sea.star.ai.ec.enterprise.connector.domain.model.SysDict 对齐 */
export interface SysDict {
  dictKey: string;
  dictValue: string;
  valueType: DictValueType;
  groupName: string;
  description?: string;
  deleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DictUpdateRequest {
  dictValue: string;
}

const base = '/admin/dicts';

export const dictApi = {
  /** [R] 17. GET /admin/dicts · 列表 (可选过滤 ?group=) */
  list: (group?: string) =>
    http.get<SysDict[]>(base, { params: group ? { group } : undefined }).then(r => r.data),

  /** [R] 18. GET /admin/dicts/{key} · 单条 */
  get: (dictKey: string) =>
    http.get<SysDict>(`${base}/${dictKey}`).then(r => r.data),

  /** [U] 19. PUT /admin/dicts/{key} · 热更新 value (走 Redis Pub/Sub 广播) */
  update: (dictKey: string, body: DictUpdateRequest) =>
    http.put<SysDict>(`${base}/${dictKey}`, body).then(r => r.data),
};
