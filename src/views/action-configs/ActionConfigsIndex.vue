<script setup lang="ts">
/**
 * Action Grants · 跨租户授权管理
 *
 * 端点覆盖 (本 view, 6/6 完整):
 *   9.  GET    /admin/tenants/{tid}/action-configs              租户的 grant 列表
 *   10. GET    /admin/tenants/{tid}/actions/{action}/grant      单条 (本 view 未用)
 *   11. POST   /admin/tenants/{tid}/actions/{action}/grant      授权
 *   12. PUT    /admin/tenants/{tid}/actions/{action}/grant      修改 (本 view 只改 enabled)
 *   13. DELETE /admin/tenants/{tid}/actions/{action}/grant      撤销
 *   14. POST   /admin/tenants/{tid}/actions/grant-all-defaults  一键授权
 *
 * 设计:
 *  - 跨租户视角, 与 /tenants 的"单租户 ACTIONS tab"互补
 *  - 后端只有 per-tenant list, 这里并发拉所有租户 grants, 客户端按 action 重组
 *  - customSql 复杂编辑跳到 /tenants?tid=X, 不在这页重复 Monaco
 */
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuery, useMutation, useQueryClient, useQueries } from '@tanstack/vue-query';
import {
  tenantsApi,
  templatesApi,
  actionConfigsApi,
  type TenantConfig,
  type TenantActionConfig,
  type ActionTemplate,
  type AccessType,
} from '@shared/api';
import { EcEmpty, EcPill, EcDialectPill, EcStatusDot } from '@shared/components';
import { useToast } from '@shared/composables/useToast';

import { registerActionConfigsLocale } from './locales';

registerActionConfigsLocale();
const { t } = useI18n();
const toast = useToast();
const qc = useQueryClient();

/* ─────────────── 状态 ─────────────── */

const search = ref('');
const filterDialect = ref<AccessType | ''>('');
const drawerOpen = ref(false);
/** 分组视图: action 视角(哪些商户有此权限) / 商户视角(此商户有哪些权限) */
const groupMode = ref<'action' | 'tenant'>('action');

/* 抽屉表单 */
const newTid = ref<string>('');
const newTemplateId = ref<number | ''>('');
const newDsOverride = ref('');
const newCustomSql = ref('');

/* ─────────────── 数据查询 ─────────────── */

const tenantsQuery = useQuery({
  queryKey: ['tenants', 'list'] as const,
  queryFn: () => tenantsApi.list({ page: 1, size: 200 }),
  staleTime: 30_000,
});

const templatesQuery = useQuery({
  queryKey: ['templates', 'list', 'enabled-for-grants'] as const,
  queryFn: () => templatesApi.list({ page: 1, size: 500, enabled: true }),
  staleTime: 60_000,
});

const tenants = computed<TenantConfig[]>(() => tenantsQuery.data.value?.records ?? []);
const templates = computed<ActionTemplate[]>(() => templatesQuery.data.value?.records ?? []);

/** 并发拉每个租户的 grants. 用 useQueries 让 vue-query 管理生命周期 */
const grantsQueries = useQueries({
  queries: computed(() =>
    tenants.value.map(tn => ({
      queryKey: ['action-configs', 'list', tn.tenantId] as const,
      queryFn: () => actionConfigsApi.list(tn.tenantId),
      staleTime: 30_000,
    })),
  ),
});

const grantsLoading = computed(() => grantsQueries.value.some(q => q.isLoading));

/** 把所有租户的 grants 摊平 + 关联到模板 + 租户 */
interface EnrichedGrant {
  tenant: TenantConfig;
  grant: TenantActionConfig;
  template: ActionTemplate | undefined;
}

const allGrants = computed<EnrichedGrant[]>(() => {
  const tenantMap = new Map(tenants.value.map(tn => [tn.tenantId, tn]));
  const tplById = new Map(templates.value.map(tpl => [tpl.templateId, tpl]));
  const out: EnrichedGrant[] = [];
  grantsQueries.value.forEach((q, i) => {
    const tn = tenants.value[i];
    if (!tn || !q.data) return;
    for (const g of q.data) {
      const tenant = tenantMap.get(g.tenantId) ?? tn;
      out.push({ tenant, grant: g, template: tplById.get(g.templateId) });
    }
  });
  return out;
});

