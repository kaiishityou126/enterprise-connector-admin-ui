/**
 * 后端错误响应 → BizError 规范化
 *
 * 后端 ErrorResponse 形态(参考 Spring Boot @RestControllerAdvice):
 *   { code, message, details?, traceId? }
 * AxiosError 的 response.data 可能是 ErrorResponse 也可能是裸字符串/HTML/超时,
 * 这里统一归一为 BizError 抛出给业务层。
 */
import type { AxiosError } from 'axios';
import { isAxiosError } from 'axios';
import { BizError, type ErrorResponse } from './types';

export function normalizeError(err: unknown): BizError {
  if (err instanceof BizError) return err;

  if (isAxiosError(err)) {
    return fromAxios(err);
  }

  if (err instanceof Error) {
    return new BizError({
      code: 'UNKNOWN',
      message: err.message || 'Unknown error',
      httpStatus: 0,
    });
  }

  return new BizError({
    code: 'UNKNOWN',
    message: String(err),
    httpStatus: 0,
  });
}

function fromAxios(err: AxiosError): BizError {
  // 网络层 (没拿到 response)
  if (!err.response) {
    const isTimeout = err.code === 'ECONNABORTED' || /timeout/i.test(err.message);
    return new BizError({
      code: isTimeout ? 'TIMEOUT' : 'NETWORK',
      message: err.message,
      httpStatus: 0,
    });
  }

  const status = err.response.status;
  const data = err.response.data as ErrorResponse | string | undefined;

  // 后端规范化 ErrorResponse
  if (data && typeof data === 'object' && 'code' in data && 'message' in data) {
    return new BizError({
      code: (data as ErrorResponse).code,
      message: (data as ErrorResponse).message,
      details: (data as ErrorResponse).details,
      traceId: (data as ErrorResponse).traceId,
      httpStatus: status,
    });
  }

  // 兜底: 用 HTTP status 推 code
  return new BizError({
    code: codeFromStatus(status),
    message: typeof data === 'string' ? data : err.message,
    httpStatus: status,
  });
}

function codeFromStatus(status: number): string {
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 409) return 'CONFLICT';
  if (status === 429) return 'RATE_LIMITED';
  if (status >= 500) return 'SERVER_ERROR';
  return 'HTTP_' + status;
}
