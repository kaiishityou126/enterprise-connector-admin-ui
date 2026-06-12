<script setup lang="ts">
/**
 * Danger Zone · 软删恢复 + 物理删除集中入口
 *
 * 三个 tab: 租户 / 数据源 / 模板
 *
 * 后端 list 端点支持 ?deleted=true (回收站语义, 只返回软删项, 绕开 Flex 逻辑删除过滤):
 *   - 租户 / 模板: 分页返回 Page
 *   - 数据源: 按租户返回 List; 软删数据源可能挂在活租户下 (软删不级联),
 *     故 fan-out 用活租户清单, 再逐租户查 deleted=true。
 * 行内 restore 调各自 restore 端点; purge 走 usePurge 仪式。
 */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuery, useMutation, useQueryClient, useQueries } from '@tanstack/vue-query';
import {
  tenantsApi,
  datasourcesApi,
  templatesApi,
  type TenantConfig,
  type TenantDatasource,
  type ActionTemplate,
} from '@shared/api';
import { EcEmpty, EcPill, EcDialectPill } from '@shared/components';
import { useToast } from '@shared/composables/useToast';
import { usePurge } from '@shared/composables/usePurge';
import { formatDatetime } from '@shared/utils/format';
import { registerDangerZoneLocale } from './locales';

registerDangerZoneLocale();
const { t } = useI18n();
const toast = useToast();
const purge = usePurge();
const qc = useQueryClient();

type TabKey = 'tenants' | 'datasources' | 'templates';
const activeTab = ref<TabKey>('tenants');

/* ─────────────── 数据 ─────────────── */

const deletedTenantsQuery = useQuery({
  queryKey: ['tenants', 'list', 'deleted'] as const,
  queryFn: () => tenantsApi.list({ page: 1, size: 200, deleted: true }),
  staleTime: 30_000,
  enabled: computed(() => activeTab.value === 'tenants'),
});

const templatesQuery = useQuery({
  queryKey: ['templates', 'list', 'deleted'] as const,
  queryFn: () => templatesApi.list({ page: 1, size: 500, deleted: true }),
  staleTime: 30_000,
  enabled: computed(() => activeTab.value === 'templates'),
});

/**
 * datasources 回收站: 软删数据源可能挂在仍存活的租户下 (软删租户不级联其下属),
 * 所以 fan-out 的租户清单用「活租户列表」, 再对每个租户查 deleted=true 的数据源。
 * 单独的 queryKey, 不和 /tenants 主列表或软删租户 tab 共享缓存。
 */
const tenantsForDsQuery = useQuery({
  queryKey: ['tenants', 'list', 'dz-alive'] as const,
  queryFn: () => tenantsApi.list({ page: 1, size: 200 }),
  staleTime: 30_000,
  enabled: computed(() => activeTab.value === 'datasources'),
});
const tenantsForDs = computed<TenantConfig[]>(() => tenantsForDsQuery.data.value?.records ?? []);
const dsQueries = useQueries({
  queries: computed(() =>
    activeTab.value === 'datasources'
      ? tenantsForDs.value.map(tn => ({
          queryKey: ['datasources', 'list', tn.tenantId, 'deleted'] as const,
          queryFn: () => datasourcesApi.list(tn.tenantId, { deleted: true }),
          staleTime: 30_000,
        }))
      : [],
  ),
});

/* ─────────────── 后端按 deleted=true 已只返回软删项, 前端直接用 ─────────────── */

const deletedTenants = computed<TenantConfig[]>(
  () => deletedTenantsQuery.data.value?.records ?? [],
);

interface DsRow { tenant: TenantConfig; ds: TenantDatasource }
const deletedDatasources = computed<DsRow[]>(() => {
  const out: DsRow[] = [];
  dsQueries.value.forEach((q, i) => {
    const tn = tenantsForDs.value[i];
    if (!tn || !q.data) return;
    for (const ds of q.data) out.push({ tenant: tn, ds });
  });
  return out;
});

const deletedTemplates = computed<ActionTemplate[]>(
  () => templatesQuery.data.value?.records ?? [],
);

const tabLoading = computed(() => {
  if (activeTab.value === 'tenants')    return deletedTenantsQuery.isLoading.value;
  if (activeTab.value === 'templates')  return templatesQuery.isLoading.value;
  return tenantsForDsQuery.isLoading.value || dsQueries.value.some(q => q.isLoading);
});