/** 先按 search / filterDialect 过滤, 两种分组共用 */
const filteredGrants = computed<EnrichedGrant[]>(() => {
  const kw = search.value.trim().toLowerCase();
  return allGrants.value.filter(eg => {
    if (filterDialect.value && eg.template?.accessType !== filterDialect.value) return false;
    if (kw) {
      const hay = (eg.grant.action + ' ' + eg.tenant.tenantId + ' ' + eg.tenant.tenantName).toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  });
});

/**
 * 统一分组结构, 两种视图共用模板:
 *  - action 视角: action 为组, dialects 为族方言, rows 为各租户; tenant=null
 *  - 商户视角:   tenant 为组, rows 为各 action; action=''/dialects=[]
 * 零授权(过滤后无 row)的组不出现。
 */
interface Group {
  key: string;
  action: string;
  dialects: AccessType[];
  tenant: TenantConfig | null;
  rows: EnrichedGrant[];
}

const grouped = computed<Group[]>(() => {
  const map = new Map<string, EnrichedGrant[]>();
  const keyOf = (eg: EnrichedGrant) =>
    groupMode.value === 'action' ? eg.grant.action : eg.tenant.tenantId;
  for (const eg of filteredGrants.value) {
    const k = keyOf(eg);
    const arr = map.get(k) ?? [];
    arr.push(eg);
    map.set(k, arr);
  }
  const tenantMap = new Map(tenants.value.map(tn => [tn.tenantId, tn]));
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, rows]) => {
      if (groupMode.value === 'action') {
        rows.sort((a, b) => a.tenant.tenantId.localeCompare(b.tenant.tenantId));
        const ds = new Set<AccessType>();
        for (const r of rows) if (r.template) ds.add(r.template.accessType);
        return { key, action: key, dialects: [...ds], tenant: null, rows };
      }
      rows.sort((a, b) => a.grant.action.localeCompare(b.grant.action));
      return { key, action: '', dialects: [], tenant: tenantMap.get(key) ?? rows[0]!.tenant, rows };
    });
});

/* ─────────────── Mutations ─────────────── */

const toggleEnabledMutation = useMutation({
  mutationFn: (vars: { tid: string; action: string; enabled: boolean }) =>
    actionConfigsApi.update(vars.tid, vars.action, { enabled: vars.enabled }),
  onSuccess: (_d, vars) => {
    toast.ok(t('action-configs.toastUpdated'));
    qc.invalidateQueries({ queryKey: ['action-configs', 'list', vars.tid] });
  },
  onError: (err: Error) => toast.fromError(err),
});

const revokeMutation = useMutation({
  mutationFn: (vars: { tid: string; action: string }) =>
    actionConfigsApi.revoke(vars.tid, vars.action),
  onSuccess: (_d, vars) => {
    toast.ok(t('action-configs.toastRevoked'));
    qc.invalidateQueries({ queryKey: ['action-configs', 'list', vars.tid] });
  },
  onError: (err: Error) => toast.fromError(err),
});

const grantMutation = useMutation({
  mutationFn: (vars: { tid: string; action: string; templateId: number; dsOverride?: string; customSql?: string }) =>
    actionConfigsApi.grant(vars.tid, vars.action, {
      templateId: vars.templateId,
      datasourceNameOverride: vars.dsOverride,
      customSql: vars.customSql,
    }),
  onSuccess: (_d, vars) => {
    toast.ok(t('action-configs.toastGranted'));
    closeDrawer();
    qc.invalidateQueries({ queryKey: ['action-configs', 'list', vars.tid] });
  },
  onError: (err: Error) => toast.fromError(err),
});

const grantAllMutation = useMutation({
  mutationFn: (tid: string) => actionConfigsApi.grantAllDefaults(tid),
  onSuccess: (_d, tid) => {
    toast.ok(t('action-configs.toastGrantAll'));
    closeDrawer();
    qc.invalidateQueries({ queryKey: ['action-configs', 'list', tid] });
  },
  onError: (err: Error) => toast.fromError(err),
});

/* ─────────────── 抽屉 ─────────────── */

