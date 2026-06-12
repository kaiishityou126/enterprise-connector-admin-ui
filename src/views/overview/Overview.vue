<script setup lang="ts">
/**
 * Overview · 首页仪表盘 (全部真实数据, 零 mock)
 *
 * 数据来源:
 *   /health/readiness                         ─ SYSTEM: pg / redis / dict
 *   /actuator/metrics/process.uptime          ─ SYSTEM: uptime
 *   /actuator/metrics/connector.datasource.pool.size ─ POOLS: 活跃池数
 *   /actuator/metrics/connector.async.task.active     ─ POOLS: running / pending 任务
 *   /actuator/metrics/http.server.requests     ─ RATE / QPS: 请求累计 + 差分速率 + 错误率 + max
 *   /admin/tasks                               ─ EVENTS: 最近任务列表
 *
 * QPS 折线: actuator 只给累计 COUNT, 无历史序列。前端每 5s 轮询做差分
 *   (ΔCOUNT / Δt) 累积成本次会话的实时曲线, 最多保留 60 个点。
 *
 * 惰性指标 (connector.* / ratelimiter.*) 在首次业务请求前不存在, 读不到显示 '—'。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { healthApi, actuatorApi, statValue, tasksApi } from '@shared/api';
import type { AsyncTask, TaskStatus } from '@shared/api';
import { usePolling } from '@shared/composables/usePolling';
import {
  EcStatusDot,
  EcMonoNumber,
  EcPill,
} from '@shared/components';
import { registerOverviewLocale } from './locales';

registerOverviewLocale();
const { t } = useI18n();

/** 一次轮询拉齐所有指标, 单次 5s tick 内聚合 */
interface Snapshot {
  health: Awaited<ReturnType<typeof healthApi.readiness>> | null;
  uptimeSec: number | null;
  poolSize: number | null;
  taskRunning: number | null;
  taskPending: number | null;
  reqCount: number | null;
  reqErrCount: number | null;
  reqMaxSec: number | null;
  tasks: AsyncTask[];
}

async function fetchSnapshot(): Promise<Snapshot> {
  // 并发拉取; 各自容错 (actuatorApi.metric 内部已吞 404)
  const [
    health, uptime, pool, taskRun, taskPend, reqAll, tasksPage,
  ] = await Promise.all([
    healthApi.readiness().catch(() => null),
    actuatorApi.metric('process.uptime'),
    actuatorApi.metric('connector.datasource.pool.size'),
    actuatorApi.metric('connector.async.task.active', { status: 'RUNNING' }),
    actuatorApi.metric('connector.async.task.active', { status: 'PENDING' }),
    actuatorApi.metric('http.server.requests'),
    tasksApi.list({ page: 1, size: 8 }).catch(() => null),
  ]);

  // 错误数: 只在 SERVER_ERROR outcome 实际出现过时才二次按 tag 查,
  // 否则该 tag 值不存在, actuator 返回 404 (无意义 console 噪音)。
  let reqErrCount: number | null = 0;
  const outcomes = reqAll?.availableTags.find(x => x.tag === 'outcome')?.values ?? [];
  if (outcomes.includes('SERVER_ERROR')) {
    reqErrCount = statValue(await actuatorApi.metric('http.server.requests', { outcome: 'SERVER_ERROR' }), 'COUNT');
  } else if (reqAll == null) {
    reqErrCount = null;
  }

  return {
    health,
    uptimeSec:   statValue(uptime, 'VALUE'),
    poolSize:    statValue(pool, 'VALUE'),
    taskRunning: statValue(taskRun, 'VALUE'),
    taskPending: statValue(taskPend, 'VALUE'),
    reqCount:    statValue(reqAll, 'COUNT'),
    reqErrCount,
    reqMaxSec:   statValue(reqAll, 'MAX'),
    tasks:       tasksPage?.records ?? [],
  };
}

const { data: snap, start } = usePolling(fetchSnapshot, 5_000);
onMounted(start);

const backendOnline = computed(() => snap.value?.health != null);

/** ─── SYSTEM ─── */
const systemKind = computed<'up' | 'down' | 'degraded'>(() => {
  const h = snap.value?.health;
  if (!h) return 'down';
  return h.status === 'UP' ? 'up' : 'down';
});
const pgStatus    = computed(() => parseStatus(snap.value?.health?.details?.database));
const redisStatus = computed(() => parseStatus(snap.value?.health?.details?.redis));
const dictSize    = computed(() => snap.value?.health?.details?.sysDictSize ?? '—');
const uptimeText  = computed(() => formatUptime(snap.value?.uptimeSec ?? null));

