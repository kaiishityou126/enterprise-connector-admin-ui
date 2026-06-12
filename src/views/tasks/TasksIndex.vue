<script setup lang="ts">
/**
 * Tasks · 异步任务列表 (只读)
 *
 * 端点覆盖 (本 view, 2/2 完整):
 *   15. GET /admin/tasks            分页列表 (filter: tenantId/status/action)
 *   16. GET /admin/tasks/{taskId}   详情 (本 view 用列表行已足够, 详情抽屉直接复用列表数据)
 *
 * 设计:
 *  - 顶部 filter: status / tenantId / action
 *  - 按 createdAt desc 排序 (后端默认)
 *  - 状态用 EcPill 着色
 *  - 详情抽屉显示 params / result / errorMessage / 时间线
 *  - 无写操作 (TTL 30d 由 AsyncTaskCleanupJob 清理)
 */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuery } from '@tanstack/vue-query';
import {
  tasksApi,
  type AsyncTask,
  type TaskStatus,
} from '@shared/api';
import { EcEmpty, EcPill } from '@shared/components';
import { formatDatetime, formatDuration } from '@shared/utils/format';
import { registerTasksLocale } from './locales';

registerTasksLocale();
const { t } = useI18n();

/* ─────────────── 状态 ─────────────── */

const filterStatus = ref<TaskStatus | ''>('');
const filterTenant = ref('');
const filterAction = ref('');
const page = ref(1);
const pageSize = ref(20);

const drawerTask = ref<AsyncTask | null>(null);

/* ─────────────── 查询 ─────────────── */

const tasksQuery = useQuery({
  queryKey: computed(() => [
    'tasks', 'list',
    page.value, pageSize.value,
    filterStatus.value, filterTenant.value, filterAction.value,
  ] as const),
  queryFn: () => tasksApi.list({
    page: page.value,
    size: pageSize.value,
    status: filterStatus.value || undefined,
    tenantId: filterTenant.value.trim() || undefined,
    action: filterAction.value.trim() || undefined,
  }),
  staleTime: 10_000,
});

const rows = computed<AsyncTask[]>(() => tasksQuery.data.value?.records ?? []);
const totalRow = computed(() => tasksQuery.data.value?.totalRow ?? 0);
const totalPage = computed(() => tasksQuery.data.value?.totalPage ?? 0);

/* ─────────────── helpers ─────────────── */

/** 状态 → pill kind. 复用 EcPill 已有的 ok/fail/disabled/neutral */
function statusPillKind(s: TaskStatus): 'ok' | 'fail' | 'disabled' | 'neutral' {
  if (s === 'SUCCESS') return 'ok';
  if (s === 'FAILED' || s === 'TIMEOUT') return 'fail';
  if (s === 'CANCELLED') return 'disabled';
  return 'neutral'; // PENDING / RUNNING
}

function duration(task: AsyncTask): string {
  if (!task.startedAt) return '—';
  const start = Date.parse(task.startedAt);
  const end = task.finishedAt ? Date.parse(task.finishedAt) : Date.now();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return '—';
  return formatDuration(end - start);
}

function shortId(s: string | undefined): string {
  if (!s) return '—';
  return s.length > 12 ? s.slice(0, 8) + '…' : s;
}

function prettyJson(v: unknown): string {
  if (v == null) return '';
  try { return JSON.stringify(v, null, 2); } catch { return String(v); }
}

function openDetail(task: AsyncTask): void {
  drawerTask.value = task;
}
function closeDetail(): void {
  drawerTask.value = null;
}

function applyFilters(): void {
  page.value = 1;
  tasksQuery.refetch();
}

function goPage(delta: number): void {
  const next = page.value + delta;
  if (next < 1 || next > totalPage.value) return;
  page.value = next;
}
</script>