function openDrawer(): void {
  newTid.value = tenants.value[0]?.tenantId ?? '';
  newTemplateId.value = '';
  newDsOverride.value = '';
  newCustomSql.value = '';
  drawerOpen.value = true;
}

function closeDrawer(): void {
  drawerOpen.value = false;
  newCustomSql.value = '';
}

const selectedTenantForGrant = computed<TenantConfig | undefined>(() =>
  tenants.value.find(tn => tn.tenantId === newTid.value),
);
const selectedTemplateForGrant = computed<ActionTemplate | undefined>(() =>
  templates.value.find(tpl => tpl.templateId === Number(newTemplateId.value)),
);

const isNewTenantPremium = computed(() => selectedTenantForGrant.value?.tier === 'PREMIUM');

/** 选中租户已授权的 action 集 — 同一 (租户, action) 后端只允许一条, 用来禁掉重复授权 */
const grantedActionsForNewTenant = computed<Set<string>>(() => {
  const set = new Set<string>();
  for (const eg of allGrants.value) {
    if (eg.tenant.tenantId === newTid.value) set.add(eg.grant.action);
  }
  return set;
});

const selectedTemplateAlreadyGranted = computed(
  () => !!selectedTemplateForGrant.value
    && grantedActionsForNewTenant.value.has(selectedTemplateForGrant.value.action),
);

const grantFormValid = computed(
  () => !!newTid.value && !!newTemplateId.value && !selectedTemplateAlreadyGranted.value,
);

/** 切换租户时清掉已选模板, 避免把"对 A 合法、对 B 已授权"的模板带过去 */
watch(newTid, () => { newTemplateId.value = ''; });

function submitGrant(): void {
  if (!grantFormValid.value || !selectedTemplateForGrant.value) return;
  grantMutation.mutate({
    tid: newTid.value,
    action: selectedTemplateForGrant.value.action,
    templateId: selectedTemplateForGrant.value.templateId,
    dsOverride: newDsOverride.value.trim() || undefined,
    customSql: isNewTenantPremium.value && newCustomSql.value.trim() ? newCustomSql.value : undefined,
  });
}

function submitGrantAllDefaults(): void {
  if (!newTid.value) return;
  grantAllMutation.mutate(newTid.value);
}

/* ─────────────── helpers ─────────────── */

function jumpToTenant(tid: string): void {
  window.location.hash = `#/tenants?tid=${encodeURIComponent(tid)}`;
}
</script>