/* ─────────────── Mutations ─────────────── */

const restoreTenantMutation = useMutation({
  mutationFn: (tid: string) => tenantsApi.restore(tid),
  onSuccess: () => {
    toast.ok(t('danger-zone.toastRestored'));
    qc.invalidateQueries({ queryKey: ['tenants'] });
  },
  onError: (err: Error) => toast.fromError(err),
});

const restoreDsMutation = useMutation({
  mutationFn: (v: { tid: string; dsName: string }) =>
    datasourcesApi.restore(v.tid, v.dsName),
  onSuccess: (_d, v) => {
    toast.ok(t('danger-zone.toastRestored'));
    qc.invalidateQueries({ queryKey: ['datasources', 'list', v.tid] });
  },
  onError: (err: Error) => toast.fromError(err),
});

const restoreTplMutation = useMutation({
  mutationFn: (id: number) => templatesApi.restore(id),
  onSuccess: () => {
    toast.ok(t('danger-zone.toastRestored'));
    qc.invalidateQueries({ queryKey: ['templates'] });
  },
  onError: (err: Error) => toast.fromError(err),
});

/* ─────────────── purge wrappers ─────────────── */

async function purgeTenantRow(tn: TenantConfig): Promise<void> {
  const ok = await purge({
    title: t('danger-zone.purgeTitleTenant'),
    subject: `${tn.tenantId} · ${tn.tenantName}`,
    expectedId: tn.tenantId,
    cascade: [{ count: '—', label: t('danger-zone.purgeCascadeMsg') }],
    execute: purgeKey => tenantsApi.purge(tn.tenantId, { purgeKey }),
  });
  if (ok) {
    toast.ok(t('danger-zone.toastPurged'));
    qc.invalidateQueries({ queryKey: ['tenants'] });
  }
}

async function purgeDsRow(row: DsRow): Promise<void> {
  const ok = await purge({
    title: t('danger-zone.purgeTitleDs'),
    subject: `${row.tenant.tenantId} · ${row.ds.dsName}`,
    expectedId: row.ds.dsName,
    cascade: [{ count: '—', label: t('danger-zone.purgeCascadeMsg') }],
    execute: purgeKey => datasourcesApi.purge(row.tenant.tenantId, row.ds.dsName, { purgeKey }),
  });
  if (ok) {
    toast.ok(t('danger-zone.toastPurged'));
    qc.invalidateQueries({ queryKey: ['datasources', 'list', row.tenant.tenantId] });
  }
}

async function purgeTplRow(tpl: ActionTemplate): Promise<void> {
  const ok = await purge({
    title: t('danger-zone.purgeTitleTpl'),
    subject: `#${tpl.templateId} · ${tpl.action} (${tpl.accessType})`,
    expectedId: String(tpl.templateId),
    cascade: [{ count: '—', label: t('danger-zone.purgeCascadeMsg') }],
    execute: purgeKey => templatesApi.purge(tpl.templateId, { purgeKey }),
  });
  if (ok) {
    toast.ok(t('danger-zone.toastPurged'));
    qc.invalidateQueries({ queryKey: ['templates'] });
  }
}

/* ─────────────── helpers ─────────────── */

/** 空态里的「去资源页」泛跳转 (不带 tid; 软删项的逐条跳详情已移除——详情页本就过滤软删项) */
function jumpTo(tab: TabKey): void {
  if (tab === 'tenants') window.location.hash = '#/tenants';
  if (tab === 'datasources') window.location.hash = '#/datasources';
  if (tab === 'templates') window.location.hash = '#/templates';
}

function refetchCurrent(): void {
  if (activeTab.value === 'tenants') deletedTenantsQuery.refetch();
  else if (activeTab.value === 'templates') templatesQuery.refetch();
  else { tenantsForDsQuery.refetch(); dsQueries.value.forEach(q => q.refetch()); }
}
</script>

