<script setup lang="ts">
/**
 * Tenants · 三栏 (列表 / 详情 / Action+SQL 编辑器)
 *
 * 端点覆盖 (本 view 大约 15+ 端点):
 *   1-8.   AdminTenantController (list/get/create/update/softDelete/refresh/restore/purge)
 *   9-14.  AdminActionConfigController (list/get/grant/update/revoke/grantAllDefaults)
 *   20-21. AdminDatasourceController (list/get) - 只读, CRUD 在 /datasources 页
 *   27-28. AdminTemplateController (list/get) - 只读, 拿模板的 sqlTemplate/paramSchema 做子集校验
 *
 * 选中状态: selectedTenantId (URL hash 同步) + selectedAction
 * 未选 tenant → 中/右栏空态; 未选 action → 右栏空态
 */
import { computed, ref, watch, onMounted, defineAsyncComponent } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuery, useMutation, useQueryClient } from '@tanstack/vue-query';
import {
  tenantsApi,
  actionConfigsApi,
  datasourcesApi,
  templatesApi,
  type TenantConfig,
  type TenantActionConfig,
  type TenantDatasource,
  type ActionTemplate,
  type Tier,
  type ParamSchema,
  type ParamSchemaEntry,
} from '@shared/api';
import { EcEmpty, EcPill, EcDialectPill, EcStatusDot } from '@shared/components';
import { useToast } from '@shared/composables/useToast';
import { usePurge } from '@shared/composables/usePurge';
import { formatDatetime } from '@shared/utils/format';
import { extractSqlParams, extractPlaceholderNames } from '@shared/utils/sqlParams';
import { registerTenantsLocale } from './locales';

/** Monaco 异步加载, 避免首屏阻塞 (~800KB) */
const VueMonacoEditor = defineAsyncComponent(() =>
  import('@guolao/vue-monaco-editor').then(m => m.VueMonacoEditor),
);

registerTenantsLocale();
const { t } = useI18n();
const toast = useToast();
const purge = usePurge();
const qc = useQueryClient();

/* ─────────────── 状态 ─────────────── */

const search = ref('');
const selectedTenantId = ref<string | null>(null);
const selectedAction = ref<string | null>(null);
const activeTab = ref<'info' | 'ds' | 'actions'>('actions');
const newTenantOpen = ref(false);
const editOpen = ref(false);

/** 编辑中的 customSql, 选中 action 后从 grant.customSql 初始化 */
const editingSql = ref<string>('');
const editingSqlDirty = ref(false);

/** 编辑中的 customParams JSON 文本 (paramSchema 形状), 选中 action 后从 grant.customParams 初始化 */
const editingCustomParamsRaw = ref<string>('');

/* ─────────────── 数据查询 ─────────────── */

