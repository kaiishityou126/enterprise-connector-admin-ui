<script setup lang="ts">
/**
 * Datasources · 两栏 (租户列表 / ds 表格 + 右抽屉表单)
 *
 * 端点覆盖 (本 view, 7/7 完整):
 *   1.     GET  /admin/tenants                       左栏列表
 *   20.    GET  /admin/datasources/{tid}             右栏 ds 列表
 *   22.    POST /admin/datasources/{tid}/{ds}        创建
 *   23.    PUT  /admin/datasources/{tid}/{ds}        更新
 *   24.    DEL  /admin/datasources/{tid}/{ds}        软删
 *   25.    POST /admin/datasources/{tid}/{ds}/restore 恢复
 *   26.    DEL  /admin/datasources/{tid}/{ds}/purge   物理删 (X-Purge-Api-Key)
 *
 * 密码字段:
 *   - 后端 list 接口已剥离 dbPasswordEnc/apiTokenEnc, 前端永远拿不到原值
 *   - 创建: dbPassword/apiToken 必填(API + NONE 除外)
 *   - 编辑: 留空 = 不改, 填了才走 PUT 更新
 */
import { computed, ref, watch, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuery, useMutation, useQueryClient } from '@tanstack/vue-query';
import {
  tenantsApi,
  datasourcesApi,
  type TenantConfig,
  type TenantDatasource,
  type AccessType,
  type ApiAuthType,
  type DatasourceCreateRequest,
  type DatasourceUpdateRequest,
} from '@shared/api';
import { EcEmpty, EcPill, EcDialectPill, EcStatusDot } from '@shared/components';
import { useToast } from '@shared/composables/useToast';
import { usePurge } from '@shared/composables/usePurge';
import { formatDatetime } from '@shared/utils/format';
import { registerDatasourcesLocale } from './locales';

registerDatasourcesLocale();
const { t } = useI18n();
const toast = useToast();
const purge = usePurge();
const qc = useQueryClient();

/* ─────────────── 状态 ─────────────── */

const search = ref('');
const selectedTenantId = ref<string | null>(null);

type DrawerMode = 'create' | 'edit';
const drawerMode = ref<DrawerMode | null>(null);
const drawerDs = ref<TenantDatasource | null>(null);

/* ─────────────── 数据查询 ─────────────── */

const tenantsQuery = useQuery({
  queryKey: ['tenants', 'list'] as const,
  queryFn: () => tenantsApi.list({ page: 1, size: 200 }),
  staleTime: 30_000,
});

const filteredTenants = computed<TenantConfig[]>(() => {
  const records = tenantsQuery.data.value?.records ?? [];
  const kw = search.value.trim().toLowerCase();
  if (!kw) return records;
  return records.filter(
    x => x.tenantId.toLowerCase().includes(kw) || x.tenantName.toLowerCase().includes(kw),
  );
});

const selectedTenant = computed<TenantConfig | null>(() =>
  selectedTenantId.value
    ? filteredTenants.value.find(x => x.tenantId === selectedTenantId.value) ?? null
    : null,
);

const dsQuery = useQuery({
  queryKey: computed(() => ['datasources', 'list', selectedTenantId.value] as const),
  queryFn: () => datasourcesApi.list(selectedTenantId.value!),
  enabled: computed(() => !!selectedTenantId.value),
  staleTime: 30_000,
});

/* ─────────────── 选中 + URL hash ─────────────── */

function selectTenant(id: string): void {
  selectedTenantId.value = id;
  window.location.hash = `#/datasources?tid=${encodeURIComponent(id)}`;
}

function syncFromHash(): void {
  const m = window.location.hash.match(/tid=([^&]+)/);
  if (m && m[1]) selectedTenantId.value = decodeURIComponent(m[1]);
}

onMounted(() => {
  syncFromHash();
  window.addEventListener('hashchange', syncFromHash);
});

/* ─────────────── 抽屉表单字段 ─────────────── */

const fDsName = ref('');
const fAccessType = ref<AccessType>('POSTGRES');
const fDbUrl = ref('');
const fDbUsername = ref('');
const fDbPassword = ref('');
const fDbDriver = ref('');
const fApiBaseUrl = ref('');
const fApiAuthType = ref<ApiAuthType>('NONE');
const fApiToken = ref('');
const fApiHeadersRaw = ref('');

