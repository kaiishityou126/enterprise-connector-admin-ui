/**
 * AdminTaskController · 2 endpoints (只读)
 *
 * 后端类: com.sea.star.ai.ec.enterprise.connector.controller.AdminTaskController
 * 不提供删除 (按 30 天 TTL 由 AsyncTaskCleanupJob 自动清理)
 * 按 createdAt 倒序
 */
import { http } from '@shared/http/client';
import type { Page, PageParams } from '@shared/http/types';

export type TaskStatus = 'PENDING' | 'RUNNING' | 'SUCCESS' | 'FAILED' | 'TIMEOUT' | 'CANCELLED';

export interface AsyncTask {
  taskId: string;
  tenantId: string;
  action: string;
  status: TaskStatus;
  params?: Record<string, unknown>;
  result?: unknown;
  errorCode?: string;
  errorMessage?: string;
  callbackUrl?: string;
  traceId?: string;
  startedAt?: string;
  finishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaskListParams extends PageParams {
  tenantId?: string;
  status?: TaskStatus;
  action?: string;
}

const base = '/admin/tasks';

export const tasksApi = {
  /** [R] 15. GET /admin/tasks · 分页列表 (filter: tenantId/status/action) */
  list: (params: TaskListParams = {}) =>
    http.get<Page<AsyncTask>>(base, { params }).then(r => r.data),

  /** [R] 16. GET /admin/tasks/{taskId} · 单条详情 */
  get: (taskId: string) =>
    http.get<AsyncTask>(`${base}/${taskId}`).then(r => r.data),
};
