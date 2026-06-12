<script setup lang="ts">
/**
 * Templates · 按 action 分组的折叠列表
 *
 * 端点覆盖 (本 view, 7/7 完整):
 *   27. GET    /admin/templates             分页列表 (支持 ?accessType= ?action= ?enabled=)
 *   28. GET    /admin/templates/{id}        详情 (本 view 暂未用, list 已含全部字段)
 *   29. POST   /admin/templates             创建
 *   30. PUT    /admin/templates/{id}        更新
 *   31. DELETE /admin/templates/{id}        软删
 *   32. POST   /admin/templates/{id}/restore 恢复
 *   33. DELETE /admin/templates/{id}/purge   物理删 (X-Purge-Api-Key)
 *
 * 多方言一致性: 同一 action 在 action_template 表可有多行 (POSTGRES/MYSQL/...),
 *   description / paramSchema / datasourceName 必须一致, 后端写入校验 INCONSISTENT_TEMPLATE_FAMILY.
 *   前端在 group 头展示方言胶囊集合, 同时把不一致行标红 (族告警).
 */
import { computed, ref, defineAsyncComponent } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuery, useMutation, useQueryClient } from '@tanstack/vue-query';
import {
  templatesApi,
  type ActionTemplate,
  type AccessType,
  type TemplateCreateRequest,
  type TemplateUpdateRequest,
  type ParamSchema,
  type ParamSchemaEntry,
} from '@shared/api';
import { EcEmpty, EcPill, EcDialectPill } from '@shared/components';
import { useToast } from '@shared/composables/useToast';
import { usePurge } from '@shared/composables/usePurge';
import { formatDatetime } from '@shared/utils/format';
import { extractSqlParams } from '@shared/utils/sqlParams';
import { registerTemplatesLocale } from './locales';

const VueMonacoEditor = defineAsyncComponent(() =>
  import('@guolao/vue-monaco-editor').then(m => m.VueMonacoEditor),
);

registerTemplatesLocale();
const { t } = useI18n();
const toast = useToast();
const purge = usePurge();
const qc = useQueryClient();

/* ─────────────── 状态 ─────────────── */

const search = ref('');
const filterDialect = ref<AccessType | ''>('');
const filterEnabled = ref<'all' | 'enabled' | 'disabled'>('all');
const collapsed = ref<Record<string, boolean>>({});

type DrawerMode = 'create' | 'edit';
const drawerMode = ref<DrawerMode | null>(null);
const drawerTpl = ref<ActionTemplate | null>(null);

/* ─────────────── 列表 ─────────────── */

const tplQuery = useQuery({
  queryKey: ['templates', 'list', 'all'] as const,
  queryFn: () => templatesApi.list({ page: 1, size: 500 }),
  staleTime: 30_000,
});

const allTemplates = computed<ActionTemplate[]>(() => tplQuery.data.value?.records ?? []);