<template>
  <main class="ac">
    <header class="ac__head">
      <div>
        <h1 class="ac__title">{{ t('action-configs.title') }}</h1>
        <span class="ac__sub mono">{{ t('action-configs.subtitle') }}</span>
      </div>
      <div class="ac__toolbar">
        <div class="ac__viewtoggle mono">
          <button :class="{ 'is-active': groupMode === 'action' }" @click="groupMode = 'action'">
            {{ t('action-configs.viewByAction') }}
          </button>
          <button :class="{ 'is-active': groupMode === 'tenant' }" @click="groupMode = 'tenant'">
            {{ t('action-configs.viewByTenant') }}
          </button>
        </div>
        <input
          v-model="search"
          type="search"
          class="ac__input mono"
          :placeholder="t('action-configs.search')"
        />
        <select v-model="filterDialect" class="ac__filter mono">
          <option value="">{{ t('action-configs.filterDialect') }}</option>
          <option value="POSTGRES">PG</option>
          <option value="MYSQL">MYSQL</option>
          <option value="ORACLE">ORACLE</option>
          <option value="SQLSERVER">MSSQL</option>
          <option value="API">API</option>
        </select>
        <button class="btn-line btn-line--ok" @click="openDrawer">{{ t('action-configs.addNew') }}</button>
      </div>
    </header>

    <div v-if="grantsLoading" class="ac__state mono">{{ t('action-configs.loading') }}</div>
    <EcEmpty v-else-if="!grouped.length" size="lg" :text="t('action-configs.empty')">
      <template #action>
        <button class="btn-line btn-line--ok" @click="openDrawer">{{ t('action-configs.addNew') }}</button>
      </template>
    </EcEmpty>

    <div v-else class="ac__groups">
      <section
        v-for="g in grouped"
        :key="g.key"
        class="ac-group"
      >
        <header class="ac-group__head">
          <template v-if="groupMode === 'action'">
            <span class="ac-group__tid mono">{{ g.action }}</span>
            <span class="ac-group__dialects">
              <EcDialectPill v-for="d in g.dialects" :key="d" :dialect="d" />
            </span>
            <span class="ac-group__count mono">{{ g.rows.length }} {{ t('action-configs.groupGrantCount') }}</span>
          </template>
          <template v-else-if="g.tenant">
            <span class="ac-group__tid mono">{{ g.tenant.tenantId }}</span>
            <span class="ac-group__tname">{{ g.tenant.tenantName }}</span>
            <EcPill v-if="g.tenant.tier === 'PREMIUM'" kind="tier-premium">PREMIUM</EcPill>
            <EcPill v-else kind="tier-std">STD</EcPill>
            <EcStatusDot :kind="g.tenant.enabled ? 'up' : 'down'" size="sm" />
            <span class="ac-group__count mono">{{ g.rows.length }} {{ t('action-configs.groupActionCount') }}</span>
          </template>
        </header>

        <table class="ac-table mono">
          <colgroup v-if="groupMode === 'action'">
            <col class="col-tid" /><col class="col-name" /><col class="col-tier" />
            <col class="col-tag" /><col class="col-state" /><col class="col-actions" />
          </colgroup>
          <colgroup v-else>
            <col class="col-action" /><col class="col-dialect" />
            <col class="col-tag" /><col class="col-state" /><col class="col-actions" />
          </colgroup>
          <thead>
            <tr v-if="groupMode === 'action'">
              <th>{{ t('action-configs.groupTenant') }} ID</th>
              <th>{{ t('action-configs.groupTenant') }}</th>
              <th>{{ t('action-configs.rowTier') }}</th>
              <th>&nbsp;</th><th>&nbsp;</th><th>&nbsp;</th>
            </tr>
            <tr v-else>
              <th>{{ t('action-configs.rowAction') }}</th>
              <th>{{ t('action-configs.rowDialect') }}</th>
              <th>&nbsp;</th><th>&nbsp;</th><th>&nbsp;</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="eg in g.rows"
              :key="groupMode === 'action' ? eg.tenant.tenantId : eg.grant.action"
              :class="{ 'is-disabled': !eg.grant.enabled }"
            >
              <!-- 主体列: action 视角=租户; 商户视角=action/方言 -->
              <template v-if="groupMode === 'action'">
                <td class="cell-tid">{{ eg.tenant.tenantId }}</td>
                <td class="cell-name">{{ eg.tenant.tenantName }}</td>
                <td>
                  <EcPill v-if="eg.tenant.tier === 'PREMIUM'" kind="tier-premium">PREMIUM</EcPill>
                  <EcPill v-else kind="tier-std">STD</EcPill>
                </td>
              </template>
              <template v-else>
                <td class="cell-action">{{ eg.grant.action }}</td>
                <td><EcDialectPill v-if="eg.template" :dialect="eg.template.accessType" /></td>
              </template>

              <td class="cell-tag">
                <EcPill v-if="eg.grant.customSql" kind="custom">{{ t('action-configs.rowCustomSql') }}</EcPill>
                <span v-if="eg.grant.datasourceNameOverride" class="cell-ds-override mono">
                  {{ t('action-configs.rowDsOverride') }}: {{ eg.grant.datasourceNameOverride }}
                </span>
              </td>
              <td>
                <EcStatusDot :kind="eg.grant.enabled ? 'up' : 'down'" size="sm" />
                <span v-if="!eg.grant.enabled" class="cell-state-tag mono">{{ t('action-configs.rowDisabled') }}</span>
              </td>
              <td class="cell-actions">
                <button class="btn-line" @click="jumpToTenant(eg.tenant.tenantId)">
                  {{ t('action-configs.rowJumpEdit') }}
                </button>
                <!-- 禁用/撤销只在 action 视角(跨租户治理); 商户视角是总览, 编辑去 /tenants -->
                <template v-if="groupMode === 'action'">
                  <button
                    class="btn-line"
                    @click="toggleEnabledMutation.mutate({ tid: eg.tenant.tenantId, action: eg.grant.action, enabled: !eg.grant.enabled })"
                  >
                    {{ eg.grant.enabled ? t('action-configs.rowDisable') : t('action-configs.rowEnable') }}
                  </button>
                  <button
                    class="btn-line btn-line--danger"
                    @click="revokeMutation.mutate({ tid: eg.tenant.tenantId, action: eg.grant.action })"
                  >
                    {{ t('action-configs.rowRevoke') }}
                  </button>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>

    <!-- ========== 新增授权抽屉 ========== -->
    <Teleport to="body">
      <div v-if="drawerOpen" class="drawer-overlay" @click="closeDrawer" />
      <aside v-if="drawerOpen" class="drawer" role="dialog" aria-modal="true">
        <header class="drawer__head">
          <h2 class="drawer__title">{{ t('action-configs.drawerTitle') }}</h2>
          <button class="drawer__close" aria-label="close" @click="closeDrawer">✕</button>
        </header>

        <div class="drawer__body">
          <div class="form-row">
            <label class="form-label mono">{{ t('action-configs.drawerSelectTenant') }}</label>
            <select v-model="newTid" class="form-input mono">
              <option v-for="tn in tenants" :key="tn.tenantId" :value="tn.tenantId">
                {{ tn.tenantId }} · {{ tn.tenantName }} · {{ tn.tier }}
              </option>
            </select>
          </div>

          <div class="form-row">
            <label class="form-label mono">{{ t('action-configs.drawerSelectTemplate') }}</label>
            <select v-model.number="newTemplateId" class="form-input mono">
              <option value="">—</option>
              <option
                v-for="tpl in templates"
                :key="tpl.templateId"
                :value="tpl.templateId"
                :disabled="grantedActionsForNewTenant.has(tpl.action)"
              >
                #{{ tpl.templateId }} · {{ tpl.action }} · {{ tpl.accessType }} · {{ tpl.name }}{{ grantedActionsForNewTenant.has(tpl.action) ? ' · ' + t('action-configs.drawerAlreadyGranted') : '' }}
              </option>
            </select>
            <div class="form-hint mono">{{ t('action-configs.drawerDupHint') }}</div>
          </div>

          <div class="form-row">
            <label class="form-label mono">{{ t('action-configs.drawerDsOverride') }}</label>
            <input v-model="newDsOverride" class="form-input mono" placeholder="(blank = default)" />
          </div>

          <div class="form-row">
            <label class="form-label mono">{{ t('action-configs.drawerCustomSql') }}</label>
            <textarea
              v-model="newCustomSql"
              class="form-input form-input--textarea mono"
              rows="6"
              :disabled="!isNewTenantPremium"
            ></textarea>
            <div class="form-hint mono">{{ t('action-configs.drawerCustomSqlHint') }}</div>
            <div v-if="!isNewTenantPremium && selectedTenantForGrant" class="form-hint form-hint--warn mono">
              ⚠ {{ t('action-configs.drawerNotPremiumWarn') }}
            </div>
          </div>
        </div>

        <footer class="drawer__foot">
          <button class="btn-line" @click="closeDrawer">{{ t('action-configs.drawerCancel') }}</button>
          <button
            class="btn-line"
            :disabled="!newTid || grantAllMutation.isPending.value"
            @click="submitGrantAllDefaults"
          >
            {{ t('action-configs.drawerGrantAllDefaults') }}
          </button>
          <button
            class="btn-line btn-line--ok"
            :disabled="!grantFormValid || grantMutation.isPending.value"
            @click="submitGrant"
          >
            {{ grantMutation.isPending.value ? t('action-configs.drawerSubmitting') : t('action-configs.drawerSubmit') }}
          </button>
        </footer>
      </aside>
    </Teleport>
  </main>