const drawerOpen = computed(() => drawerMode.value !== null);
const isDbType = computed(() => fAccessType.value !== 'API');

/** 方言 → 标准 JDBC 驱动类名. 后端 validateForAccessType 强制要求显式 driver (不做 SPI 自动推断, 避免 HikariCP 选错驱动) */
const DRIVER_BY_TYPE: Record<Exclude<AccessType, 'API'>, string> = {
  POSTGRES:  'org.postgresql.Driver',
  MYSQL:     'com.mysql.cj.jdbc.Driver',
  ORACLE:    'oracle.jdbc.OracleDriver',
  SQLSERVER: 'com.microsoft.sqlserver.jdbc.SQLServerDriver',
};
const KNOWN_DRIVERS = new Set<string>(Object.values(DRIVER_BY_TYPE));

function openCreate(): void {
  drawerMode.value = 'create';
  drawerDs.value = null;
  fDsName.value = '';
  fAccessType.value = 'POSTGRES';
  fDbUrl.value = '';
  fDbUsername.value = '';
  fDbPassword.value = '';
  fDbDriver.value = DRIVER_BY_TYPE.POSTGRES;
  fApiBaseUrl.value = '';
  fApiAuthType.value = 'NONE';
  fApiToken.value = '';
  fApiHeadersRaw.value = '';
}

function openEdit(ds: TenantDatasource): void {
  drawerMode.value = 'edit';
  drawerDs.value = ds;
  fDsName.value = ds.dsName;
  fAccessType.value = ds.accessType;
  fDbUrl.value = ds.dbUrl ?? '';
  fDbUsername.value = ds.dbUsername ?? '';
  fDbPassword.value = '';
  fDbDriver.value = ds.dbDriver ?? '';
  fApiBaseUrl.value = ds.apiBaseUrl ?? '';
  fApiAuthType.value = ds.apiAuthType ?? 'NONE';
  fApiToken.value = '';
  fApiHeadersRaw.value = ds.apiHeaders
    ? Object.entries(ds.apiHeaders).map(([k, v]) => `${k}: ${v}`).join('\n')
    : '';
}

function closeDrawer(): void {
  drawerMode.value = null;
  drawerDs.value = null;
  fDbPassword.value = '';
  fApiToken.value = '';
}

/** 将 'Key: Value' 多行文本解析成对象, 空 / 不合规行跳过 */
function parseHeaders(raw: string): Record<string, string> | undefined {
  const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) return undefined;
  const out: Record<string, string> = {};
  for (const line of lines) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const k = line.slice(0, idx).trim();
    const v = line.slice(idx + 1).trim();
    if (k) out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

/** 校验: 必填字段 + 类型相关字段 */
const formValid = computed<boolean>(() => {
  if (!fDsName.value.trim()) return false;
  if (isDbType.value) {
    if (!fDbUrl.value.trim() || !fDbUsername.value.trim()) return false;
    if (!fDbDriver.value.trim()) return false;
    if (drawerMode.value === 'create' && !fDbPassword.value.trim()) return false;
  } else {
    if (!fApiBaseUrl.value.trim()) return false;
    if (drawerMode.value === 'create' && fApiAuthType.value !== 'NONE' && !fApiToken.value.trim()) return false;
  }
  return true;
});

/* ─────────────── Mutations ─────────────── */

const createMutation = useMutation({
  mutationFn: (vars: { tid: string; dsName: string; body: DatasourceCreateRequest }) =>
    datasourcesApi.create(vars.tid, vars.dsName, vars.body),
  onSuccess: () => {
    toast.ok(t('datasources.toastCreated'));
    closeDrawer();
    qc.invalidateQueries({ queryKey: ['datasources', 'list', selectedTenantId.value] });
  },
  onError: (err: Error) => toast.fromError(err),
});

const updateMutation = useMutation({
  mutationFn: (vars: { tid: string; dsName: string; body: DatasourceUpdateRequest }) =>
    datasourcesApi.update(vars.tid, vars.dsName, vars.body),
  onSuccess: () => {
    toast.ok(t('datasources.toastUpdated'));
    closeDrawer();
    qc.invalidateQueries({ queryKey: ['datasources', 'list', selectedTenantId.value] });
  },
  onError: (err: Error) => toast.fromError(err),
});