const tenantsQuery = useQuery({
  queryKey: ['tenants', 'list'] as const,
  queryFn: () => tenantsApi.list({ page: 1, size: 100 }),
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

/** 选中 tenant 的详情 (从列表里挑, 避免多一次 GET) */
const selectedTenant = computed<TenantConfig | null>(() =>
  selectedTenantId.value
    ? filteredTenants.value.find(x => x.tenantId === selectedTenantId.value) ?? null
    : null,
);

/** 选中 tenant 的 datasources */
const datasourcesQuery = useQuery({
  queryKey: computed(() => ['datasources', 'list', selectedTenantId.value] as const),
  queryFn: () => datasourcesApi.list(selectedTenantId.value!),
  enabled: computed(() => !!selectedTenantId.value),
  staleTime: 30_000,
});

/** 选中 tenant 的 action grants */
const grantsQuery = useQuery({
  queryKey: computed(() => ['action-configs', 'list', selectedTenantId.value] as const),
  queryFn: () => actionConfigsApi.list(selectedTenantId.value!),
  enabled: computed(() => !!selectedTenantId.value),
  staleTime: 30_000,
});

/** 所有 enabled templates - 用于看 action 对应的模板信息 */
const templatesQuery = useQuery({
  queryKey: ['templates', 'list', 'enabled'] as const,
  queryFn: () => templatesApi.list({ page: 1, size: 500, enabled: true }),
  staleTime: 60_000,
});

const allTemplates = computed<ActionTemplate[]>(() => templatesQuery.data.value?.records ?? []);

/** 选中 action 对应的 grant 行 */
const selectedGrant = computed<TenantActionConfig | null>(() => {
  const list = grantsQuery.data.value ?? [];
  return selectedAction.value
    ? list.find(g => g.action === selectedAction.value) ?? null
    : null;
});

/** 选中 action 对应的模板 (取首条, 多方言时取任意一条做参考) */
const selectedTemplate = computed<ActionTemplate | null>(() => {
  if (!selectedAction.value) return null;
  return allTemplates.value.find(t => t.action === selectedAction.value) ?? null;
});

/** 模板的 paramSchema. templatesApi 已经把双重序列化的字符串解开. */
const templateParamSchema = computed<ParamSchema>(() => selectedTemplate.value?.paramSchema ?? {});

/** 解析 customParams JSON 文本: 空 → 合法空集; 非 object / 解析失败 → 非法 */
const customParamsParsed = computed<{ ok: boolean; value: ParamSchema }>(() => {
  const raw = editingCustomParamsRaw.value.trim();
  if (!raw) return { ok: true, value: {} };
  try {
    const v = JSON.parse(raw);
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return { ok: false, value: {} };
    return { ok: true, value: v as ParamSchema };
  } catch {
    return { ok: false, value: {} };
  }
});

/**
 * 子集校验基准 = 模板 paramSchema ∪ 租户 customParams 的字段名.
 * 对齐后端 SchemaUtils.mergeParamSchemas: 任一侧声明了, AI 都能传, 占位符就合法。
 */
const declaredPlaceholders = computed<Set<string>>(
  () => new Set([
    ...Object.keys(templateParamSchema.value),
    ...Object.keys(customParamsParsed.value.value),
  ]),
);

/** 当前 editing SQL 里出现的占位符 (剥离字面量/注释, 排除 ::cast — 共享 util, 对齐后端) */
const editingPlaceholders = computed(() => extractPlaceholderNames(editingSql.value));

/** 子集校验: SQL 占位符 ⊆ (模板 paramSchema ∪ customParams) */
const subsetCheck = computed<{ ok: boolean; missing: string[] }>(() => {
  const missing = editingPlaceholders.value.filter(p => !declaredPlaceholders.value.has(p));
  return { ok: missing.length === 0, missing };
});

/** customParams 是否相对 grant 原值有改动 (JSON 非法也算有未保存改动) */
const editingParamsDirty = computed(() => {
  if (!customParamsParsed.value.ok) return true;
  return JSON.stringify(customParamsParsed.value.value)
    !== JSON.stringify(selectedGrant.value?.customParams ?? {});
});

/** SQL 或 customParams 任一被改过 */
const editorDirty = computed(() => editingSqlDirty.value || editingParamsDirty.value);

/** customParams 只读 chip 摘要: [{name, type}] (派生自解析结果) */
const customParamRows = computed<{ name: string; type: ParamSchemaEntry['type'] }[]>(() =>
  Object.entries(customParamsParsed.value.value).map(([name, entry]) => ({
    name,
    type: (entry as ParamSchemaEntry)?.type ?? 'string',
  })),
);

/** PREMIUM 才能改 SQL */
const canEditSql = computed(() => selectedTenant.value?.tier === 'PREMIUM');

/* ─────────────── 选中切换 + URL hash 同步 ─────────────── */

function selectTenant(id: string): void {
  selectedTenantId.value = id;
  selectedAction.value = null;
  editingSql.value = '';
  editingSqlDirty.value = false;
  activeTab.value = 'actions';
  // 同步到 URL hash 末段 (不刷新, 浏览器历史里可前进/后退)
  window.location.hash = `#/tenants?tid=${encodeURIComponent(id)}`;
}

function selectAction(action: string): void {
  selectedAction.value = action;
  const grant = (grantsQuery.data.value ?? []).find(g => g.action === action);
  editingSql.value = grant?.customSql ?? '';
  editingCustomParamsRaw.value = cpToRaw(grant?.customParams);
  editingSqlDirty.value = false;
}

/** customParams 对象 → 文本域 JSON (空集 → 空串, 让占位符提示显示) */
function cpToRaw(cp?: ParamSchema): string {
  return cp && Object.keys(cp).length ? JSON.stringify(cp, null, 2) : '';
}

/** 从 URL hash 恢复 selectedTenantId (初次进页面 + 浏览器前进/后退) */
function syncFromHash(): void {
  const m = window.location.hash.match(/tid=([^&]+)/);
  if (m && m[1]) selectedTenantId.value = decodeURIComponent(m[1]);
}

onMounted(() => {
  syncFromHash();
  window.addEventListener('hashchange', syncFromHash);
});

/* ─────────────── Mutations ─────────────── */

const createMutation = useMutation({
  mutationFn: (body: { tenantId: string; tenantName: string; tier: Tier; rateLimitQps: number }) =>
    tenantsApi.create(body),
  onSuccess: (_data, vars) => {
    toast.ok(t('tenants.toastCreated'));
    newTenantOpen.value = false;
    qc.invalidateQueries({ queryKey: ['tenants', 'list'] });
    selectTenant(vars.tenantId);
  },
  onError: (err: Error) => toast.fromError(err),
});

const refreshCacheMutation = useMutation({
  mutationFn: (tid: string) => tenantsApi.refreshCache(tid),
  onSuccess: () => toast.ok(t('tenants.toastRefreshed')),
  onError: (err: Error) => toast.fromError(err),
});

const toggleEnabledMutation = useMutation({
  mutationFn: (vars: { tid: string; enabled: boolean }) =>
    tenantsApi.update(vars.tid, { enabled: vars.enabled }),
  onSuccess: () => {
    toast.ok(t('tenants.toastUpdated'));
    qc.invalidateQueries({ queryKey: ['tenants', 'list'] });
  },
  onError: (err: Error) => toast.fromError(err),
});

const updateTenantMutation = useMutation({
  mutationFn: (vars: { tid: string; tenantName: string; tier: Tier; rateLimitQps: number }) =>
    tenantsApi.update(vars.tid, {
      tenantName: vars.tenantName,
      tier: vars.tier,
      rateLimitQps: vars.rateLimitQps,
    }),
  onSuccess: () => {
    toast.ok(t('tenants.toastUpdated'));
    editOpen.value = false;
    qc.invalidateQueries({ queryKey: ['tenants', 'list'] });
  },
  onError: (err: Error) => toast.fromError(err),
});

const softDeleteMutation = useMutation({
  mutationFn: (tid: string) => tenantsApi.softDelete(tid),
  onSuccess: (_data, tid) => {
    toast.ok(t('tenants.toastSoftDeleted'));
    qc.invalidateQueries({ queryKey: ['tenants', 'list'] });
    if (selectedTenantId.value === tid) selectedTenantId.value = null;
  },
  onError: (err: Error) => toast.fromError(err),
});

const grantAllMutation = useMutation({
  mutationFn: (tid: string) => actionConfigsApi.grantAllDefaults(tid),
  onSuccess: () => {
    toast.ok(t('tenants.toastGranted'));
    qc.invalidateQueries({ queryKey: ['action-configs', 'list', selectedTenantId.value] });
  },
  onError: (err: Error) => toast.fromError(err),
});

const revokeMutation = useMutation({
  mutationFn: (vars: { tid: string; action: string }) =>
    actionConfigsApi.revoke(vars.tid, vars.action),
  onSuccess: (_data, vars) => {
    toast.ok(t('tenants.toastRevoked'));
    qc.invalidateQueries({ queryKey: ['action-configs', 'list', vars.tid] });
    if (selectedAction.value === vars.action) selectedAction.value = null;
  },
  onError: (err: Error) => toast.fromError(err),
});

const saveSqlMutation = useMutation({
  // 后端 grant 的 PUT 是全量替换 (空字段→NULL), 必须带齐 datasourceNameOverride/customApiPath,
  // 否则保存 customSql 会把它们顺手清空。
  mutationFn: (vars: {
    tid: string;
    action: string;
    sql: string;
    customParams: ParamSchema;
    grant: TenantActionConfig;
  }) =>
    actionConfigsApi.update(vars.tid, vars.action, {
      datasourceNameOverride: vars.grant.datasourceNameOverride || undefined,
      customApiPath: vars.grant.customApiPath || undefined,
      customSql: vars.sql.trim() || undefined,
      customParams: Object.keys(vars.customParams).length ? vars.customParams : undefined,
    }),
  onSuccess: (_data, vars) => {
    toast.ok(t('tenants.toastSqlSaved'));
    editingSqlDirty.value = false;
    qc.invalidateQueries({ queryKey: ['action-configs', 'list', vars.tid] });
  },
  onError: (err: Error) => toast.fromError(err),
});

function onSqlChange(v: string): void {
  editingSql.value = v;
  editingSqlDirty.value = (selectedGrant.value?.customSql ?? '') !== v;
}

function onSqlRevert(): void {
  editingSql.value = selectedGrant.value?.customSql ?? '';
  editingCustomParamsRaw.value = cpToRaw(selectedGrant.value?.customParams);
  editingSqlDirty.value = false;
}

/** 把 SQL 里引用、但模板 paramSchema 没声明的占位符, 以推断类型补进 customParams (只补缺, 不碰模板已有) */
function addMissingParams(): void {
  if (!canEditSql.value) return;
  if (!customParamsParsed.value.ok) {
    toast.warn(t('tenants.cpInvalid'));
    return;
  }
  const tmplKeys = new Set(Object.keys(templateParamSchema.value));
  const next: ParamSchema = { ...customParamsParsed.value.value };
  let added = 0;
  for (const { name, type } of extractSqlParams(editingSql.value)) {
    if (tmplKeys.has(name) || name in next) continue;
    next[name] = { type };
    added++;
  }
  if (added) {
    editingCustomParamsRaw.value = JSON.stringify(next, null, 2);
    toast.ok(t('tenants.cpAdded', { n: added }));
  } else {
    toast.info(t('tenants.cpNoneToAdd'));
  }
}

/* ── customParams JSON 编辑弹窗 (宽敞编辑, 草稿态, 应用才回写内联) ── */
const cpEditOpen = ref(false);
const cpDraftRaw = ref('');

const cpDraftParsed = computed<{ ok: boolean }>(() => {
  const raw = cpDraftRaw.value.trim();
  if (!raw) return { ok: true };
  try {
    const v = JSON.parse(raw);
    return { ok: typeof v === 'object' && v !== null && !Array.isArray(v) };
  } catch {
    return { ok: false };
  }
});

function openCpEdit(): void {
  if (!canEditSql.value) return;
  cpDraftRaw.value = editingCustomParamsRaw.value;
  cpEditOpen.value = true;
}

function applyCpEdit(): void {
  if (!cpDraftParsed.value.ok) {
    toast.warn(t('tenants.cpInvalid'));
    return;
  }
  // 规整缩进后回写, 与内联 chip / dirty 比较口径一致
  const raw = cpDraftRaw.value.trim();
  editingCustomParamsRaw.value = raw ? JSON.stringify(JSON.parse(raw), null, 2) : '';
  cpEditOpen.value = false;
}

function onSqlSave(): void {
  if (!selectedTenantId.value || !selectedAction.value || !selectedGrant.value) return;
  if (!canEditSql.value) {
    toast.warn(t('tenants.rightOnlyPremium'));
    return;
  }
  if (!customParamsParsed.value.ok) {
    toast.warn(t('tenants.cpInvalid'));
    return;
  }
  if (!subsetCheck.value.ok) {
    toast.warn(t('tenants.toastSqlInvalid'));
    return;
  }
  saveSqlMutation.mutate({
    tid: selectedTenantId.value,
    action: selectedAction.value,
    sql: editingSql.value,
    customParams: customParamsParsed.value.value,
    grant: selectedGrant.value,
  });
}

/* ─────────────── purge ─────────────── */

async function onPurgeTenant(): Promise<void> {
  if (!selectedTenantId.value || !selectedTenant.value) return;
  const t0 = selectedTenant.value;
  const dsCount = datasourcesQuery.data.value?.length ?? 0;
  const grantCount = grantsQuery.data.value?.length ?? 0;
  const ok = await purge({
    title: t('tenants.purgeTitle'),
    subject: `${t0.tenantId} · ${t0.tenantName}`,
    expectedId: t0.tenantId,
    cascade: [
      { count: dsCount, label: t('tenants.purgeCascadeDs') },
      { count: grantCount, label: t('tenants.purgeCascadeAct') },
      { count: '—', label: t('tenants.purgeCascadeTasks') },
    ],
    execute: purgeKey => tenantsApi.purge(t0.tenantId, { purgeKey }),
  });
  if (ok) {
    toast.ok(t('tenants.toastPurged'));
    qc.invalidateQueries({ queryKey: ['tenants', 'list'] });
    selectedTenantId.value = null;
  }
}

/* ─────────────── 新建 modal ─────────────── */

const newId = ref('');
const newName = ref('');
const newTier = ref<Tier>('STANDARD');
const newRateLimit = ref<number>(10);

function openNew(): void {
  newId.value = '';
  newName.value = '';
  newTier.value = 'STANDARD';
  newRateLimit.value = 10;
  newTenantOpen.value = true;
}

function submitNew(): void {
  if (!newId.value.trim() || !newName.value.trim()) return;
  createMutation.mutate({
    tenantId: newId.value.trim(),
    tenantName: newName.value.trim(),
    tier: newTier.value,
    rateLimitQps: Number(newRateLimit.value) || 10,
  });
}

/* ─────────────── 编辑 modal ─────────────── */

const editName = ref('');
const editTier = ref<Tier>('STANDARD');
const editRateLimit = ref<number>(10);

function openEdit(): void {
  if (!selectedTenant.value) return;
  editName.value = selectedTenant.value.tenantName;
  editTier.value = selectedTenant.value.tier;
  editRateLimit.value = selectedTenant.value.rateLimitQps;
  editOpen.value = true;
}

function submitEdit(): void {
  if (!selectedTenantId.value || !editName.value.trim()) return;
  updateTenantMutation.mutate({
    tid: selectedTenantId.value,
    tenantName: editName.value.trim(),
    tier: editTier.value,
    rateLimitQps: Number(editRateLimit.value) || 1,
  });
}

/* ─────────────── Datasources cell helpers ─────────────── */

function dsTarget(ds: TenantDatasource): string {
  if (ds.accessType === 'API') return ds.apiBaseUrl ?? '—';
  return ds.dbUrl ?? '—';
}

/* ─────────────── 选中 tenant 改变时清掉 action 选中 ─────────────── */
watch(selectedTenantId, () => {
  selectedAction.value = null;
  editingSql.value = '';
  editingCustomParamsRaw.value = '';
  editingSqlDirty.value = false;
});
</script>

<template>
  <div class="ten">
    <!-- ========== 左栏 ========== -->
    <aside class="ten__col ten__col--left">
      <header class="ten__col-head">
        <span class="ten__col-title mono">{{ t('tenants.leftTitle') }}</span>
        <span class="ten__col-count mono">
          {{ filteredTenants.length }} / {{ tenantsQuery.data.value?.totalRow ?? 0 }}
        </span>
      </header>

      <div class="ten__search">
        <input
          v-model="search"
          type="search"
          class="ten__input mono"
          :placeholder="t('tenants.leftSearch')"
        />
      </div>

      <div v-if="tenantsQuery.isLoading.value" class="ten__state mono">
        {{ t('tenants.leftLoading') }}
      </div>
      <div v-else-if="tenantsQuery.isError.value" class="ten__state ten__state--err">
        <p class="mono">{{ t('tenants.leftLoadFailed') }}</p>
        <button class="btn-line" @click="tenantsQuery.refetch()">{{ t('tenants.leftRetry') }}</button>
      </div>
      <EcEmpty v-else-if="!filteredTenants.length" size="md" :text="t('tenants.leftEmpty')" />
      <ul v-else class="ten__list">
        <li
          v-for="x in filteredTenants"
          :key="x.tenantId"
          class="ten__list-item"
          :class="{ 'is-active': selectedTenantId === x.tenantId, 'is-disabled': !x.enabled }"
          @click="selectTenant(x.tenantId)"
        >
          <span class="ten__list-id mono">{{ x.tenantId }}</span>
          <span class="ten__list-name">{{ x.tenantName }}</span>
          <EcPill v-if="x.tier === 'PREMIUM'" kind="tier-premium">PREMIUM</EcPill>
          <EcPill v-else kind="tier-std">STD</EcPill>
        </li>
      </ul>

      <div class="ten__col-foot">
        <button class="btn-line btn-line--add" @click="openNew">{{ t('tenants.leftAdd') }}</button>
      </div>
    </aside>

    <!-- ========== 中栏 ========== -->
    <section class="ten__col ten__col--mid">
      <EcEmpty v-if="!selectedTenant" size="lg" :text="t('tenants.selectHint')" />

      <template v-else>
        <header class="ten-detail__head">
          <div class="ten-detail__title">
            <span class="ten-detail__id mono">{{ selectedTenant.tenantId }}</span>
            <EcPill v-if="selectedTenant.tier === 'PREMIUM'" kind="tier-premium">PREMIUM</EcPill>
            <EcPill v-else kind="tier-std">STD</EcPill>
            <EcStatusDot :kind="selectedTenant.enabled ? 'up' : 'down'" size="sm" />
          </div>
          <div class="ten-detail__name">{{ selectedTenant.tenantName }}</div>
          <div class="ten-detail__meta mono">
            rate-limit {{ selectedTenant.rateLimitQps }} qps ·
            {{ selectedTenant.enabled ? 'enabled' : 'disabled' }}
          </div>
          <div class="ten-detail__actions">
            <button class="btn-line" @click="openEdit">
              {{ t('tenants.midEdit') }}
            </button>
            <button class="btn-line" @click="refreshCacheMutation.mutate(selectedTenant.tenantId)">
              {{ t('tenants.midRefreshCache') }}
            </button>
            <button
              class="btn-line"
              @click="toggleEnabledMutation.mutate({ tid: selectedTenant.tenantId, enabled: !selectedTenant.enabled })"
            >
              {{ selectedTenant.enabled ? t('tenants.midDisable') : t('tenants.midEnable') }}
            </button>
            <button class="btn-line" @click="softDeleteMutation.mutate(selectedTenant.tenantId)">
              {{ t('tenants.midSoftDel') }}
            </button>
            <button class="btn-line btn-line--purge" @click="onPurgeTenant">
              {{ t('tenants.midPurge') }}
            </button>
          </div>
        </header>

        <nav class="ten-tabs mono">
          <button :class="{ 'is-active': activeTab === 'info' }" @click="activeTab = 'info'">
            {{ t('tenants.tabInfo') }}
          </button>
          <button :class="{ 'is-active': activeTab === 'ds' }" @click="activeTab = 'ds'">
            {{ t('tenants.tabDatasources') }}
            <span v-if="datasourcesQuery.data.value">· {{ datasourcesQuery.data.value.length }}</span>
          </button>
          <button :class="{ 'is-active': activeTab === 'actions' }" @click="activeTab = 'actions'">
            {{ t('tenants.tabActions') }}
            <span v-if="grantsQuery.data.value">· {{ grantsQuery.data.value.length }}</span>
          </button>
        </nav>

        <div class="ten-tab-body">
          <!-- INFO -->
          <dl v-if="activeTab === 'info'" class="kv">
            <dt>{{ t('tenants.infoTenantId') }}</dt><dd class="mono">{{ selectedTenant.tenantId }}</dd>
            <dt>{{ t('tenants.infoName') }}</dt><dd>{{ selectedTenant.tenantName }}</dd>
            <dt>{{ t('tenants.infoTier') }}</dt><dd class="mono">{{ selectedTenant.tier }}</dd>
            <dt>{{ t('tenants.infoRateQps') }}</dt><dd class="mono">{{ selectedTenant.rateLimitQps }}</dd>
            <dt>{{ t('tenants.infoEnabled') }}</dt>
            <dd>
              <EcStatusDot :kind="selectedTenant.enabled ? 'up' : 'down'" size="sm" />
              <span class="mono">{{ selectedTenant.enabled ? 'true' : 'false' }}</span>
            </dd>
            <dt>{{ t('tenants.infoCreated') }}</dt><dd class="mono">{{ formatDatetime(selectedTenant.createdAt) }}</dd>
            <dt>{{ t('tenants.infoUpdated') }}</dt><dd class="mono">{{ formatDatetime(selectedTenant.updatedAt) }}</dd>
          </dl>

          <!-- DATASOURCES -->
          <div v-else-if="activeTab === 'ds'">
            <div v-if="datasourcesQuery.isLoading.value" class="ten__state mono">…</div>
            <EcEmpty
              v-else-if="!(datasourcesQuery.data.value && datasourcesQuery.data.value.length)"
              size="md"
              :text="t('tenants.dsEmpty')"
            />
            <table v-else class="data-table mono">
              <thead>
                <tr>
                  <th>{{ t('tenants.dsColName') }}</th>
                  <th>{{ t('tenants.dsColType') }}</th>
                  <th>{{ t('tenants.dsColTarget') }}</th>
                  <th>{{ t('tenants.dsColEnabled') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="ds in datasourcesQuery.data.value" :key="ds.dsName">
                  <td>{{ ds.dsName }}</td>
                  <td><EcDialectPill :dialect="ds.accessType" /></td>
                  <td class="truncate">{{ dsTarget(ds) }}</td>
                  <td><EcStatusDot :kind="ds.enabled ? 'up' : 'down'" size="sm" /></td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- ACTIONS -->
          <div v-else>
            <div v-if="grantsQuery.isLoading.value" class="ten__state mono">…</div>
            <EcEmpty
              v-else-if="!(grantsQuery.data.value && grantsQuery.data.value.length)"
              size="md"
              :text="t('tenants.actEmpty')"
            >
              <template #action>
                <button class="btn-line" @click="grantAllMutation.mutate(selectedTenant.tenantId)">
                  {{ t('tenants.actGrantAll') }}
                </button>
              </template>
            </EcEmpty>
            <ul v-else class="grants">
              <li
                v-for="g in grantsQuery.data.value"
                :key="g.action"
                class="grants__item"
                :class="{ 'is-active': selectedAction === g.action, 'is-disabled': !g.enabled }"
                @click="selectAction(g.action)"
              >
                <EcStatusDot :kind="g.enabled ? 'up' : 'down'" size="sm" />
                <span class="grants__action mono">{{ g.action }}</span>
                <EcPill v-if="g.customSql" kind="custom">{{ t('tenants.actCustomSql') }}</EcPill>
                <button
                  class="grants__revoke btn-line"
                  @click.stop="revokeMutation.mutate({ tid: selectedTenant.tenantId, action: g.action })"
                >
                  ✕
                </button>
              </li>
            </ul>
          </div>
        </div>
      </template>
    </section>

    <!-- ========== 右栏 (SQL 编辑器) ========== -->
    <aside v-if="selectedTenant" class="ten__col ten__col--right">
      <EcEmpty v-if="!selectedGrant" size="lg" :text="t('tenants.rightSelectAction')" />

      <template v-else>
        <header class="ten__col-head">
          <span class="ten__col-title mono">{{ t('tenants.rightTitleSql') }}</span>
          <EcDialectPill v-if="selectedTemplate" :dialect="selectedTemplate.accessType" />
        </header>

        <div class="sql-meta mono">
          {{ selectedAction }} · {{ selectedTemplate?.name ?? '—' }}
        </div>

        <div class="sql-editor">
          <Suspense>
            <VueMonacoEditor
              v-model:value="editingSql"
              language="sql"
              theme="vs-dark"
              :options="{
                fontFamily: 'JetBrains Mono, monospace',
                fontSize: 13,
                minimap: { enabled: false },
                lineNumbers: 'on',
                wordWrap: 'on',
                automaticLayout: true,
                readOnly: !canEditSql,
              }"
              @change="onSqlChange"
            />
            <template #fallback>
              <div class="sql-loading mono">loading Monaco…</div>
            </template>
          </Suspense>
        </div>

        <!-- 校验状态: 只在需要处理时出声 (空态提示 / 引用未声明字段); 通过即安静 -->
        <div v-if="!editingSql.trim() || !subsetCheck.ok" class="sql-subset mono">
          <div v-if="!editingSql.trim()" class="subset subset--muted">
            ⊘ {{ t('tenants.rightSqlEmpty') }}
          </div>
          <div v-else class="subset subset--err">
            ✗ {{ t('tenants.rightSubsetFail') }}
            <span class="subset__list">
              {{ subsetCheck.missing.map(p => ':' + p).join(' ') }}
            </span>
          </div>
        </div>

        <!-- customParams: 模板未声明、由本租户补充的参数 (只读 chip 摘要, 编辑走弹窗) -->
        <div class="sql-cparams mono">
          <div class="cparams__head">
            <span>{{ t('tenants.cpTitle') }}</span>
            <span class="cparams__count">{{ customParamRows.length }}</span>
            <template v-if="canEditSql">
              <button class="btn-line cparams__gen" @click="addMissingParams">
                {{ t('tenants.cpAddMissing') }}
              </button>
              <button class="btn-line" @click="openCpEdit">
                {{ t('tenants.cpEdit') }}
              </button>
            </template>
          </div>
          <ul v-if="customParamRows.length" class="cparams__list">
            <li v-for="p in customParamRows" :key="p.name" class="cparams__chip">
              <span class="cparams__name">:{{ p.name }}</span>
              <span class="cparams__type">{{ p.type }}</span>
            </li>
          </ul>
          <div v-else class="cparams__none">{{ t('tenants.cpNone') }}</div>
        </div>

        <div v-if="!canEditSql" class="sql-hint mono">
          ⚠ {{ t('tenants.rightOnlyPremium') }}
        </div>

        <div class="sql-foot">
          <button class="btn-line" :disabled="!editorDirty" @click="onSqlRevert">
            {{ t('tenants.rightRevert') }}
          </button>
          <button
            class="btn-line btn-line--ok"
            :disabled="!editorDirty || !subsetCheck.ok || !canEditSql || saveSqlMutation.isPending.value"
            @click="onSqlSave"
          >
            {{ saveSqlMutation.isPending.value ? t('tenants.rightSaving') : t('tenants.rightSave') }}
          </button>
        </div>
      </template>
    </aside>

    <!-- ========== 新建 tenant modal ========== -->
    <Teleport to="body">
      <div v-if="newTenantOpen" class="modal" role="dialog" aria-modal="true">
        <div class="modal__bg" @click="newTenantOpen = false" />
        <div class="modal__dialog">
          <h2 class="modal__title">{{ t('tenants.newTitle') }}</h2>
          <div class="form-row">
            <label class="form-label mono">{{ t('tenants.newTenantId') }}</label>
            <input v-model="newId" class="form-input mono" placeholder="T-XXXX" />
            <div class="form-hint mono">{{ t('tenants.newTenantIdHint') }}</div>
          </div>
          <div class="form-row">
            <label class="form-label mono">{{ t('tenants.newName') }}</label>
            <input v-model="newName" class="form-input" />
          </div>
          <div class="form-row">
            <label class="form-label mono">{{ t('tenants.newTier') }}</label>
            <select v-model="newTier" class="form-input mono">
              <option value="STANDARD">STANDARD</option>
              <option value="PREMIUM">PREMIUM</option>
            </select>
          </div>
          <div class="form-row">
            <label class="form-label mono">{{ t('tenants.newRateLimit') }}</label>
            <input v-model.number="newRateLimit" type="number" min="1" class="form-input mono" />
          </div>
          <div class="modal__foot">
            <button class="btn-line" @click="newTenantOpen = false">{{ t('tenants.newCancel') }}</button>
            <button
              class="btn-line btn-line--ok"
              :disabled="!newId.trim() || !newName.trim() || createMutation.isPending.value"
              @click="submitNew"
            >
              {{ t('tenants.newCreate') }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ========== 编辑 tenant modal ========== -->
    <Teleport to="body">
      <div v-if="editOpen && selectedTenant" class="modal" role="dialog" aria-modal="true">
        <div class="modal__bg" @click="editOpen = false" />
        <div class="modal__dialog">
          <h2 class="modal__title">{{ t('tenants.editTitle') }}</h2>
          <div class="form-row">
            <label class="form-label mono">{{ t('tenants.newTenantId') }}</label>
            <div class="form-input form-input--ro mono">{{ selectedTenant.tenantId }}</div>
          </div>
          <div class="form-row">
            <label class="form-label mono">{{ t('tenants.newName') }}</label>
            <input v-model="editName" class="form-input" />
          </div>
          <div class="form-row">
            <label class="form-label mono">{{ t('tenants.newTier') }}</label>
            <select v-model="editTier" class="form-input mono">
              <option value="STANDARD">STANDARD</option>
              <option value="PREMIUM">PREMIUM</option>
            </select>
          </div>
          <div class="form-row">
            <label class="form-label mono">{{ t('tenants.newRateLimit') }}</label>
            <input v-model.number="editRateLimit" type="number" min="1" class="form-input mono" />
          </div>
          <div class="modal__foot">
            <button class="btn-line" @click="editOpen = false">{{ t('tenants.newCancel') }}</button>
            <button
              class="btn-line btn-line--ok"
              :disabled="!editName.trim() || updateTenantMutation.isPending.value"
              @click="submitEdit"
            >
              {{ t('tenants.editSave') }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ========== 编辑 customParams modal ========== -->
    <Teleport to="body">
      <div v-if="cpEditOpen" class="modal" role="dialog" aria-modal="true">
        <div class="modal__bg" @click="cpEditOpen = false" />
        <div class="modal__dialog modal__dialog--wide">
          <h2 class="modal__title">{{ t('tenants.cpModalTitle') }}</h2>
          <p class="cp-modal__hint mono">{{ t('tenants.cpModalHint') }}</p>
          <textarea
            v-model="cpDraftRaw"
            class="cp-modal__json mono"
            :class="{ 'cparams__json--invalid': !cpDraftParsed.ok }"
            spellcheck="false"
            rows="16"
            placeholder='{ "field": { "type": "string", "required": true } }'
          />
          <div v-if="!cpDraftParsed.ok" class="cparams__err mono">
            ✗ {{ t('tenants.cpInvalid') }}
          </div>
          <div class="modal__foot">
            <button class="btn-line" @click="cpEditOpen = false">{{ t('tenants.newCancel') }}</button>
            <button
              class="btn-line btn-line--ok"
              :disabled="!cpDraftParsed.ok"
              @click="applyCpEdit"
            >
              {{ t('tenants.cpApply') }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.ten {
  display: grid;
  grid-template-columns: 280px 480px 1fr;
  gap: 0;
  height: calc(100vh - 56px);
  background: var(--bg-base);
}

.ten__col {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border-right: 1px solid var(--line-strong);
  overflow: hidden;
}
.ten__col--right { border-right: 0; }

.ten__col-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--s-3) var(--s-4);
  border-bottom: 1px solid var(--line-soft);
  flex-shrink: 0;
}
.ten__col-title {
  color: var(--fg-secondary);
  font-size: var(--fs-xsmall);
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.ten__col-count { color: var(--fg-muted); font-size: var(--fs-xsmall); }

.ten__search { padding: var(--s-3) var(--s-4); }
.ten__input {
  width: 100%;
  background: var(--bg-elev-1);
  border: 1px solid var(--line-strong);
  color: var(--fg-primary);
  font-size: var(--fs-small);
  padding: 6px 10px;
  border-radius: var(--r-sm);
  outline: none;
}
.ten__input:focus { border-color: var(--accent); }

.ten__list {
  list-style: none;
  margin: 0;
  padding: 0;
  flex: 1;
  overflow-y: auto;
}
.ten__list-item {
  display: grid;
  grid-template-columns: max-content 1fr max-content;
  align-items: center;
  gap: var(--s-2);
  padding: 8px var(--s-4);
  border-bottom: 1px solid var(--line-soft);
  cursor: pointer;
  transition: background-color 120ms;
}
.ten__list-item:hover { background: var(--bg-elev-1); }
.ten__list-item.is-active {
  background: var(--bg-elev-1);
  box-shadow: inset 3px 0 0 var(--accent);
}
.ten__list-item.is-disabled { opacity: 0.55; }
.ten__list-id {
  font-size: var(--fs-xsmall);
  color: var(--fg-primary);
  font-weight: 500;
}
.ten__list-name {
  font-size: var(--fs-small);
  color: var(--fg-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ten__col-foot {
  padding: var(--s-3) var(--s-4);
  border-top: 1px solid var(--line-soft);
}

.ten__state {
  padding: var(--s-5);
  color: var(--fg-muted);
  text-align: center;
}
.ten__state--err { color: var(--status-down); }

/* ─── 中栏 detail ─── */
.ten-detail__head {
  padding: var(--s-4) var(--s-5);
  border-bottom: 1px solid var(--line-soft);
  flex-shrink: 0;
}
.ten-detail__title {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  margin-bottom: var(--s-2);
}
.ten-detail__id {
  font-family: var(--font-display);
  font-size: var(--fs-h2);
  color: var(--fg-primary);
  letter-spacing: 0;
}
.ten-detail__name {
  color: var(--fg-secondary);
  font-size: var(--fs-base);
  margin-bottom: var(--s-1);
}
.ten-detail__meta {
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
  margin-bottom: var(--s-3);
}
.ten-detail__actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.ten-tabs {
  display: flex;
  gap: 0;
  padding: 0 var(--s-5);
  border-bottom: 1px solid var(--line-soft);
  flex-shrink: 0;
}
.ten-tabs button {
  background: transparent;
  border: 0;
  color: var(--fg-muted);
  font-family: var(--font-mono);
  font-size: var(--fs-xsmall);
  letter-spacing: 0.1em;
  padding: 10px var(--s-3);
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: color 120ms, border-color 120ms;
}
.ten-tabs button:hover { color: var(--fg-secondary); }
.ten-tabs button.is-active {
  color: var(--accent);
  border-bottom-color: var(--accent);
}

.ten-tab-body {
  flex: 1;
  overflow-y: auto;
  padding: var(--s-4) var(--s-5);
}

.kv {
  display: grid;
  grid-template-columns: 120px 1fr;
  row-gap: var(--s-3);
  font-size: var(--fs-small);
  margin: 0;
}
.kv dt { color: var(--fg-muted); margin: 0; }
.kv dd { color: var(--fg-primary); display: flex; align-items: center; gap: 6px; margin: 0; }

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fs-small);
}
.data-table thead th {
  text-align: left;
  padding: 6px var(--s-3);
  color: var(--fg-muted);
  font-weight: 400;
  font-size: var(--fs-xsmall);
  letter-spacing: 0.12em;
  border-bottom: 1px solid var(--line-soft);
}
.data-table tbody td {
  padding: 6px var(--s-3);
  border-bottom: 1px solid var(--line-soft);
  color: var(--fg-primary);
}
.truncate { max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.grants {
  list-style: none;
  margin: 0;
  padding: 0;
}
.grants__item {
  display: grid;
  grid-template-columns: max-content 1fr max-content max-content;
  align-items: center;
  gap: var(--s-2);
  padding: 6px var(--s-3);
  border-bottom: 1px solid var(--line-soft);
  cursor: pointer;
  transition: background-color 120ms;
}
.grants__item:hover { background: var(--bg-elev-1); }
.grants__item.is-active {
  background: var(--bg-elev-1);
  box-shadow: inset 3px 0 0 var(--accent);
}
.grants__item.is-disabled { opacity: 0.55; }
.grants__action {
  color: var(--fg-primary);
  font-size: var(--fs-small);
}
.grants__revoke {
  padding: 0 6px;
  min-height: 22px;
  font-size: var(--fs-tiny);
}

/* ─── 右栏 SQL 编辑器 ─── */
.sql-meta {
  padding: var(--s-3) var(--s-4);
  color: var(--fg-secondary);
  font-size: var(--fs-small);
  border-bottom: 1px solid var(--line-soft);
}
.sql-editor {
  flex: 1;
  min-height: 280px;
  border-bottom: 1px solid var(--line-soft);
  background: #1e1e1e;
}
.sql-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--fg-muted);
  font-size: var(--fs-small);
}
.sql-subset {
  padding: var(--s-3) var(--s-4);
  font-size: var(--fs-xsmall);
  border-bottom: 1px solid var(--line-soft);
}
.subset { display: flex; align-items: flex-start; gap: 6px; flex-wrap: wrap; }
.subset__list {
  color: var(--fg-primary);
  letter-spacing: 0.04em;
}
.subset--err   { color: var(--status-down); }
.subset--muted { color: var(--fg-muted); }
/* customParams 面板 */
.sql-cparams {
  padding: var(--s-3) var(--s-4);
  font-size: var(--fs-xsmall);
  border-bottom: 1px solid var(--line-soft);
}
.cparams__head {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--fg-secondary);
  letter-spacing: 0.1em;
  text-transform: uppercase;
  font-size: var(--fs-tiny);
  margin-bottom: var(--s-2);
}
.cparams__count { color: var(--fg-muted); }
.cparams__gen { margin-left: auto; padding: 0 8px; min-height: 20px; font-size: var(--fs-tiny); }
.cparams__list {
  list-style: none;
  margin: 0 0 var(--s-2);
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.cparams__chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 6px;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  background: var(--bg-elev-1);
}
.cparams__name { color: var(--accent); }
.cparams__type { color: var(--fg-muted); font-size: var(--fs-tiny); }
.cparams__none { color: var(--fg-muted); }
.cparams__err { color: var(--status-down); margin-top: 4px; font-size: var(--fs-xsmall); }

/* customParams 编辑弹窗 */
.cp-modal__hint {
  color: var(--fg-muted);
  font-size: var(--fs-tiny);
  line-height: 1.5;
  margin: 0 0 var(--s-3);
}
.cp-modal__json {
  width: 100%;
  resize: vertical;
  background: var(--bg-base);
  border: 1px solid var(--line-strong);
  color: var(--fg-primary);
  font-size: var(--fs-small);
  line-height: 1.6;
  padding: var(--s-3);
  border-radius: var(--r-sm);
  outline: none;
}
.cp-modal__json:focus { border-color: var(--accent); }
.cparams__json--invalid { border-color: var(--status-down); }

.sql-hint {
  padding: var(--s-2) var(--s-4);
  color: var(--status-degraded);
  font-size: var(--fs-xsmall);
  background: rgba(245, 179, 66, 0.06);
  border-bottom: 1px solid var(--line-soft);
}

.sql-foot {
  display: flex;
  justify-content: flex-end;
  gap: var(--s-2);
  padding: var(--s-3) var(--s-4);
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
.btn-line--add { width: 100%; }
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

/* ─── 新建 modal ─── */
.modal {
  position: fixed; inset: 0;
  z-index: 900;
  display: flex; align-items: center; justify-content: center;
}
.modal__bg {
  position: absolute; inset: 0;
  background: rgba(0,0,0,0.6);
  backdrop-filter: blur(2px);
}
.modal__dialog {
  position: relative;
  width: 480px;
  background: var(--bg-elev-1);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  padding: var(--s-5);
}
.modal__dialog--wide { width: 640px; }
.modal__title {
  font-family: var(--font-display);
  font-size: var(--fs-h2);
  margin: 0 0 var(--s-4);
  letter-spacing: 0.02em;
}
.form-row { margin-bottom: var(--s-3); }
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
}
.form-input:focus { border-color: var(--accent); }
.form-input--ro {
  color: var(--fg-muted);
  background: var(--bg-elev-1);
  cursor: default;
}
.form-hint {
  color: var(--fg-muted);
  font-size: var(--fs-tiny);
  margin-top: 4px;
}
.modal__foot {
  display: flex;
  justify-content: flex-end;
  gap: var(--s-2);
  margin-top: var(--s-4);
  padding-top: var(--s-4);
  border-top: 1px solid var(--line-soft);
}
</style>