</template>

<style scoped>
.ac { padding: var(--s-5) var(--s-6); }

.ac__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--s-4);
  margin-bottom: var(--s-5);
  padding-bottom: var(--s-3);
  border-bottom: 1px solid var(--line-soft);
}
.ac__title {
  font-family: var(--font-display);
  font-size: var(--fs-h1);
  font-weight: 500;
  letter-spacing: -0.015em;
  margin: 0 0 var(--s-1);
}
.ac__sub {
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
  letter-spacing: 0.06em;
}
.ac__toolbar {
  display: flex;
  gap: var(--s-3);
  align-items: center;
}
.ac__viewtoggle {
  display: inline-flex;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  overflow: hidden;
}
.ac__viewtoggle button {
  background: transparent;
  border: 0;
  color: var(--fg-muted);
  font-family: var(--font-mono);
  font-size: var(--fs-xsmall);
  letter-spacing: 0.06em;
  padding: 6px 12px;
  cursor: pointer;
  transition: background-color 120ms, color 120ms;
}
.ac__viewtoggle button.is-active {
  background: var(--accent);
  color: var(--bg-base);
}
.ac__viewtoggle button:not(.is-active):hover { color: var(--fg-secondary); }
.ac__input,
.ac__filter {
  background: var(--bg-elev-1);
  border: 1px solid var(--line-strong);
  color: var(--fg-primary);
  font-size: var(--fs-small);
  padding: 6px 10px;
  border-radius: var(--r-sm);
  outline: none;
}
.ac__input { min-width: 260px; }
.ac__input:focus,
.ac__filter:focus { border-color: var(--accent); }