const filtered = computed<ActionTemplate[]>(() => {
  const kw = search.value.trim().toLowerCase();
  return allTemplates.value.filter(tpl => {
    if (filterDialect.value && tpl.accessType !== filterDialect.value) return false;
    if (filterEnabled.value === 'enabled'  && !tpl.enabled) return false;
    if (filterEnabled.value === 'disabled' &&  tpl.enabled) return false;
    if (kw) {
      const hay = (tpl.action + ' ' + tpl.name + ' ' + (tpl.description ?? '')).toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  });
});

interface TplGroup {
  action: string;
  rows: ActionTemplate[];
  dialects: AccessType[];
  isAsync: boolean;
  isInconsistent: boolean;
  allDisabled: boolean;
}

/** 按 action 分组. 多方言一致性: description/paramSchema/datasourceName 不一致 → 标红 */
const grouped = computed<TplGroup[]>(() => {
  const map = new Map<string, ActionTemplate[]>();
  for (const t0 of filtered.value) {
    const arr = map.get(t0.action) ?? [];
    arr.push(t0);
    map.set(t0.action, arr);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([action, rows]) => {
      rows.sort((a, b) => a.accessType.localeCompare(b.accessType));
      const dialects = rows.map(r => r.accessType);
      const isAsync = rows.some(r => r.isLongRunning);
      let isInconsistent = false;
      if (rows.length > 1) {
        const first = rows[0]!;
        const desc = first.description;
        const ds = first.datasourceName;
        const psStr = JSON.stringify(first.paramSchema ?? {});
        for (let i = 1; i < rows.length; i++) {
          const r = rows[i]!;
          if (r.description !== desc || r.datasourceName !== ds ||
              JSON.stringify(r.paramSchema ?? {}) !== psStr) {
            isInconsistent = true;
            break;
          }
        }
      }
      const allDisabled = rows.every(r => !r.enabled || r.deleted);
      return { action, rows, dialects, isAsync, isInconsistent, allDisabled };
    });
});

function toggleGroup(action: string): void {
  collapsed.value[action] = !collapsed.value[action];
}
function isExpanded(action: string): boolean {
  return !collapsed.value[action];
}

/* ─────────────── paramSchema 展示 helpers ─────────────── */

interface PsRow extends ParamSchemaEntry { field: string }
function paramSchemaRows(ps: ParamSchema | undefined): PsRow[] {
  if (!ps || typeof ps !== 'object') return [];
  return Object.entries(ps).map(([field, entry]) => ({ field, ...entry }));
}

/* ─────────────── 抽屉表单 ─────────────── */

const fAction = ref('');
const fAccessType = ref<AccessType>('POSTGRES');
const fName = ref('');
const fDescription = ref('');
const fDatasource = ref('');
const fSqlTemplate = ref('');
const fApiPath = ref('');
const fApiMethod = ref<'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'>('GET');
const fApiBodyTemplate = ref('');
const fParamSchemaRaw = ref('{}');
const fMaxRows = ref<number>(-1);
const fIsLongRunning = ref(false);
const fTimeoutSeconds = ref<number>(5);

const drawerOpen = computed(() => drawerMode.value !== null);
const isDbType = computed(() => fAccessType.value !== 'API');

function openCreate(): void {
  drawerMode.value = 'create';
  drawerTpl.value = null;
  fAction.value = '';
  fAccessType.value = 'POSTGRES';
  fName.value = '';
  fDescription.value = '';
  fDatasource.value = '';
  fSqlTemplate.value = '';
  fApiPath.value = '';
  fApiMethod.value = 'GET';
  fApiBodyTemplate.value = '';
  fParamSchemaRaw.value = '{}';
  fMaxRows.value = 500;
  fIsLongRunning.value = false;
  fTimeoutSeconds.value = 5;
}

function openEdit(tpl: ActionTemplate): void {
  drawerMode.value = 'edit';
  drawerTpl.value = tpl;
  fAction.value = tpl.action;
  fAccessType.value = tpl.accessType;
  fName.value = tpl.name;
  fDescription.value = tpl.description;
  fDatasource.value = tpl.datasourceName ?? '';
  fSqlTemplate.value = tpl.sqlTemplate ?? '';
  fApiPath.value = tpl.apiPath ?? '';
  fApiMethod.value = (tpl.apiMethod as typeof fApiMethod.value) ?? 'GET';
  fApiBodyTemplate.value = tpl.apiBodyTemplate ?? '';
  fParamSchemaRaw.value = JSON.stringify(tpl.paramSchema ?? {}, null, 2);
  fMaxRows.value = tpl.maxRows;
  fIsLongRunning.value = tpl.isLongRunning;
  fTimeoutSeconds.value = tpl.timeoutSeconds;
}

function closeDrawer(): void {
  drawerMode.value = null;
  drawerTpl.value = null;
}

/** 校验 paramSchema JSON 是否合法 */
const paramSchemaParsed = computed<{ ok: boolean; value: ParamSchema | null }>(() => {
  try {
    const v = JSON.parse(fParamSchemaRaw.value);
    if (v && typeof v === 'object' && !Array.isArray(v)) return { ok: true, value: v };
    return { ok: false, value: null };
  } catch { return { ok: false, value: null }; }
});

/* ─────────────── 从 SQL 生成 paramSchema ─────────────── */

/** 从当前 SQL 生成参数, 合并进 paramSchema (保留已有条目, 只补新占位符) */
function generateParamsFromSql(): void {
  const extracted = extractSqlParams(fSqlTemplate.value);
  if (!extracted.length) {
    toast.info(t('templates.genNoPlaceholders'));
    return;
  }
  // 当前 schema 合法则合并进去, 非法则从空起 (无法合并进坏 JSON)
  const base: ParamSchema = paramSchemaParsed.value.ok
    ? { ...(paramSchemaParsed.value.value as ParamSchema) }
    : {};
  const added: string[] = [];
  for (const { name, type } of extracted) {
    if (!(name in base)) {
      base[name] = { type };
      added.push(name);
    }
  }
  fParamSchemaRaw.value = JSON.stringify(base, null, 2);

  if (added.length) toast.ok(t('templates.genAdded', { n: added.length, names: added.join(', ') }));
  else toast.info(t('templates.genAllPresent'));

  const inSql = new Set(extracted.map(e => e.name));
  const stale = Object.keys(base).filter(k => !inSql.has(k));
  if (stale.length) toast.warn(t('templates.genStale', { n: stale.length, names: stale.join(', ') }));
}

const formValid = computed<boolean>(() => {
  if (!fAction.value.trim()) return false;
  if (!fName.value.trim()) return false;
  if (!paramSchemaParsed.value.ok) return false;
  if (isDbType.value && !fSqlTemplate.value.trim()) return false;
  if (!isDbType.value && !fApiPath.value.trim()) return false;
  const mr = Number(fMaxRows.value);
  if (!Number.isInteger(mr) || mr < 1 || mr > 10000) return false;
  return true;
});

/* ─────────────── Mutations ─────────────── */

const createMutation = useMutation({
  mutationFn: (body: TemplateCreateRequest) => templatesApi.create(body),
  onSuccess: () => {
    toast.ok(t('templates.toastCreated'));
    closeDrawer();
    qc.invalidateQueries({ queryKey: ['templates'] });
  },
  onError: (err: Error) => toast.fromError(err),
});

const updateMutation = useMutation({
  mutationFn: (vars: { id: number; body: TemplateUpdateRequest }) =>
    templatesApi.update(vars.id, vars.body),
  onSuccess: () => {
    toast.ok(t('templates.toastUpdated'));
    closeDrawer();
    qc.invalidateQueries({ queryKey: ['templates'] });
  },
  onError: (err: Error) => toast.fromError(err),
});

const toggleEnabledMutation = useMutation({
  mutationFn: (vars: { id: number; enabled: boolean }) =>
    templatesApi.update(vars.id, { enabled: vars.enabled }),
  onSuccess: () => {
    toast.ok(t('templates.toastUpdated'));
    qc.invalidateQueries({ queryKey: ['templates'] });
  },
  onError: (err: Error) => toast.fromError(err),
});

const softDelMutation = useMutation({
  mutationFn: (id: number) => templatesApi.softDelete(id),
  onSuccess: () => {
    toast.ok(t('templates.toastSoftDeleted'));
    qc.invalidateQueries({ queryKey: ['templates'] });
  },
  onError: (err: Error) => toast.fromError(err),
});

const restoreMutation = useMutation({
  mutationFn: (id: number) => templatesApi.restore(id),
  onSuccess: () => {
    toast.ok(t('templates.toastRestored'));
    qc.invalidateQueries({ queryKey: ['templates'] });
  },
  onError: (err: Error) => toast.fromError(err),
});

/* ─────────────── submit ─────────────── */

function submit(): void {
  if (!formValid.value) return;
  const ps = paramSchemaParsed.value.value!;
  const baseBody: TemplateCreateRequest = {
    action: fAction.value.trim(),
    accessType: fAccessType.value,
    name: fName.value.trim(),
    description: fDescription.value.trim(),
    datasourceName: fDatasource.value.trim() || undefined,
    paramSchema: ps,
    maxRows: Number(fMaxRows.value) || 500,
    isLongRunning: fIsLongRunning.value,
    timeoutSeconds: Number(fTimeoutSeconds.value) || 5,
  };
  if (isDbType.value) {
    baseBody.sqlTemplate = fSqlTemplate.value;
  } else {
    baseBody.apiPath = fApiPath.value.trim();
    baseBody.apiMethod = fApiMethod.value;
    if (fApiBodyTemplate.value.trim()) baseBody.apiBodyTemplate = fApiBodyTemplate.value;
  }

  if (drawerMode.value === 'create') {
    createMutation.mutate(baseBody);
  } else if (drawerMode.value === 'edit' && drawerTpl.value) {
    // edit 不允许改 action / accessType (复合主键), 把它们摘掉
    const upd: TemplateUpdateRequest = {
      name: baseBody.name,
      description: baseBody.description,
      datasourceName: baseBody.datasourceName,
      paramSchema: baseBody.paramSchema,
      maxRows: baseBody.maxRows,
      isLongRunning: baseBody.isLongRunning,
      timeoutSeconds: baseBody.timeoutSeconds,
    };
    if (isDbType.value) upd.sqlTemplate = baseBody.sqlTemplate;
    else {
      upd.apiPath = baseBody.apiPath;
      upd.apiMethod = baseBody.apiMethod;
      upd.apiBodyTemplate = baseBody.apiBodyTemplate;
    }
    updateMutation.mutate({ id: drawerTpl.value.templateId, body: upd });
  }
}

/* ─────────────── purge ─────────────── */

async function onPurge(tpl: ActionTemplate): Promise<void> {
  const ok = await purge({
    title: t('templates.purgeTitle'),
    subject: `#${tpl.templateId} · ${tpl.action} (${tpl.accessType})`,
    expectedId: String(tpl.templateId),
    cascade: [{ count: '—', label: t('templates.purgeCascadeMsg') }],
    execute: purgeKey => templatesApi.purge(tpl.templateId, { purgeKey }),
  });
  if (ok) {
    toast.ok(t('templates.toastPurged'));
    qc.invalidateQueries({ queryKey: ['templates'] });
  }
}
</script>

<template>
  <main class="tpl">
    <!-- header + toolbar -->
    <header class="tpl__head">
      <div>
        <h1 class="tpl__title">{{ t('templates.title') }}</h1>
        <span class="tpl__sub mono">{{ t('templates.subtitle') }}</span>
      </div>
      <div class="tpl__toolbar">
        <input
          v-model="search"
          type="search"
          class="tpl__input mono"
          :placeholder="t('templates.search')"
        />
        <select v-model="filterDialect" class="tpl__filter mono">
          <option value="">{{ t('templates.filterDialect') }}</option>
          <option value="POSTGRES">PG</option>
          <option value="MYSQL">MYSQL</option>
          <option value="ORACLE">ORACLE</option>
          <option value="SQLSERVER">MSSQL</option>
          <option value="API">API</option>
        </select>
        <select v-model="filterEnabled" class="tpl__filter mono">
          <option value="all">{{ t('templates.filterEnabled') }}</option>
          <option value="enabled">{{ t('templates.filterEnabledY') }}</option>
          <option value="disabled">{{ t('templates.filterEnabledN') }}</option>
        </select>
        <button class="btn-line btn-line--ok" @click="openCreate">{{ t('templates.addNew') }}</button>
      </div>
    </header>

    <div v-if="tplQuery.isLoading.value" class="tpl__state mono">{{ t('templates.loading') }}</div>
    <div v-else-if="tplQuery.isError.value" class="tpl__state tpl__state--err">
      <p class="mono">{{ t('templates.loadFailed') }}</p>
      <button class="btn-line" @click="tplQuery.refetch()">{{ t('templates.retry') }}</button>
    </div>
    <EcEmpty v-else-if="!grouped.length" size="lg" :text="t('templates.empty')" />

    <div v-else class="tpl__groups">
      <section
        v-for="g in grouped"
        :key="g.action"
        class="tpl-group"
        :class="{
          'tpl-group--collapsed': !isExpanded(g.action),
          'tpl-group--disabled': g.allDisabled,
        }"
      >
        <header class="tpl-group__head" @click="toggleGroup(g.action)">
          <span class="tpl-group__chevron mono">{{ isExpanded(g.action) ? '▾' : '▸' }}</span>
          <span class="tpl-group__name mono">{{ g.action }}</span>
          <span class="tpl-group__dialects">
            <EcDialectPill
              v-for="d in g.dialects"
              :key="d"
              :dialect="d"
              :inconsistent="g.isInconsistent"
            />
          </span>
          <EcPill v-if="g.isAsync" kind="async">{{ t('templates.groupAsync') }}</EcPill>
          <span class="tpl-group__count mono">{{ g.rows.length }} {{ t('templates.groupCount') }}</span>
        </header>

        <div v-if="isExpanded(g.action)" class="tpl-group__body">
          <div v-for="row in g.rows" :key="row.templateId" class="tpl-row" :class="{ 'tpl-row--disabled': !row.enabled || row.deleted }">
            <header class="tpl-row__head">
              <EcDialectPill :dialect="row.accessType" />
              <span class="tpl-row__name">{{ row.name }}</span>
              <span class="tpl-row__id mono">#{{ row.templateId }}</span>
              <span v-if="row.deleted" class="tpl-row__tag mono">soft-deleted</span>
              <span v-else-if="!row.enabled" class="tpl-row__tag mono">disabled</span>
              <span class="tpl-row__actions">
                <button class="btn-line" @click="openEdit(row)">{{ t('templates.btnEdit') }}</button>
                <button
                  v-if="!row.deleted"
                  class="btn-line"
                  @click="toggleEnabledMutation.mutate({ id: row.templateId, enabled: !row.enabled })"
                >
                  {{ row.enabled ? t('templates.btnDisable') : t('templates.btnEnable') }}
                </button>
                <button
                  v-if="!row.deleted"
                  class="btn-line"
                  @click="softDelMutation.mutate(row.templateId)"
                >
                  {{ t('templates.btnSoftDel') }}
                </button>
                <button
                  v-else
                  class="btn-line"
                  @click="restoreMutation.mutate(row.templateId)"
                >
                  {{ t('templates.btnRestore') }}
                </button>
                <button class="btn-line btn-line--purge" @click="onPurge(row)">
                  {{ t('templates.btnPurge') }}
                </button>
              </span>
            </header>

            <div class="tpl-row__body">
              <div class="tpl-row__col">
                <div class="tpl-sec-label mono">{{ t('templates.sectionMeta') }}</div>
                <dl class="kv">
                  <dt>{{ t('templates.metaDescription') }}</dt><dd>{{ row.description }}</dd>
                  <dt>{{ t('templates.metaDatasource') }}</dt><dd class="mono">{{ row.datasourceName }}</dd>
                  <dt>{{ t('templates.metaMaxRows') }}</dt><dd class="mono">{{ row.maxRows }}</dd>
                  <dt>{{ t('templates.metaTimeout') }}</dt><dd class="mono">{{ row.timeoutSeconds }}</dd>
                  <dt>{{ t('templates.metaLongRunning') }}</dt><dd class="mono">{{ row.isLongRunning ? 'true' : 'false' }}</dd>
                  <dt>{{ t('templates.metaUpdated') }}</dt><dd class="mono">{{ formatDatetime(row.updatedAt) }}</dd>
                </dl>
              </div>

              <div class="tpl-row__col tpl-row__col--wide">
                <div class="tpl-sec-label mono">{{ t('templates.sectionSql') }}</div>
                <pre v-if="row.accessType !== 'API'" class="tpl-sql mono">{{ row.sqlTemplate || t('templates.noSql') }}</pre>
                <div v-else class="tpl-api">
                  <div class="kv kv--tight">
                    <dt>method</dt><dd class="mono">{{ row.apiMethod ?? 'GET' }}</dd>
                    <dt>path</dt><dd class="mono">{{ row.apiPath ?? '—' }}</dd>
                  </div>
                  <pre v-if="row.apiBodyTemplate" class="tpl-sql mono">{{ row.apiBodyTemplate }}</pre>
                </div>
              </div>

              <div class="tpl-row__col">
                <div class="tpl-sec-label mono">{{ t('templates.sectionParams') }}</div>
                <table v-if="paramSchemaRows(row.paramSchema).length" class="ps-table mono">
                  <thead>
                    <tr>
                      <th>{{ t('templates.psCol') }}</th>
                      <th>{{ t('templates.psType') }}</th>
                      <th>{{ t('templates.psRequired') }}</th>
                      <th>{{ t('templates.psMaxLen') }}</th>
                      <th>{{ t('templates.psDesc') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="p in paramSchemaRows(row.paramSchema)" :key="p.field">
                      <td>{{ p.field }}</td>
                      <td>{{ p.type }}</td>
                      <td>{{ p.required ? '✓' : '' }}</td>
                      <td>{{ p.maxLength ?? '—' }}</td>
                      <td class="ps-desc">{{ p.description ?? '—' }}</td>
                    </tr>
                  </tbody>
                </table>
                <div v-else class="tpl-empty mono">{{ t('templates.noParams') }}</div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- ========== 抽屉 ========== -->
    <Teleport to="body">
      <div v-if="drawerOpen" class="drawer-overlay" @click="closeDrawer" />
      <aside v-if="drawerOpen" class="drawer" role="dialog" aria-modal="true">
        <header class="drawer__head">
          <h2 class="drawer__title">
            {{ drawerMode === 'create' ? t('templates.drawerCreateTitle') : t('templates.drawerEditTitle') }}
          </h2>
          <button class="drawer__close" aria-label="close" @click="closeDrawer">✕</button>
        </header>

        <div class="drawer__body">
          <div class="form-row form-row--inline">
            <div class="form-half">
              <label class="form-label mono">{{ t('templates.fAction') }}</label>
              <input
                v-model="fAction"
                class="form-input mono"
                :disabled="drawerMode === 'edit'"
                placeholder="order.query"
              />
              <div class="form-hint mono">{{ t('templates.fActionHint') }}</div>
            </div>
            <div class="form-half">
              <label class="form-label mono">{{ t('templates.fAccessType') }}</label>
              <select v-model="fAccessType" class="form-input mono" :disabled="drawerMode === 'edit'">
                <option value="POSTGRES">POSTGRES</option>
                <option value="MYSQL">MYSQL</option>
                <option value="ORACLE">ORACLE</option>
                <option value="SQLSERVER">SQLSERVER</option>
                <option value="API">API</option>
              </select>
            </div>
          </div>

          <div class="form-row">
            <label class="form-label mono">{{ t('templates.fName') }}</label>
            <input v-model="fName" class="form-input" />
          </div>

          <div class="form-row">
            <label class="form-label mono">{{ t('templates.fDescription') }}</label>
            <textarea v-model="fDescription" class="form-input form-input--textarea" rows="2"></textarea>
          </div>

          <div class="form-row">
            <label class="form-label mono">{{ t('templates.fDatasource') }}</label>
            <input v-model="fDatasource" class="form-input mono" placeholder="default" />
          </div>

          <template v-if="isDbType">
            <div class="form-row">
              <label class="form-label mono">{{ t('templates.fSqlTemplate') }}</label>
              <div class="form-monaco">
                <Suspense>
                  <VueMonacoEditor
                    v-model:value="fSqlTemplate"
                    language="sql"
                    theme="vs-dark"
                    :options="{
                      fontFamily: 'JetBrains Mono, monospace',
                      fontSize: 13,
                      minimap: { enabled: false },
                      lineNumbers: 'on',
                      wordWrap: 'on',
                      automaticLayout: true,
                    }"
                  />
                  <template #fallback>
                    <div class="form-loading mono">loading Monaco…</div>
                  </template>
                </Suspense>
              </div>
            </div>
          </template>
          <template v-else>
            <div class="form-row form-row--inline">
              <div class="form-half" style="flex: 0 0 110px">
                <label class="form-label mono">{{ t('templates.fApiMethod') }}</label>
                <select v-model="fApiMethod" class="form-input mono">
                  <option>GET</option>
                  <option>POST</option>
                  <option>PUT</option>
                  <option>PATCH</option>
                  <option>DELETE</option>
                </select>
              </div>
              <div class="form-half" style="flex: 1">
                <label class="form-label mono">{{ t('templates.fApiPath') }}</label>
                <input v-model="fApiPath" class="form-input mono" placeholder="/orders?status={status}" />
              </div>
            </div>
            <div class="form-row">
              <label class="form-label mono">{{ t('templates.fApiBodyTemplate') }}</label>
              <textarea v-model="fApiBodyTemplate" class="form-input form-input--textarea mono" rows="4" :placeholder="'{&quot;userId&quot;: &quot;{{userId}}&quot;}'"></textarea>
            </div>
          </template>

          <div class="form-row">
            <div class="form-label-row">
              <label class="form-label mono">{{ t('templates.fParamSchema') }}</label>
              <button
                v-if="isDbType"
                type="button"
                class="btn-line btn-line--gen"
                :disabled="!fSqlTemplate.trim()"
                @click="generateParamsFromSql"
              >{{ t('templates.genFromSql') }}</button>
            </div>
            <textarea
              v-model="fParamSchemaRaw"
              class="form-input form-input--textarea mono"
              rows="8"
              :class="{ 'form-input--invalid': !paramSchemaParsed.ok }"
            ></textarea>
            <div v-if="!paramSchemaParsed.ok" class="form-hint form-hint--err mono">
              ✗ {{ t('templates.drawerInvalidJson') }}
            </div>
            <div v-else class="form-hint mono">{{ t('templates.fParamSchemaHint') }}</div>
          </div>

          <div class="form-row form-row--inline">
            <div class="form-half">
              <label class="form-label mono">{{ t('templates.fMaxRows') }}</label>
              <input v-model.number="fMaxRows" type="number" min="1" max="10000" class="form-input mono" />
            </div>
            <div class="form-half">
              <label class="form-label mono">{{ t('templates.fTimeoutSeconds') }}</label>
              <input v-model.number="fTimeoutSeconds" type="number" min="1" class="form-input mono" />
            </div>
            <div class="form-half">
              <label class="form-label mono">{{ t('templates.fIsLongRunning') }}</label>
              <select v-model="fIsLongRunning" class="form-input mono">
                <option :value="false">false</option>
                <option :value="true">true</option>
              </select>
            </div>
          </div>
        </div>

        <footer class="drawer__foot">
          <button class="btn-line" @click="closeDrawer">{{ t('templates.drawerCancel') }}</button>
          <button
            class="btn-line btn-line--ok"
            :disabled="!formValid || createMutation.isPending.value || updateMutation.isPending.value"
            @click="submit"
          >
            {{
              createMutation.isPending.value || updateMutation.isPending.value
                ? t('templates.drawerSaving')
                : drawerMode === 'create'
                  ? t('templates.drawerCreate')
                  : t('templates.drawerSave')
            }}
          </button>
        </footer>
      </aside>
    </Teleport>
  </main>
</template>

<style scoped>
.tpl { padding: var(--s-5) var(--s-6); }

.tpl__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--s-4);
  margin-bottom: var(--s-5);
  padding-bottom: var(--s-3);
  border-bottom: 1px solid var(--line-soft);
}
.tpl__title {
  font-family: var(--font-display);
  font-size: var(--fs-h1);
  font-weight: 500;
  letter-spacing: -0.015em;
  margin: 0 0 var(--s-1);
}
.tpl__sub {
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
  letter-spacing: 0.06em;
}
.tpl__toolbar {
  display: flex;
  gap: var(--s-3);
  align-items: center;
  flex-wrap: wrap;
}
.tpl__input,
.tpl__filter {
  background: var(--bg-elev-1);
  border: 1px solid var(--line-strong);
  color: var(--fg-primary);
  font-size: var(--fs-small);
  padding: 6px 10px;
  border-radius: var(--r-sm);
  outline: none;
}
.tpl__input { min-width: 260px; }
.tpl__input:focus,
.tpl__filter:focus { border-color: var(--accent); }