const toggleEnabledMutation = useMutation({
  mutationFn: (vars: { tid: string; dsName: string; enabled: boolean }) =>
    datasourcesApi.update(vars.tid, vars.dsName, { enabled: vars.enabled }),
  onSuccess: () => {
    toast.ok(t('datasources.toastUpdated'));
    qc.invalidateQueries({ queryKey: ['datasources', 'list', selectedTenantId.value] });
  },
  onError: (err: Error) => toast.fromError(err),
});

const softDelMutation = useMutation({
  mutationFn: (vars: { tid: string; dsName: string }) =>
    datasourcesApi.softDelete(vars.tid, vars.dsName),
  onSuccess: () => {
    toast.ok(t('datasources.toastSoftDeleted'));
    qc.invalidateQueries({ queryKey: ['datasources', 'list', selectedTenantId.value] });
  },
  onError: (err: Error) => toast.fromError(err),
});

const restoreMutation = useMutation({
  mutationFn: (vars: { tid: string; dsName: string }) =>
    datasourcesApi.restore(vars.tid, vars.dsName),
  onSuccess: () => {
    toast.ok(t('datasources.toastRestored'));
    qc.invalidateQueries({ queryKey: ['datasources', 'list', selectedTenantId.value] });
  },
  onError: (err: Error) => toast.fromError(err),
});

/* ─────────────── Submit ─────────────── */

function buildBody(): DatasourceCreateRequest | DatasourceUpdateRequest {
  if (isDbType.value) {
    const body: DatasourceCreateRequest = {
      accessType: fAccessType.value,
      dbUrl: fDbUrl.value.trim(),
      dbUsername: fDbUsername.value.trim(),
      dbDriver: fDbDriver.value.trim() || undefined,
    };
    if (fDbPassword.value.trim()) body.dbPassword = fDbPassword.value;
    return body;
  }
  const body: DatasourceCreateRequest = {
    accessType: 'API',
    apiBaseUrl: fApiBaseUrl.value.trim(),
    apiAuthType: fApiAuthType.value,
    apiHeaders: parseHeaders(fApiHeadersRaw.value),
  };
  if (fApiToken.value.trim()) body.apiToken = fApiToken.value;
  return body;
}

function submit(): void {
  if (!selectedTenantId.value || !formValid.value) return;
  if (drawerMode.value === 'create') {
    createMutation.mutate({
      tid: selectedTenantId.value,
      dsName: fDsName.value.trim(),
      body: buildBody() as DatasourceCreateRequest,
    });
  } else if (drawerMode.value === 'edit' && drawerDs.value) {
    updateMutation.mutate({
      tid: selectedTenantId.value,
      dsName: drawerDs.value.dsName,
      body: buildBody() as DatasourceUpdateRequest,
    });
  }
}

/* ─────────────── purge ─────────────── */

async function onPurge(ds: TenantDatasource): Promise<void> {
  if (!selectedTenantId.value) return;
  const tid = selectedTenantId.value;
  const ok = await purge({
    title: t('datasources.purgeTitle'),
    subject: `${tid} · ${ds.dsName}`,
    expectedId: ds.dsName,
    cascade: [{ count: '—', label: t('datasources.purgeCascadeMsg') }],
    execute: purgeKey => datasourcesApi.purge(tid, ds.dsName, { purgeKey }),
  });
  if (ok) {
    toast.ok(t('datasources.toastPurged'));
    qc.invalidateQueries({ queryKey: ['datasources', 'list', tid] });
  }
}

/* ─────────────── helpers ─────────────── */

function dsTarget(ds: TenantDatasource): string {
  if (ds.accessType === 'API') return ds.apiBaseUrl ?? '—';
  return ds.dbUrl ?? '—';
}

function dsUser(ds: TenantDatasource): string {
  if (ds.accessType === 'API') return ds.apiAuthType ?? 'NONE';
  return ds.dbUsername ?? '—';
}

watch(selectedTenantId, () => {
  closeDrawer();
});

/* create 模式切方言时自动填该方言标准驱动类名; 用户已改成自定义值 (非已知默认) 则保留 */
watch(fAccessType, type => {
  if (drawerMode.value !== 'create' || type === 'API') return;
  const cur = fDbDriver.value.trim();
  if (!cur || KNOWN_DRIVERS.has(cur)) fDbDriver.value = DRIVER_BY_TYPE[type];
});
</script>