.ac__state {
  padding: var(--s-6);
  color: var(--fg-muted);
  text-align: center;
}

/* ─── groups ─── */
.ac__groups {
  display: flex;
  flex-direction: column;
  gap: var(--s-4);
}
.ac-group {
  background: var(--bg-elev-1);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  overflow: hidden;
}
.ac-group__head {
  display: flex;
  align-items: center;
  gap: var(--s-3);
  padding: var(--s-3) var(--s-4);
  border-bottom: 1px solid var(--line-soft);
}
.ac-group__tid {
  color: var(--fg-primary);
  font-size: var(--fs-base);
  font-weight: 500;
  letter-spacing: 0.04em;
}
.ac-group__tname {
  color: var(--fg-secondary);
  font-size: var(--fs-small);
  flex: 1;
  font-family: var(--font-body, inherit);
}
.ac-group__dialects {
  display: flex;
  gap: 4px;
  flex: 1;
}
.ac-group__count {
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
}

/* ─── 表格 ─── */
.ac-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fs-small);
}
.ac-table thead th {
  text-align: left;
  padding: 6px var(--s-4);
  color: var(--fg-muted);
  font-weight: 400;
  font-size: var(--fs-xsmall);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  border-bottom: 1px solid var(--line-soft);
  background: var(--bg-base);
}
.ac-table tbody td {
  padding: 8px var(--s-4);
  border-bottom: 1px solid var(--line-soft);
  vertical-align: middle;
  color: var(--fg-primary);
}
.ac-table tbody tr:last-child td { border-bottom: 0; }
.ac-table tbody tr.is-disabled { opacity: 0.55; }

.col-action  { width: 28%; }
.col-dialect { width: 90px; }
.col-tid     { width: 16%; }
.col-name    { width: 22%; }
.col-tier    { width: 90px; }
.col-tag     { width: 26%; }
.col-state   { width: 110px; }
.col-actions { width: auto; }

.cell-action { color: var(--fg-primary); font-weight: 500; }
.cell-tid { color: var(--fg-primary); font-weight: 500; }
.cell-name { color: var(--fg-secondary); font-family: var(--font-body, inherit); }
.cell-tag {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.cell-ds-override {
  color: var(--fg-muted);
  font-size: var(--fs-tiny);
}
.cell-state-tag {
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
.btn-line--danger {
  border-color: var(--status-down);
  color: var(--status-down);
}
.btn-line--danger:hover { background: var(--status-down); color: var(--bg-base); }

/* ─── 抽屉 ─── */
.drawer-overlay {
  position: fixed; inset: 0;
  background: rgba(0,0,0,0.5);
  z-index: 850;
}
.drawer {
  position: fixed;
  top: 0; right: 0; bottom: 0;
  width: 560px;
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
.form-input:disabled { opacity: 0.5; cursor: not-allowed; }
.form-input--textarea {
  resize: vertical;
  font-family: var(--font-mono);
  min-height: 80px;
}
.form-hint {
  color: var(--fg-muted);
  font-size: var(--fs-tiny);
  margin-top: 4px;
}
.form-hint--warn { color: var(--status-degraded); }
</style>