<template>
  <main class="dz">
    <header class="dz__head">
      <div>
        <h1 class="dz__title">{{ t('danger-zone.title') }}</h1>
        <span class="dz__sub mono">{{ t('danger-zone.subtitle') }}</span>
      </div>
      <button class="btn-line" @click="refetchCurrent">{{ t('danger-zone.reload') }}</button>
    </header>

    <p class="dz__warn mono">⚠ {{ t('danger-zone.warn') }}</p>

    <nav class="dz-tabs mono">
      <button :class="{ 'is-active': activeTab === 'tenants' }" @click="activeTab = 'tenants'">
        {{ t('danger-zone.tabTenants') }} <span v-if="deletedTenants.length">· {{ deletedTenants.length }}</span>
      </button>
      <button :class="{ 'is-active': activeTab === 'datasources' }" @click="activeTab = 'datasources'">
        {{ t('danger-zone.tabDatasources') }} <span v-if="deletedDatasources.length">· {{ deletedDatasources.length }}</span>
      </button>
      <button :class="{ 'is-active': activeTab === 'templates' }" @click="activeTab = 'templates'">
        {{ t('danger-zone.tabTemplates') }} <span v-if="deletedTemplates.length">· {{ deletedTemplates.length }}</span>
      </button>
    </nav>

    <div class="dz-body">
      <div v-if="tabLoading" class="dz__state mono">{{ t('danger-zone.loading') }}</div>

      <!-- ─── tenants tab ─── -->
      <template v-else-if="activeTab === 'tenants'">
        <EcEmpty v-if="!deletedTenants.length" size="lg" :text="t('danger-zone.empty')">
          <template #action>
            <p class="dz__empty-hint mono">{{ t('danger-zone.emptyHint') }}</p>
            <button class="btn-line" @click="jumpTo('tenants')">→ /tenants</button>
          </template>
        </EcEmpty>
        <table v-else class="dz-table mono">
          <thead>
            <tr>
              <th>{{ t('danger-zone.colSubject') }}</th>
              <th>{{ t('danger-zone.colDeletedAt') }}</th>
              <th>{{ t('danger-zone.colActions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="tn in deletedTenants" :key="tn.tenantId">
              <td>
                <span class="cell-id">{{ tn.tenantId }}</span>
                <span class="cell-name">{{ tn.tenantName }}</span>
                <EcPill v-if="tn.tier === 'PREMIUM'" kind="tier-premium">PREMIUM</EcPill>
                <EcPill v-else kind="tier-std">STD</EcPill>
              </td>
              <td class="cell-dim">{{ formatDatetime(tn.updatedAt) }}</td>
              <td class="cell-actions">
                <button class="btn-line" @click="restoreTenantMutation.mutate(tn.tenantId)">{{ t('danger-zone.btnRestore') }}</button>
                <button class="btn-line btn-line--purge" @click="purgeTenantRow(tn)">{{ t('danger-zone.btnPurge') }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </template>

      <!-- ─── datasources tab ─── -->
      <template v-else-if="activeTab === 'datasources'">
        <EcEmpty v-if="!deletedDatasources.length" size="lg" :text="t('danger-zone.empty')">
          <template #action>
            <p class="dz__empty-hint mono">{{ t('danger-zone.emptyHint') }}</p>
            <button class="btn-line" @click="jumpTo('datasources')">→ /datasources</button>
          </template>
        </EcEmpty>
        <table v-else class="dz-table mono">
          <thead>
            <tr>
              <th>{{ t('danger-zone.colSubject') }}</th>
              <th>{{ t('danger-zone.colDeletedAt') }}</th>
              <th>{{ t('danger-zone.colActions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in deletedDatasources" :key="row.tenant.tenantId + '/' + row.ds.dsName">
              <td>
                <span class="cell-id">{{ row.tenant.tenantId }} / {{ row.ds.dsName }}</span>
                <EcDialectPill :dialect="row.ds.accessType" />
              </td>
              <td class="cell-dim">{{ formatDatetime(row.ds.updatedAt) }}</td>
              <td class="cell-actions">
                <button class="btn-line" @click="restoreDsMutation.mutate({ tid: row.tenant.tenantId, dsName: row.ds.dsName })">{{ t('danger-zone.btnRestore') }}</button>
                <button class="btn-line btn-line--purge" @click="purgeDsRow(row)">{{ t('danger-zone.btnPurge') }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </template>

      <!-- ─── templates tab ─── -->
      <template v-else>
        <EcEmpty v-if="!deletedTemplates.length" size="lg" :text="t('danger-zone.empty')">
          <template #action>
            <p class="dz__empty-hint mono">{{ t('danger-zone.emptyHint') }}</p>
            <button class="btn-line" @click="jumpTo('templates')">→ /templates</button>
          </template>
        </EcEmpty>
        <table v-else class="dz-table mono">
          <thead>
            <tr>
              <th>{{ t('danger-zone.colSubject') }}</th>
              <th>{{ t('danger-zone.colDeletedAt') }}</th>
              <th>{{ t('danger-zone.colActions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="tpl in deletedTemplates" :key="tpl.templateId">
              <td>
                <span class="cell-id">#{{ tpl.templateId }} · {{ tpl.action }}</span>
                <EcDialectPill :dialect="tpl.accessType" />
                <span class="cell-name">{{ tpl.name }}</span>
              </td>
              <td class="cell-dim">{{ formatDatetime(tpl.updatedAt) }}</td>
              <td class="cell-actions">
                <button class="btn-line" @click="restoreTplMutation.mutate(tpl.templateId)">{{ t('danger-zone.btnRestore') }}</button>
                <button class="btn-line btn-line--purge" @click="purgeTplRow(tpl)">{{ t('danger-zone.btnPurge') }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </template>
    </div>
  </main>
</template>

<style scoped>
.dz { padding: var(--s-5) var(--s-6); }

.dz__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--s-4);
  margin-bottom: var(--s-3);
  padding-bottom: var(--s-3);
  border-bottom: 1px solid var(--line-soft);
}
.dz__title {
  font-family: var(--font-display);
  font-size: var(--fs-h1);
  font-weight: 500;
  letter-spacing: -0.015em;
  margin: 0 0 var(--s-1);
  color: var(--status-purge);
}
.dz__sub {
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
  letter-spacing: 0.06em;
}

.dz__warn {
  margin: 0 0 var(--s-4);
  padding: var(--s-3) var(--s-4);
  color: var(--status-purge);
  font-size: var(--fs-xsmall);
  background: rgba(255, 59, 48, 0.05);
  border: 1px solid rgba(255, 59, 48, 0.25);
  border-radius: var(--r-sm);
  line-height: 1.6;
}

.dz-tabs {
  display: flex;
  gap: 0;
  border-bottom: 1px solid var(--line-soft);
  margin-bottom: var(--s-4);
}
.dz-tabs button {
  background: transparent;
  border: 0;
  color: var(--fg-muted);
  font-family: var(--font-mono);
  font-size: var(--fs-xsmall);
  letter-spacing: 0.1em;
  padding: 10px var(--s-4);
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: color 120ms, border-color 120ms;
  text-transform: uppercase;
}
.dz-tabs button:hover { color: var(--fg-secondary); }
.dz-tabs button.is-active {
  color: var(--accent);
  border-bottom-color: var(--accent);
}

.dz-body { min-height: 320px; }
.dz__state {
  padding: var(--s-6);
  color: var(--fg-muted);
  text-align: center;
}

.dz__empty-hint {
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
  max-width: 540px;
  margin: var(--s-3) auto;
  line-height: 1.6;
  text-align: left;
}

/* ─── 表格 ─── */
.dz-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fs-small);
  background: var(--bg-elev-1);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  overflow: hidden;
}
.dz-table thead th {
  text-align: left;
  padding: 8px var(--s-4);
  color: var(--fg-muted);
  font-weight: 400;
  font-size: var(--fs-xsmall);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  border-bottom: 1px solid var(--line-soft);
  background: var(--bg-base);
}
.dz-table tbody td {
  padding: 10px var(--s-4);
  border-bottom: 1px solid var(--line-soft);
  vertical-align: middle;
  color: var(--fg-primary);
}
.dz-table tbody tr:last-child td { border-bottom: 0; }
.dz-table tbody tr:hover { background: rgba(255,255,255,0.02); }

.cell-id { color: var(--fg-primary); font-weight: 500; margin-right: 8px; }
.cell-name { color: var(--fg-secondary); margin-right: 8px; font-family: var(--font-body, inherit); }
.cell-dim { color: var(--fg-muted); }
.cell-actions {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}

/* ─── 按钮 ─── */
.btn-line {
  background: transparent;
  border: 1px solid var(--line-strong);
  color: var(--fg-primary);
  font-family: var(--font-mono);
  font-size: var(--fs-xsmall);
  padding: 4px 10px;
  border-radius: var(--r-sm);
  cursor: pointer;
  letter-spacing: 0.06em;
  transition: border-color 120ms, color 120ms;
  min-height: 26px;
}
.btn-line:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); }
.btn-line:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-line--purge {
  border-color: var(--status-purge);
  color: var(--status-purge);
}
.btn-line--purge:hover { background: var(--status-purge); color: #fff; }
</style>