.tpl__state {
  padding: var(--s-6);
  color: var(--fg-muted);
  text-align: center;
}
.tpl__state--err { color: var(--status-down); }

.tpl__groups {
  display: flex;
  flex-direction: column;
  gap: var(--s-4);
}
.tpl-group {
  background: var(--bg-elev-1);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  overflow: hidden;
}
.tpl-group--disabled { opacity: 0.65; }
.tpl-group__head {
  display: flex;
  align-items: center;
  gap: var(--s-3);
  padding: var(--s-3) var(--s-4);
  cursor: pointer;
  user-select: none;
  border-bottom: 1px solid var(--line-soft);
  transition: background-color 120ms;
}
.tpl-group--collapsed .tpl-group__head { border-bottom: 0; }
.tpl-group__head:hover { background: rgba(255,255,255,0.02); }
.tpl-group__chevron {
  color: var(--accent);
  width: 14px;
  text-align: center;
}
.tpl-group__name {
  color: var(--fg-primary);
  font-size: var(--fs-base);
  font-weight: 500;
  letter-spacing: 0.04em;
}
.tpl-group__dialects {
  display: flex;
  gap: 4px;
  flex: 1;
}
.tpl-group__count {
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
}

.tpl-group__body {
  display: flex;
  flex-direction: column;
}

