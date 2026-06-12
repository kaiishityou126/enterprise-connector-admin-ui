/**
 * Spring Boot Actuator · 可观测指标读取
 *
 * 后端暴露: management.endpoints.web.exposure.include = health,info,prometheus,metrics
 * 端点无需 X-API-Key (后端 AuthInterceptor 放行 /actuator/**), 不走 UnifiedResult 包裹。
 *
 * 注意: connector.* / resilience4j.ratelimiter.* 是 Micrometer 惰性注册指标,
 *   首次业务请求前不存在, 读取要按 metricSafe 容错 (404 → null), 不能当错误抛。
 *   http.server.* / process.* / jvm.* 是 Spring/JVM 自带, 始终存在。
 */
import { http } from '@shared/http/client';

/** actuator /metrics/{name} 单指标响应 */
export interface MetricResponse {
  name: string;
  description?: string;
  baseUnit?: string;
  measurements: Array<{ statistic: string; value: number }>;
  availableTags: Array<{ tag: string; values: string[] }>;
}

/** 把 ?tag=k:v 数组拼成 actuator 要求的 query 形式 */
function tagParams(tags?: Record<string, string>): URLSearchParams | undefined {
  if (!tags) return undefined;
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(tags)) p.append('tag', `${k}:${v}`);
  return p;
}

export const actuatorApi = {
  /**
   * 读单个指标. 指标不存在 (惰性未注册) 返回 null, 调用方据此显示 '—'。
   * tags 用于按维度筛选, 如 { status: 'RUNNING' }。
   */
  metric: async (name: string, tags?: Record<string, string>): Promise<MetricResponse | null> => {
    try {
      const r = await http.get<MetricResponse>(`/actuator/metrics/${name}`, {
        params: tagParams(tags),
      });
      return r.data;
    } catch {
      // 404 (指标未注册) / 网络错误都按"无数据"处理, 不污染页面错误态
      return null;
    }
  },

  /** /actuator/info · build/git 信息 (后端未配 build-info 时返回 {}) */
  info: async (): Promise<Record<string, unknown>> => {
    try {
      const r = await http.get<Record<string, unknown>>('/actuator/info');
      return r.data ?? {};
    } catch {
      return {};
    }
  },
};

/** 取指标的某个 statistic 值 (默认第一个 measurement)。无则 null。 */
export function statValue(m: MetricResponse | null, statistic?: string): number | null {
  if (!m || m.measurements.length === 0) return null;
  if (!statistic) return m.measurements[0]!.value;
  const hit = m.measurements.find(x => x.statistic === statistic);
  return hit ? hit.value : null;
}
