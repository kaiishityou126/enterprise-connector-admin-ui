/**
 * HealthController · 2 endpoints
 *
 * 后端类: com.sea.star.ai.ec.enterprise.connector.controller.HealthController
 * liveness 永远返回 UP, 用于 K8s liveness 探针
 * readiness 检查 PG + Redis + 字典加载, 任一挂返回 503
 */
import { http } from '@shared/http/client';

export interface LivenessResponse {
  status: 'UP';
}

export interface ReadinessResponse {
  status: 'UP' | 'DOWN';
  details: {
    database: string;
    redis: string;
    sysDictSize: number;
  };
}

export const healthApi = {
  /** [R] 34. GET /health/liveness · 进程存活检查 */
  liveness: () =>
    http.get<LivenessResponse>('/health/liveness').then(r => r.data),

  /** [R] 35. GET /health/readiness · 就绪检查 (PG + Redis + 字典) */
  readiness: () =>
    http.get<ReadinessResponse>('/health/readiness').then(r => r.data),
};
