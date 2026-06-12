/**
 * 通用 HTTP 类型 (与后端契约对齐)
 *
 * 后端 mybatis-flex Page 结构:
 *   { records: T[], totalRow: number, pageNumber: number, pageSize: number }
 * 后端业务错误:
 *   { code: string, message: string, details?: unknown, traceId?: string }
 */

/** 分页响应 (对齐 mybatis-flex Page<T>) */
export interface Page<T> {
  records: T[];
  totalRow: number;
  pageNumber: number;
  pageSize: number;
  totalPage: number;
}

/** 分页请求参数 (mybatis-flex 1-based) */
export interface PageParams {
  page?: number;
  size?: number;
}

/** 后端规范化错误 */
export interface ErrorResponse {
  code: string;
  message: string;
  details?: unknown;
  traceId?: string;
}

/** 业务错误 (前端 throw 的包装) */
export class BizError extends Error {
  override readonly name = 'BizError';
  readonly code: string;
  readonly httpStatus: number;
  readonly traceId?: string;
  readonly details?: unknown;

  constructor(opts: {
    code: string;
    message: string;
    httpStatus: number;
    traceId?: string;
    details?: unknown;
  }) {
    super(opts.message);
    this.code = opts.code;
    this.httpStatus = opts.httpStatus;
    this.traceId = opts.traceId;
    this.details = opts.details;
  }
}

/** purge 请求的额外 header 参数 */
export interface PurgeOpts {
  purgeKey: string;
}

/**
 * 后端 UnifiedResult 包裹结构. 大部分 /admin/** 端点都走这个.
 * health/liveness, health/readiness 例外, 直接返业务对象.
 *
 * 解包由 http client 的 response interceptor 处理:
 *   success=true  → 返 data
 *   success=false → throw BizError (HTTP 200 也算业务失败)
 */
export interface UnifiedResult<T = unknown> {
  success: boolean;
  code: string;
  message: string;
  data?: T;
  timestamp: number;
  taskId?: string;
  traceId?: string;
}

export function isUnifiedResult(x: unknown): x is UnifiedResult {
  return (
    typeof x === 'object' &&
    x !== null &&
    'success' in x &&
    typeof (x as { success: unknown }).success === 'boolean' &&
    'code' in x
  );
}