<template>
  <div class="ds">
    <!-- ========== 左栏 ========== -->
    <aside class="ds__col ds__col--left">
      <header class="ds__col-head">
        <span class="ds__col-title mono">{{ t('datasources.leftTitle') }}</span>
        <span class="ds__col-count mono">
          {{ filteredTenants.length }} / {{ tenantsQuery.data.value?.totalRow ?? 0 }}
        </span>
      </header>

      <div class="ds__search">
        <input
          v-model="search"
          type="search"
          class="ds__input mono"
          :placeholder="t('datasources.leftSearch')"
        />
      </div>

      <div v-if="tenantsQuery.isLoading.value" class="ds__state mono">
        {{ t('datasources.leftLoading') }}
      </div>
      <div v-else-if="tenantsQuery.isError.value" class="ds__state ds__state--err">
        <p class="mono">{{ t('datasources.leftLoadFailed') }}</p>
        <button class="btn-line" @click="tenantsQuery.refetch()">{{ t('datasources.leftRetry') }}</button>
      </div>
      <EcEmpty v-else-if="!filteredTenants.length" size="md" :text="t('datasources.leftEmpty')" />
      <ul v-else class="ds__tenant-list">
        <li
          v-for="x in filteredTenants"
          :key="x.tenantId"
          class="ds__tenant-item"
          :class="{ 'is-active': selectedTenantId === x.tenantId, 'is-disabled': !x.enabled }"
          @click="selectTenant(x.tenantId)"
        >
          <span class="ds__tenant-id mono">{{ x.tenantId }}</span>
          <span class="ds__tenant-name">{{ x.tenantName }}</span>
          <EcPill v-if="x.tier === 'PREMIUM'" kind="tier-premium">PREMIUM</EcPill>
          <EcPill v-else kind="tier-std">STD</EcPill>
        </li>
      </ul>
    </aside>

    <!-- ========== 右栏 ========== -->
    <section class="ds__col ds__col--right">
      <EcEmpty v-if="!selectedTenant" size="lg" :text="t('datasources.rightSelectHint')" />

      <template v-else>
        <header class="ds__col-head">
          <div>
            <h1 class="ds__title">{{ t('datasources.title') }}</h1>
            <span class="ds__sub mono">
              {{ selectedTenant.tenantId }} · {{ selectedTenant.tenantName }} ·
              {{ dsQuery.data.value?.length ?? 0 }} {{ t('datasources.rightCountUnit') }}
            </span>
          </div>
          <button class="btn-line btn-line--ok" @click="openCreate">
            {{ t('datasources.rightAddNew') }}
          </button>
        </header>

        <div v-if="dsQuery.isLoading.value" class="ds__state mono">{{ t('datasources.rightLoading') }}</div>
        <EcEmpty
          v-else-if="!(dsQuery.data.value && dsQuery.data.value.length)"
          size="lg"
          :text="t('datasources.rightEmpty')"
        >
          <template #action>
            <button class="btn-line btn-line--ok" @click="openCreate">
              {{ t('datasources.rightAddNew') }}
            </button>
          </template>
        </EcEmpty>
        <table v-else class="ds-table mono">
          <colgroup>
            <col class="col-name" />
            <col class="col-type" />
            <col class="col-target" />
            <col class="col-user" />
            <col class="col-state" />
            <col class="col-updated" />
            <col class="col-actions" />
          </colgroup>
          <thead>
            <tr>
              <th>{{ t('datasources.colDsName') }}</th>
              <th>{{ t('datasources.colAccessType') }}</th>
              <th>{{ t('datasources.colTarget') }}</th>
              <th>{{ t('datasources.colUsername') }}</th>
              <th>{{ t('datasources.colState') }}</th>
              <th>{{ t('datasources.colUpdated') }}</th>
              <th>{{ t('datasources.colActions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="ds in dsQuery.data.value" :key="ds.dsName" :class="{ 'is-disabled': !ds.enabled || ds.deleted }">
              <td class="cell-name">{{ ds.dsName }}</td>
              <td><EcDialectPill :dialect="ds.accessType" /></td>
              <td class="cell-target" :title="dsTarget(ds)">{{ dsTarget(ds) }}</td>
              <td class="cell-user">{{ dsUser(ds) }}</td>
              <td>
                <EcStatusDot :kind="ds.enabled && !ds.deleted ? 'up' : 'down'" size="sm" />
                <span v-if="ds.deleted" class="cell-tag mono">deleted</span>
                <span v-else-if="!ds.enabled" class="cell-tag mono">disabled</span>
              </td>
              <td class="cell-updated">{{ formatDatetime(ds.updatedAt) }}</td>
              <td class="cell-actions">
                <button class="btn-line" @click="openEdit(ds)">{{ t('datasources.btnEdit') }}</button>
                <button
                  v-if="!ds.deleted"
                  class="btn-line"
                  @click="toggleEnabledMutation.mutate({ tid: selectedTenant.tenantId, dsName: ds.dsName, enabled: !ds.enabled })"
                >
                  {{ ds.enabled ? t('datasources.btnDisable') : t('datasources.btnEnable') }}
                </button>
                <button
                  v-if="!ds.deleted"
                  class="btn-line"
                  @click="softDelMutation.mutate({ tid: selectedTenant.tenantId, dsName: ds.dsName })"
                >
                  {{ t('datasources.btnSoftDel') }}
                </button>
                <button
                  v-else
                  class="btn-line"
                  @click="restoreMutation.mutate({ tid: selectedTenant.tenantId, dsName: ds.dsName })"
                >
                  {{ t('datasources.btnRestore') }}
                </button>
                <button class="btn-line btn-line--purge" @click="onPurge(ds)">
                  {{ t('datasources.btnPurge') }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </template>
    </section>

    <!-- ========== 右抽屉表单 ========== -->
    <Teleport to="body">
      <div v-if="drawerOpen" class="drawer-overlay" @click="closeDrawer" />
      <aside v-if="drawerOpen" class="drawer" role="dialog" aria-modal="true">
        <header class="drawer__head">
          <h2 class="drawer__title">
            {{ drawerMode === 'create' ? t('datasources.drawerCreateTitle') : t('datasources.drawerEditTitle') }}
          </h2>
          <button class="drawer__close" aria-label="close" @click="closeDrawer">✕</button>
        </header>
        <div class="drawer__sub mono">
          {{ t('datasources.drawerSubject') }}: {{ selectedTenant?.tenantId }}
        </div>

        <div class="drawer__body">
          <div class="form-row">
            <label class="form-label mono">{{ t('datasources.fDsName') }}</label>
            <input
              v-model="fDsName"
              class="form-input mono"
              :disabled="drawerMode === 'edit'"
              placeholder="default / orders_db / api_basic"
            />
            <div class="form-hint mono">{{ t('datasources.fDsNameHint') }}</div>
          </div>

          <div class="form-row">
            <label class="form-label mono">{{ t('datasources.fAccessType') }}</label>
            <select v-model="fAccessType" class="form-input mono" :disabled="drawerMode === 'edit'">
              <option value="POSTGRES">POSTGRES</option>
              <option value="MYSQL">MYSQL</option>
              <option value="ORACLE">ORACLE</option>
              <option value="SQLSERVER">SQLSERVER</option>
              <option value="API">API</option>
            </select>
          </div>

          <!-- DB 字段块 -->
          <template v-if="isDbType">
            <div class="form-row">
              <label class="form-label mono">{{ t('datasources.fDbUrl') }}</label>
              <input v-model="fDbUrl" class="form-input mono" :placeholder="t('datasources.fDbUrlHint')" />
              <div class="form-hint mono">{{ t('datasources.fDbUrlHint') }}</div>
            </div>
            <div class="form-row form-row--inline">
              <div class="form-half">
                <label class="form-label mono">{{ t('datasources.fDbUsername') }}</label>
                <input v-model="fDbUsername" class="form-input mono" />
              </div>
              <div class="form-half">
                <label class="form-label mono">{{ t('datasources.fDbPassword') }}</label>
                <input
                  v-model="fDbPassword"
                  type="password"
                  class="form-input mono"
                  autocomplete="new-password"
                  :placeholder="drawerMode === 'edit' ? '••••• (keep current)' : ''"
                />
                <div class="form-hint mono">
                  {{ drawerMode === 'create' ? t('datasources.fDbPasswordHintNew') : t('datasources.fDbPasswordHintEdit') }}
                </div>
              </div>
            </div>
            <div class="form-row">
              <label class="form-label mono">{{ t('datasources.fDbDriver') }}</label>
              <input v-model="fDbDriver" class="form-input mono" placeholder="org.postgresql.Driver" />
              <div class="form-hint mono">{{ t('datasources.fDbDriverHint') }}</div>
            </div>
          </template>

          <!-- API 字段块 -->
          <template v-else>
            <div class="form-row">
              <label class="form-label mono">{{ t('datasources.fApiBaseUrl') }}</label>
              <input v-model="fApiBaseUrl" class="form-input mono" placeholder="https://api.example.com" />
              <div class="form-hint mono">{{ t('datasources.fApiBaseUrlHint') }}</div>
            </div>
            <div class="form-row form-row--inline">
              <div class="form-half">
                <label class="form-label mono">{{ t('datasources.fApiAuthType') }}</label>
                <select v-model="fApiAuthType" class="form-input mono">
                  <option value="NONE">NONE</option>
                  <option value="BEARER">BEARER</option>
                  <option value="BASIC">BASIC</option>
                  <option value="API_KEY">API_KEY</option>
                </select>
              </div>
              <div class="form-half">
                <label class="form-label mono">{{ t('datasources.fApiToken') }}</label>
                <input
                  v-model="fApiToken"
                  type="password"
                  class="form-input mono"
                  autocomplete="new-password"
                  :disabled="fApiAuthType === 'NONE'"
                  :placeholder="drawerMode === 'edit' ? '••••• (keep current)' : ''"
                />
                <div class="form-hint mono">
                  {{ drawerMode === 'create' ? t('datasources.fApiTokenHintNew') : t('datasources.fApiTokenHintEdit') }}
                </div>
              </div>
            </div>
            <div class="form-row">
              <label class="form-label mono">{{ t('datasources.fApiHeaders') }}</label>
              <textarea
                v-model="fApiHeadersRaw"
                class="form-input form-input--textarea mono"
                rows="4"
                placeholder="X-Tenant: abc&#10;X-Region: us-east"
              ></textarea>
              <div class="form-hint mono">{{ t('datasources.fApiHeadersHint') }}</div>
            </div>
          </template>
        </div>

        <footer class="drawer__foot">
          <button class="btn-line" @click="closeDrawer">{{ t('datasources.drawerCancel') }}</button>
          <button
            class="btn-line btn-line--ok"
            :disabled="!formValid || createMutation.isPending.value || updateMutation.isPending.value"
            @click="submit"
          >
            {{
              createMutation.isPending.value || updateMutation.isPending.value
                ? t('datasources.drawerSaving')
                : drawerMode === 'create'
                  ? t('datasources.drawerCreate')
                  : t('datasources.drawerSave')
            }}
          </button>
        </footer>
      </aside>
    </Teleport>
  </div>
</template>

<style scoped>
.ds {
  display: grid;
  grid-template-columns: 280px 1fr;
  height: calc(100vh - 56px);
  background: var(--bg-base);
}
.ds__col {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
}
.ds__col--left { border-right: 1px solid var(--line-strong); }
.ds__col--right { padding: 0; }

.ds__col-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--s-3) var(--s-4);
  border-bottom: 1px solid var(--line-soft);
  flex-shrink: 0;
}
.ds__col-title {
  color: var(--fg-secondary);
  font-size: var(--fs-xsmall);
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.ds__col-count { color: var(--fg-muted); font-size: var(--fs-xsmall); }
.ds__title {
  font-family: var(--font-display);
  font-size: var(--fs-h2);
  margin: 0;
  letter-spacing: -0.015em;
  font-weight: 500;
}
.ds__sub {
  display: block;
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
  letter-spacing: 0.06em;
  margin-top: 2px;
}

.ds__search { padding: var(--s-3) var(--s-4); }
.ds__input {
  width: 100%;
  background: var(--bg-elev-1);
  border: 1px solid var(--line-strong);
  color: var(--fg-primary);
  font-size: var(--fs-small);
  padding: 6px 10px;
  border-radius: var(--r-sm);
  outline: none;
}
.ds__input:focus { border-color: var(--accent); }

.ds__state {
  padding: var(--s-5);
  color: var(--fg-muted);
  text-align: center;
}
.ds__state--err { color: var(--status-down); }

.ds__tenant-list {
  list-style: none;
  margin: 0;
  padding: 0;
  flex: 1;
  overflow-y: auto;
}
.ds__tenant-item {
  display: grid;
  grid-template-columns: max-content 1fr max-content;
  align-items: center;
  gap: var(--s-2);
  padding: 8px var(--s-4);
  border-bottom: 1px solid var(--line-soft);
  cursor: pointer;
  transition: background-color 120ms;
}
.ds__tenant-item:hover { background: var(--bg-elev-1); }
.ds__tenant-item.is-active {
  background: var(--bg-elev-1);
  box-shadow: inset 3px 0 0 var(--accent);
}
.ds__tenant-item.is-disabled { opacity: 0.55; }
.ds__tenant-id {
  font-size: var(--fs-xsmall);
  color: var(--fg-primary);
  font-weight: 500;
}
.ds__tenant-name {
  font-size: var(--fs-small);
  color: var(--fg-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ─── 右栏 ds 表格 ─── */
.ds-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fs-small);
  table-layout: fixed;
}
.ds-table thead th {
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
.ds-table tbody td {
  padding: 8px var(--s-4);
  border-bottom: 1px solid var(--line-soft);
  vertical-align: middle;
  color: var(--fg-primary);
}
.ds-table tbody tr.is-disabled { opacity: 0.6; }

.col-name    { width: 14%; }
.col-type    { width: 80px; }
.col-target  { width: 24%; }
.col-user    { width: 14%; }
.col-state   { width: 90px; }
.col-updated { width: 150px; }
.col-actions { width: auto; }

.cell-name { color: var(--fg-primary); font-weight: 500; }
.cell-target,
.cell-user {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cell-updated { color: var(--fg-muted); }
.cell-tag {
  color: var(--fg-muted);
  font-size: var(--fs-tiny);
  margin-left: 6px;
}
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
.btn-line--ok {
  border-color: var(--accent);
  color: var(--accent);
}
.btn-line--ok:hover:not(:disabled) { background: var(--accent); color: var(--bg-base); }
.btn-line--purge {
  border-color: var(--status-purge);
  color: var(--status-purge);
}
.btn-line--purge:hover { background: var(--status-purge); color: #fff; }

/* ─── 抽屉 ─── */
.drawer-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.5);
  z-index: 850;
}
.drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: 480px;
  max-width: 90vw;
  background: var(--bg-elev-1);
  border-left: 1px solid var(--line-strong);
  z-index: 860;
  display: flex;
  flex-direction: column;
  animation: slide 220ms cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes slide {
  from { transform: translateX(100%); }
  to   { transform: none; }
}
.drawer__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--s-4) var(--s-5);
  border-bottom: 1px solid var(--line-soft);
}
.drawer__title {
  font-family: var(--font-display);
  font-size: var(--fs-h2);
  margin: 0;
  font-weight: 500;
  letter-spacing: 0.02em;
}
.drawer__close {
  background: transparent;
  border: 0;
  color: var(--fg-muted);
  font-size: var(--fs-base);
  cursor: pointer;
  padding: 4px 8px;
}
.drawer__close:hover { color: var(--accent); }
.drawer__sub {
  padding: var(--s-3) var(--s-5);
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
  letter-spacing: 0.06em;
  border-bottom: 1px solid var(--line-soft);
}
.drawer__body {
  flex: 1;
  overflow-y: auto;
  padding: var(--s-4) var(--s-5);
}
.drawer__foot {
  display: flex;
  justify-content: flex-end;
  gap: var(--s-2);
  padding: var(--s-3) var(--s-5);
  border-top: 1px solid var(--line-soft);
}

/* ─── 表单 ─── */
.form-row { margin-bottom: var(--s-4); }
.form-row--inline {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--s-3);
}
.form-half { display: flex; flex-direction: column; }
.form-label {
  display: block;
  color: var(--fg-muted);
  font-size: var(--fs-tiny);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  margin-bottom: 4px;
}
.form-input {
  width: 100%;
  background: var(--bg-base);
  border: 1px solid var(--line-strong);
  color: var(--fg-primary);
  font-size: var(--fs-small);
  padding: 6px 10px;
  border-radius: var(--r-sm);
  outline: none;
  box-sizing: border-box;
}
.form-input:focus { border-color: var(--accent); }
.form-input:disabled { opacity: 0.6; cursor: not-allowed; }
.form-input--textarea {
  resize: vertical;
  min-height: 80px;
  font-family: var(--font-mono);
}
.form-hint {
  color: var(--fg-muted);
  font-size: var(--fs-tiny);
  margin-top: 4px;
}
</style>