<template>
  <main class="tk">
    <header class="tk__head">
      <div>
        <h1 class="tk__title">{{ t('tasks.title') }}</h1>
        <span class="tk__sub mono">{{ t('tasks.subtitle') }}</span>
      </div>
      <div class="tk__toolbar">
        <select v-model="filterStatus" class="tk__input mono" @change="applyFilters">
          <option value="">{{ t('tasks.filterStatus') }}</option>
          <option value="PENDING">PENDING</option>
          <option value="RUNNING">RUNNING</option>
          <option value="SUCCESS">SUCCESS</option>
          <option value="FAILED">FAILED</option>
          <option value="TIMEOUT">TIMEOUT</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
        <input
          v-model="filterTenant"
          class="tk__input mono"
          :placeholder="t('tasks.filterTenant')"
          @keydown.enter="applyFilters"
          @blur="applyFilters"
        />
        <input
          v-model="filterAction"
          class="tk__input mono"
          :placeholder="t('tasks.filterAction')"
          @keydown.enter="applyFilters"
          @blur="applyFilters"
        />
        <button class="btn-line" @click="tasksQuery.refetch()">{{ t('tasks.reload') }}</button>
      </div>
    </header>

    <div v-if="tasksQuery.isLoading.value" class="tk__state mono">{{ t('tasks.loading') }}</div>
    <div v-else-if="tasksQuery.isError.value" class="tk__state tk__state--err">
      <p class="mono">{{ t('tasks.loadFailed') }}</p>
      <button class="btn-line" @click="tasksQuery.refetch()">{{ t('tasks.retry') }}</button>
    </div>
    <EcEmpty v-else-if="!rows.length" size="lg" :text="t('tasks.empty')">
      <template #action>
        <p class="tk__empty-hint mono">{{ t('tasks.emptyHint') }}</p>
      </template>
    </EcEmpty>

    <template v-else>
      <table class="tk-table mono">
        <colgroup>
          <col class="col-id" />
          <col class="col-tenant" />
          <col class="col-action" />
          <col class="col-status" />
          <col class="col-duration" />
          <col class="col-created" />
          <col class="col-finished" />
          <col class="col-trace" />
          <col class="col-actions" />
        </colgroup>
        <thead>
          <tr>
            <th>{{ t('tasks.colTaskId') }}</th>
            <th>{{ t('tasks.colTenant') }}</th>
            <th>{{ t('tasks.colAction') }}</th>
            <th>{{ t('tasks.colStatus') }}</th>
            <th>{{ t('tasks.colDuration') }}</th>
            <th>{{ t('tasks.colCreated') }}</th>
            <th>{{ t('tasks.colFinished') }}</th>
            <th>{{ t('tasks.colTraceId') }}</th>
            <th>{{ t('tasks.colActions') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="task in rows" :key="task.taskId">
            <td class="cell-id" :title="task.taskId">{{ shortId(task.taskId) }}</td>
            <td>{{ task.tenantId }}</td>
            <td>{{ task.action }}</td>
            <td>
              <EcPill :kind="statusPillKind(task.status)">{{ task.status }}</EcPill>
            </td>
            <td class="cell-dim">{{ duration(task) }}</td>
            <td class="cell-dim">{{ formatDatetime(task.createdAt) }}</td>
            <td class="cell-dim">{{ task.finishedAt ? formatDatetime(task.finishedAt) : '—' }}</td>
            <td class="cell-dim" :title="task.traceId ?? ''">{{ shortId(task.traceId) }}</td>
            <td>
              <button class="btn-line" @click="openDetail(task)">{{ t('tasks.btnDetail') }}</button>
            </td>
          </tr>
        </tbody>
      </table>

      <footer class="tk-pager mono">
        <span>{{ rows.length }} / {{ totalRow }}</span>
        <span>· {{ t('tasks.pageSize') }}</span>
        <select v-model.number="pageSize" class="tk__input--sm mono" @change="applyFilters">
          <option :value="10">10</option>
          <option :value="20">20</option>
          <option :value="50">50</option>
          <option :value="100">100</option>
        </select>
        <span class="tk-pager__spacer" />
        <button class="btn-line" :disabled="page <= 1" @click="goPage(-1)">‹ prev</button>
        <span>page {{ page }} / {{ totalPage || 1 }}</span>
        <button class="btn-line" :disabled="page >= totalPage" @click="goPage(1)">next ›</button>
      </footer>
    </template>

    <!-- ========== 详情抽屉 ========== -->
    <Teleport to="body">
      <div v-if="drawerTask" class="drawer-overlay" @click="closeDetail" />
      <aside v-if="drawerTask" class="drawer" role="dialog" aria-modal="true">
        <header class="drawer__head">
          <h2 class="drawer__title">{{ t('tasks.drawerTitle') }}</h2>
          <button class="drawer__close" aria-label="close" @click="closeDetail">✕</button>
        </header>
        <div class="drawer__sub mono">
          {{ t('tasks.drawerSubject') }}: {{ drawerTask.taskId }}
        </div>

        <div class="drawer__body">
          <div class="dwr-sec">
            <div class="dwr-label mono">{{ t('tasks.sectionMeta') }}</div>
            <dl class="kv">
              <dt>{{ t('tasks.metaTenant') }}</dt>
              <dd class="mono">{{ drawerTask.tenantId }}</dd>
              <dt>{{ t('tasks.metaAction') }}</dt>
              <dd class="mono">{{ drawerTask.action }}</dd>
              <dt>{{ t('tasks.metaStatus') }}</dt>
              <dd>
                <EcPill :kind="statusPillKind(drawerTask.status)">{{ drawerTask.status }}</EcPill>
              </dd>
              <dt v-if="drawerTask.callbackUrl">{{ t('tasks.metaCallback') }}</dt>
              <dd v-if="drawerTask.callbackUrl" class="mono cell-id">{{ drawerTask.callbackUrl }}</dd>
              <dt v-if="drawerTask.traceId">{{ t('tasks.metaTrace') }}</dt>
              <dd v-if="drawerTask.traceId" class="mono">{{ drawerTask.traceId }}</dd>
            </dl>
          </div>

          <div class="dwr-sec">
            <div class="dwr-label mono">{{ t('tasks.sectionTiming') }}</div>
            <dl class="kv">
              <dt>{{ t('tasks.tCreated') }}</dt>
              <dd class="mono">{{ formatDatetime(drawerTask.createdAt) }}</dd>
              <dt>{{ t('tasks.tStarted') }}</dt>
              <dd class="mono">{{ drawerTask.startedAt ? formatDatetime(drawerTask.startedAt) : t('tasks.notStarted') }}</dd>
              <dt>{{ t('tasks.tFinished') }}</dt>
              <dd class="mono">{{ drawerTask.finishedAt ? formatDatetime(drawerTask.finishedAt) : t('tasks.notFinished') }}</dd>
              <dt>{{ t('tasks.tDuration') }}</dt>
              <dd class="mono">{{ duration(drawerTask) }}</dd>
            </dl>
          </div>

          <div class="dwr-sec">
            <div class="dwr-label mono">{{ t('tasks.sectionParams') }}</div>
            <pre class="dwr-json mono">{{ drawerTask.params ? prettyJson(drawerTask.params) : t('tasks.noParams') }}</pre>
          </div>

          <div class="dwr-sec">
            <div class="dwr-label mono">{{ t('tasks.sectionResult') }}</div>
            <pre class="dwr-json mono">{{ drawerTask.result != null ? prettyJson(drawerTask.result) : t('tasks.noResult') }}</pre>
          </div>

          <div v-if="drawerTask.errorCode || drawerTask.errorMessage" class="dwr-sec">
            <div class="dwr-label dwr-label--err mono">{{ t('tasks.sectionError') }}</div>
            <dl class="kv">
              <dt>{{ t('tasks.metaErrorCode') }}</dt>
              <dd class="mono">{{ drawerTask.errorCode ?? '—' }}</dd>
              <dt>{{ t('tasks.metaErrorMsg') }}</dt>
              <dd class="mono dwr-err-msg">{{ drawerTask.errorMessage ?? '—' }}</dd>
            </dl>
          </div>
        </div>

        <footer class="drawer__foot">
          <button class="btn-line" @click="closeDetail">{{ t('tasks.drawerClose') }}</button>
        </footer>
      </aside>
    </Teleport>
  </main>
</template>

<style scoped>
.tk { padding: var(--s-5) var(--s-6); }

.tk__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--s-4);
  margin-bottom: var(--s-5);
  padding-bottom: var(--s-3);
  border-bottom: 1px solid var(--line-soft);
}
.tk__title {
  font-family: var(--font-display);
  font-size: var(--fs-h1);
  font-weight: 500;
  letter-spacing: -0.015em;
  margin: 0 0 var(--s-1);
}
.tk__sub {
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
  letter-spacing: 0.06em;
}
.tk__toolbar {
  display: flex;
  gap: var(--s-2);
  align-items: center;
  flex-wrap: wrap;
}
.tk__input,
.tk__input--sm {
  background: var(--bg-elev-1);
  border: 1px solid var(--line-strong);
  color: var(--fg-primary);
  font-size: var(--fs-small);
  padding: 6px 10px;
  border-radius: var(--r-sm);
  outline: none;
}
.tk__input--sm { padding: 2px 6px; font-size: var(--fs-xsmall); }
.tk__input { min-width: 150px; }
.tk__input:focus,
.tk__input--sm:focus { border-color: var(--accent); }

