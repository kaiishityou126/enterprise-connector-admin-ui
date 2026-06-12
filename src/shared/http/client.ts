/**
 * HTTP 客户端 (axios 单例)
 *
 * 拦截器责任:
 *  1. 注入 X-API-Key (从 auth store 取)
 *  2. 注入 X-Trace-Id (前端发起的请求生成, 服务端会回写到响应 header)
 *  3. 响应 trace-id 同步回 trace store (供顶栏徽标显示)
 *  4. 错误统一走 normalizeError → BizError
 *
 * X-Purge-Api-Key 不在这里注入, 它是 per-call 的, 通过 PurgeOpts 参数传入 (见 shared/http/purgeKey.ts)。
 */
import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios';
import { normalizeError } from './error';
import { BizError, isUnifiedResult } from './types';

/** 简易 UUID v4 (避免拉 uuid 依赖) */
function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/** 客户端单例 */
export const http: AxiosInstance = axios.create({
  baseURL: '/',
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
});

/** 由 main.ts 在 pinia/router 装配完成后注入, 解开循环依赖 */
interface InterceptorBindings {
  getApiKey: () => string | null;
  onTraceId: (traceId: string) => void;
}

let bindings: InterceptorBindings | null = null;

export function bindHttpInterceptors(b: InterceptorBindings): void {
  bindings = b;
}

http.interceptors.request.use(config => {
  const apiKey = bindings?.getApiKey();
  if (apiKey) {
    config.headers.set('X-API-Key', apiKey);
  }
  if (!config.headers.has('X-Trace-Id')) {
    config.headers.set('X-Trace-Id', 'tr-' + uuid().slice(0, 8));
  }
  return config;
});

http.interceptors.response.use(
  resp => {
    const tid = resp.headers['x-trace-id'];
    if (tid && bindings) bindings.onTraceId(String(tid));

    // 解包 UnifiedResult: 大部分 /admin/** 端点都走这层包裹
    // health/liveness, health/readiness 等不走 UnifiedResult 的端点保持原样
    if (isUnifiedResult(resp.data)) {
      if (!resp.data.success) {
        throw new BizError({
          code: resp.data.code,
          message: resp.data.message,
          httpStatus: resp.status,
          traceId: resp.data.traceId,
        });
      }
      resp.data = resp.data.data;
    }
    return resp;
  },
  err => Promise.reject(normalizeError(err)),
);

/** 一次性 header 注入辅助 (用于 X-Purge-Api-Key 这种敏感 per-call header) */
export function withHeaders(headers: Record<string, string>): AxiosRequestConfig {
  return { headers };
}