.tpl-row {
  padding: var(--s-3) var(--s-4) var(--s-4);
  border-bottom: 1px solid var(--line-soft);
}
.tpl-row:last-child { border-bottom: 0; }
.tpl-row--disabled { opacity: 0.65; }
.tpl-row__head {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  margin-bottom: var(--s-3);
}
.tpl-row__name {
  color: var(--fg-primary);
  font-size: var(--fs-small);
  font-weight: 500;
}
.tpl-row__id {
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
}
.tpl-row__tag {
  color: var(--fg-muted);
  font-size: var(--fs-tiny);
  padding: 1px 6px;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
}
.tpl-row__actions {
  margin-left: auto;
  display: flex;
  gap: 4px;
}
.tpl-row__body {
  display: grid;
  grid-template-columns: 220px 1fr 1fr;
  gap: var(--s-4);
}
.tpl-row__col { min-width: 0; }
.tpl-row__col--wide { min-width: 0; }

.tpl-sec-label {
  color: var(--fg-muted);
  font-size: var(--fs-tiny);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  margin-bottom: 6px;
}
.tpl-sql {
  background: var(--bg-base);
  border: 1px solid var(--line-soft);
  padding: var(--s-3);
  font-size: var(--fs-xsmall);
  color: var(--accent);
  border-radius: var(--r-sm);
  max-height: 180px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-all;
  margin: 0;
}
.tpl-api .kv { margin-bottom: var(--s-2); }
.tpl-empty {
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
  padding: var(--s-2);
}