.tk__state {
  padding: var(--s-6);
  color: var(--fg-muted);
  text-align: center;
}
.tk__state--err { color: var(--status-down); }
.tk__empty-hint {
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
  max-width: 480px;
  margin: var(--s-3) auto 0;
  line-height: 1.6;
}

/* ─── 表格 ─── */
.tk-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fs-small);
  background: var(--bg-elev-1);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  overflow: hidden;
}
.tk-table thead th {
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
.tk-table tbody td {
  padding: 8px var(--s-4);
  border-bottom: 1px solid var(--line-soft);
  vertical-align: middle;
  color: var(--fg-primary);
}
.tk-table tbody tr:last-child td { border-bottom: 0; }
.tk-table tbody tr:hover { background: rgba(255,255,255,0.02); }

.col-id        { width: 110px; }
.col-tenant    { width: 13%; }
.col-action    { width: 18%; }
.col-status    { width: 110px; }
.col-duration  { width: 90px; }
.col-created   { width: 150px; }
.col-finished  { width: 150px; }
.col-trace     { width: 110px; }
.col-actions   { width: 90px; }

.cell-id { font-size: var(--fs-xsmall); color: var(--accent); }
.cell-dim { color: var(--fg-muted); }

/* ─── 分页 ─── */
.tk-pager {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  padding: var(--s-3) var(--s-4);
  margin-top: var(--s-3);
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
  border: 1px solid var(--line-soft);
  border-radius: var(--r-sm);
  background: var(--bg-elev-1);
}
.tk-pager__spacer { flex: 1; }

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
.drawer__sub {
  padding: var(--s-3) var(--s-5);
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
  letter-spacing: 0.06em;
  border-bottom: 1px solid var(--line-soft);
  word-break: break-all;
}
.drawer__body {
  flex: 1;
  overflow-y: auto;
  padding: var(--s-4) var(--s-5);
  display: flex;
  flex-direction: column;
  gap: var(--s-4);
}
.drawer__foot {
  display: flex;
  justify-content: flex-end;
  padding: var(--s-3) var(--s-5);
  border-top: 1px solid var(--line-soft);
}

.dwr-sec {
  padding-bottom: var(--s-3);
  border-bottom: 1px solid var(--line-soft);
}
.dwr-sec:last-child { border-bottom: 0; }
.dwr-label {
  color: var(--fg-muted);
  font-size: var(--fs-tiny);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  margin-bottom: var(--s-2);
}
.dwr-label--err { color: var(--status-down); }
.dwr-json {
  background: var(--bg-base);
  border: 1px solid var(--line-soft);
  padding: var(--s-3);
  font-size: var(--fs-xsmall);
  color: var(--fg-primary);
  border-radius: var(--r-sm);
  margin: 0;
  max-height: 260px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-all;
}
.dwr-err-msg { color: var(--status-down); }

.kv {
  display: grid;
  grid-template-columns: 110px 1fr;
  row-gap: 4px;
  column-gap: var(--s-3);
  font-size: var(--fs-xsmall);
  margin: 0;
}
.kv dt { color: var(--fg-muted); margin: 0; }
.kv dd { color: var(--fg-primary); margin: 0; word-break: break-all; }
</style>
