/**
 * API barrel · 集中 export 所有后端接口
 *
 * 共 36 个后端端点, 全量覆盖如下 (详情见 docs/API_COVERAGE.md):
 *   AdminTenantController        · 8  → tenantsApi
 *   AdminActionConfigController  · 6  → actionConfigsApi
 *   AdminDatasourceController    · 7  → datasourcesApi
 *   AdminTemplateController      · 7  → templatesApi
 *   AdminTaskController          · 2  → tasksApi
 *   AdminDictController          · 3  → dictApi
 *   HealthController             · 2  → healthApi
 *   McpWebhookController         · 1  → (server-internal, no UI)
 *   合计                            36
 *
 * 使用方式 (views 层):
 *   import { tenantsApi } from '@shared/api';
 *   const page = await tenantsApi.list({ page: 1, size: 20 });
 */
export { tenantsApi }       from './tenants';
export { actionConfigsApi } from './actionConfigs';
export { datasourcesApi }   from './datasources';
export { templatesApi }     from './templates';
export { tasksApi }         from './tasks';
export { dictApi }          from './dict';
export { healthApi }        from './health';
export { actuatorApi, statValue } from './metrics';

export type * from './tenants';
export type * from './actionConfigs';
export type * from './datasources';
export type * from './templates';
export type * from './tasks';
export type * from './dict';
export type * from './health';
export type * from './metrics';