.kv {
  display: grid;
  grid-template-columns: max-content 1fr;
  column-gap: var(--s-3);
  row-gap: 4px;
  font-size: var(--fs-xsmall);
  margin: 0;
}
.kv--tight { row-gap: 2px; }
.kv dt { color: var(--fg-muted); margin: 0; }
.kv dd {
  color: var(--fg-primary);
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ps-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fs-xsmall);
}
.ps-table thead th {
  text-align: left;
  padding: 4px 6px;
  color: var(--fg-muted);
  font-weight: 400;
  font-size: var(--fs-tiny);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  border-bottom: 1px solid var(--line-soft);
}
.ps-table tbody td {
  padding: 4px 6px;
  border-bottom: 1px solid var(--line-soft);
  color: var(--fg-primary);
  vertical-align: top;
}
.ps-table tbody tr:last-child td { border-bottom: 0; }
.ps-desc {
  color: var(--fg-secondary);
  word-break: break-all;
  max-width: 220px;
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

/* ─── 抽屉 (复用 datasources 样式但稍宽) ─── */
.drawer-overlay {
  position: fixed; inset: 0;
  background: rgba(0,0,0,0.5);
  z-index: 850;
}
.drawer {
  position: fixed;
  top: 0; right: 0; bottom: 0;
  width: 640px;
  max-width: 95vw;
  background: var(--bg-elev-1);
  border-left: 1px solid var(--line-strong);
  z-index: 860;
  display: flex;
  flex-direction: column;
  animation: slide 220ms cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes slide {
  from { transform: translateX(100%); }
  to { transform: none; }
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
.form-row { margin-bottom: var(--s-3); }
.form-row--inline {
  display: flex;
  gap: var(--s-3);
}
.form-half {
  display: flex;
  flex-direction: column;
  flex: 1;
}
.form-label {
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
  font-family: var(--font-mono);
  min-height: 60px;
}
.form-input--invalid { border-color: var(--status-down); }
.form-hint {
  color: var(--fg-muted);
  font-size: var(--fs-tiny);
  margin-top: 4px;
}
.form-hint--err { color: var(--status-down); }

.form-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}
.form-label-row .form-label { margin-bottom: 0; }
.btn-line--gen {
  min-height: 22px;
  padding: 2px 8px;
  font-size: var(--fs-tiny);
}

.form-monaco {
  height: 220px;
  border: 1px solid var(--line-strong);
  background: #1e1e1e;
}
.form-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--fg-muted);
  font-size: var(--fs-small);
}
</style>