function parseStatus(raw: string | undefined): { kind: 'up' | 'down' | 'disabled'; latency?: string } {
  if (!raw) return { kind: 'down' };
  if (raw === 'DISABLED') return { kind: 'disabled' };
  if (raw === 'UP') return { kind: 'up' };
  return { kind: 'down', latency: raw };
}

/** 秒 → "Xd HH:MM:SS"; null → '—' */
function formatUptime(sec: number | null): string {
  if (sec == null) return '—';
  const s = Math.floor(sec);
  const d = Math.floor(s / 86400);
  const h = String(Math.floor((s % 86400) / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${d}d ${h}:${m}:${ss}`;
}

const dash = (v: number | null): string => (v == null ? '—' : String(Math.round(v)));

/** ─── POOLS ─── */
const poolSize    = computed(() => dash(snap.value?.poolSize ?? null));
const taskRunning = computed(() => dash(snap.value?.taskRunning ?? null));
const taskPending = computed(() => dash(snap.value?.taskPending ?? null));

/** ─── RATE (累计请求 + 差分 QPS + 错误率 + max 延迟) ─── */
const reqTotal = computed(() => dash(snap.value?.reqCount ?? null));
const errRate = computed(() => {
  const c = snap.value?.reqCount, e = snap.value?.reqErrCount;
  if (c == null || !c) return '—';
  return `${(((e ?? 0) / c) * 100).toFixed(1)}%`;
});
const maxLatency = computed(() => {
  const ms = snap.value?.reqMaxSec;
  return ms == null ? '—' : `${Math.round(ms * 1000)}ms`;
});

/** ─── QPS 实时差分 ─── */
const MAX_POINTS = 60;
const qpsSeries = ref<number[]>([]);
let lastCount: number | null = null;
let lastAt: number | null = null;

/** 每次拿到新快照, 用 ΔCOUNT/Δt 算瞬时 QPS, 推入序列 */
function pushQps(count: number | null, nowMs: number): void {
  if (count == null) return;
  if (lastCount != null && lastAt != null && nowMs > lastAt) {
    const qps = ((count - lastCount) * 1000) / (nowMs - lastAt);
    qpsSeries.value.push(Math.max(0, qps));
    if (qpsSeries.value.length > MAX_POINTS) qpsSeries.value.shift();
  }
  lastCount = count;
  lastAt = nowMs;
}

const qpsNow = computed(() => {
  const s = qpsSeries.value;
  return s.length ? s[s.length - 1]! : null;
});

/** SVG viewBox 600×120, 把序列映射成折线 (y 翻转: 高值在上) */
const VB_W = 600, VB_H = 120;
const qpsPolyline = computed(() => {
  const s = qpsSeries.value;
  if (s.length < 2) return '';
  const max = Math.max(...s, 1);
  const stepX = VB_W / (MAX_POINTS - 1);
  return s
    .map((v, i) => `${(i * stepX).toFixed(1)},${(VB_H - (v / max) * VB_H).toFixed(1)}`)
    .join(' ');
});
const qpsNowX = computed(() => {
  const n = qpsSeries.value.length;
  return n ? ((n - 1) * (VB_W / (MAX_POINTS - 1))).toFixed(1) : '0';
});
const qpsNowY = computed(() => {
  const s = qpsSeries.value;
  if (!s.length) return String(VB_H);
  const max = Math.max(...s, 1);
  return (VB_H - (s[s.length - 1]! / max) * VB_H).toFixed(1);
});

// 监听快照变化驱动 QPS 打点 (用 watch 避免在 computed 里产生副作用)
watch(snap, s => {
  if (s) pushQps(s.reqCount, performance.now());
});

/** ─── EVENTS: 最近任务 ─── */
const taskPill: Record<TaskStatus, 'ok' | 'fail' | undefined> = {
  SUCCESS: 'ok',
  FAILED: 'fail',
  TIMEOUT: 'fail',
  CANCELLED: 'fail',
  PENDING: undefined,
  RUNNING: undefined,
};
const recentTasks = computed(() => snap.value?.tasks ?? []);
function taskTime(iso: string | undefined): string {
  if (!iso) return '—';
  // 取 HH:MM:SS 片段, 不做时区转换 (后端已是本地时间字符串)
  const m = iso.match(/\d{2}:\d{2}:\d{2}/);
  return m ? m[0] : iso.slice(0, 19);
}
function shortId(id: string): string {
  return id.length > 8 ? id.slice(0, 8) : id;
}
</script>

<template>
  <main class="ov">
    <header class="ov__head">
      <h1 class="ov__title">{{ t('overview.title') }}</h1>
      <span class="ov__sub mono">
        {{ t('overview.subtitle') }}
        <span v-if="!backendOnline" class="ov__sub--warn"> · {{ t('overview.backendDown') }}</span>
      </span>
    </header>

    <div class="ov__grid">

      <!-- SYSTEM -->
      <article class="ov-card" :data-kind="systemKind">
        <header class="ov-card__head">
          <span class="ov-card__title mono">{{ t('overview.system') }}</span>
          <EcStatusDot :kind="systemKind" />
        </header>
        <div class="ov-card__body">
          <dl class="kv">
            <dt>{{ t('overview.uptime') }}</dt>
            <dd class="mono">{{ uptimeText }}</dd>

            <dt class="mono">pg</dt>
            <dd>
              <EcStatusDot :kind="pgStatus.kind" size="sm" />
              <span class="mono">{{ pgStatus.latency ?? 'UP' }}</span>
            </dd>

            <dt class="mono">redis</dt>
            <dd>
              <EcStatusDot :kind="redisStatus.kind" size="sm" />
              <span class="mono">{{ redisStatus.kind === 'disabled' ? 'DISABLED' : (redisStatus.latency ?? 'UP') }}</span>
            </dd>

            <dt class="mono">dict</dt>
            <dd>
              <span class="mono">{{ dictSize }}</span> <span>{{ t('overview.dictEntries') }}</span>
            </dd>
          </dl>
        </div>
      </article>

      <!-- POOLS · LRU -->
      <article class="ov-card" data-kind="up">
        <header class="ov-card__head">
          <span class="ov-card__title mono">{{ t('overview.pools') }}</span>
          <EcStatusDot kind="up" />
        </header>
        <div class="ov-card__body">
          <EcMonoNumber :value="poolSize" :suffix="t('overview.active')" />
          <dl class="kv kv--tight">
            <dt class="mono">{{ t('overview.taskRunning') }}</dt> <dd class="mono">{{ taskRunning }}</dd>
            <dt class="mono">{{ t('overview.taskPending') }}</dt> <dd class="mono">{{ taskPending }}</dd>
            <dt>&nbsp;</dt> <dd class="ov-hint mono">{{ t('overview.poolsHint') }}</dd>
          </dl>
        </div>
      </article>

      <!-- RATE -->
      <article class="ov-card" data-kind="up">
        <header class="ov-card__head">
          <span class="ov-card__title mono">{{ t('overview.rate') }}</span>
          <EcStatusDot kind="up" />
        </header>
        <div class="ov-card__body">
          <EcMonoNumber :value="reqTotal" :suffix="t('overview.reqTotal')" />
          <dl class="kv kv--tight">
            <dt>{{ t('overview.errRate') }}</dt>    <dd class="mono">{{ errRate }}</dd>
            <dt>{{ t('overview.maxLatency') }}</dt> <dd class="mono">{{ maxLatency }}</dd>
          </dl>
        </div>
      </article>

      <!-- RECENT TASKS -->
      <article class="ov-card ov-card--span-2" data-kind="up">
        <header class="ov-card__head">
          <span class="ov-card__title mono">{{ t('overview.events') }}</span>
          <span class="ov-card__hint mono">{{ recentTasks.length }} · {{ t('overview.recentTasks') }}</span>
        </header>
        <div class="ov-card__body ov-card__body--flush">
          <table v-if="recentTasks.length" class="evt mono">
            <tbody>
              <tr v-for="task in recentTasks" :key="task.taskId">
                <td class="evt__t">{{ taskTime(task.createdAt) }}</td>
                <td class="evt__k">{{ shortId(task.taskId) }}</td>
                <td class="evt__v">
                  <EcPill v-if="taskPill[task.status]" :kind="taskPill[task.status]">{{ task.status }}</EcPill>
                  <span v-else class="mono evt__status">{{ task.status }}</span>
                  <span>{{ ' ' }}{{ task.tenantId }} · {{ task.action }}</span>
                </td>
              </tr>
            </tbody>
          </table>
          <div v-else class="ov-empty mono">{{ t('overview.noData') }}</div>
        </div>
      </article>

      <!-- QPS chart -->
      <article class="ov-card ov-card--span-2" data-kind="up">
        <header class="ov-card__head">
          <span class="ov-card__title mono">{{ t('overview.qps') }}</span>
          <span class="ov-card__hint mono">{{ qpsNow == null ? '—' : qpsNow.toFixed(1) }} {{ t('overview.reqUnit') }}</span>
        </header>
        <div class="ov-card__body">
          <svg class="spark" viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true">
            <line x1="0" y1="30" x2="600" y2="30" class="grid-line" />
            <line x1="0" y1="60" x2="600" y2="60" class="grid-line" />
            <line x1="0" y1="90" x2="600" y2="90" class="grid-line" />
            <polyline v-if="qpsPolyline" class="spark__line" :points="qpsPolyline" />
            <circle v-if="qpsPolyline" :cx="qpsNowX" :cy="qpsNowY" r="3" class="spark__now" />
          </svg>
          <div class="spark__axis mono">
            <span>{{ t('overview.axisStart') }}</span>
            <span>{{ t('overview.axisNow') }}</span>
          </div>
        </div>
      </article>

    </div>
  </main>
</template>

<style scoped>
.ov { padding: var(--s-5) var(--s-6); }
.ov__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: var(--s-5);
  padding-bottom: var(--s-3);
  border-bottom: 1px solid var(--line-soft);
}
.ov__title {
  font-family: var(--font-display);
  font-size: var(--fs-h1);
  font-weight: 500;
  letter-spacing: -0.015em;
}
.ov__sub {
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
  letter-spacing: 0.06em;
}
.ov__sub--warn { color: var(--status-degraded); }

/* ─── 网格 ─── */
.ov__grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--s-4);
  grid-auto-rows: min-content;
}

/* ─── 卡片 ─── */
.ov-card {
  position: relative;
  background: var(--bg-elev-1);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  overflow: hidden;
}
.ov-card--span-2 { grid-column: span 2; }

/* 左色条 */
.ov-card::before {
  content: '';
  position: absolute;
  left: 0; top: 0; bottom: 0;
  width: 3px;
}
.ov-card[data-kind="up"]::before       { background: var(--status-up); }
.ov-card[data-kind="degraded"]::before { background: var(--status-degraded); }
.ov-card[data-kind="down"]::before     { background: var(--status-down); }

.ov-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--s-3) var(--s-4);
  border-bottom: 1px solid var(--line-soft);
}
.ov-card__title {
  font-size: var(--fs-xsmall);
  color: var(--fg-secondary);
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.ov-card__hint  {
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
}
.ov-card__body { padding: var(--s-4); }
.ov-card__body--flush { padding: 0; }

/* ─── 键值对 ─── */
.kv {
  display: grid;
  grid-template-columns: max-content 1fr;
  column-gap: var(--s-4);
  row-gap: var(--s-2);
  font-size: var(--fs-small);
  margin: 0;
}
.kv--tight { row-gap: 4px; margin-top: var(--s-3); margin-bottom: var(--s-3); }
.kv dt { color: var(--fg-muted); margin: 0; }
.kv dd {
  color: var(--fg-primary);
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
}
.ov-hint { color: var(--fg-muted); font-size: var(--fs-xsmall); }

/* ─── 空态 ─── */
.ov-empty {
  padding: var(--s-5) var(--s-4);
  color: var(--fg-muted);
  font-size: var(--fs-small);
  text-align: center;
}

/* ─── 事件表 ─── */
.evt {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fs-small);
}
.evt td {
  padding: 7px var(--s-4);
  border-bottom: 1px solid var(--line-soft);
  vertical-align: middle;
}
.evt tr:last-child td { border-bottom: 0; }
.evt__t { color: var(--fg-muted); white-space: nowrap; width: 90px; }
.evt__k { color: var(--fg-secondary); width: 110px; }
.evt__v { color: var(--fg-primary); }
.evt__status { color: var(--fg-muted); }

/* ─── 折线图 ─── */
.spark {
  display: block;
  width: 100%;
  height: 120px;
  margin-bottom: var(--s-2);
}
.grid-line {
  stroke: var(--line-soft);
  stroke-width: 1;
}
.spark__line {
  fill: none;
  stroke: var(--accent);
  stroke-width: 1.5;
  stroke-linejoin: round;
}
.spark__now  {
  fill: var(--accent);
  filter: drop-shadow(0 0 4px var(--accent));
}
.spark__axis {
  display: flex;
  justify-content: space-between;
  font-size: var(--fs-tiny);
  color: var(--fg-muted);
  padding: 0 var(--s-1);
}

/* ─── 响应式 ─── */
@media (max-width: 1200px) {
  .ov__grid { grid-template-columns: repeat(2, 1fr); }
  .ov-card--span-2 { grid-column: span 2; }
}
</style>
