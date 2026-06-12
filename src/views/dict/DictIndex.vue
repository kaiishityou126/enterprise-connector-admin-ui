<script setup lang="ts">
/**
 * Dict · 字典管理
 *
 * 端点覆盖 (本 view, 3/3 完整):
 *   17. GET  /admin/dicts           列表 (可选 ?group=)
 *   18. GET  /admin/dicts/{key}     单条 (本 view 暂未用, 全量列表已够)
 *   19. PUT  /admin/dicts/{key}     热更新 value, 走 Redis Pub/Sub 广播
 *
 * 布局: 按 group_name 折叠分组. 顶部 toolbar (搜索 + group 过滤).
 * 编辑: 显式 "编辑/保存/取消" 按钮 (非失焦自动 PUT). value 按 valueType 软校验.
 */
import { computed, ref, reactive } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuery, useMutation, useQueryClient } from '@tanstack/vue-query';
import { dictApi, type SysDict } from '@shared/api';
import { useToastStore } from '@shared/stores/toast';
import { EcEmpty, EcPill } from '@shared/components';
import { formatDatetime } from '@shared/utils/format';
import { registerDictLocale } from './locales';

registerDictLocale();
const { t } = useI18n();
const toast = useToastStore();
const qc = useQueryClient();

/** 列表查询 */
const { data: items, isLoading, isError, refetch } = useQuery({
  queryKey: ['dict', 'list'] as const,
  queryFn: () => dictApi.list(),
  staleTime: 30_000,
});

/** 搜索关键字 (key / desc / value) */
const search = ref('');
/** 当前选中的 group, 空串=全部 */
const filterGroup = ref('');

/** 按 group 折叠状态. key=groupName, 默认全展开 */
const collapsed = reactive<Record<string, boolean>>({});

/** 所有 group 名 (排序) */
const allGroups = computed<string[]>(() => {
  if (!items.value) return [];
  return [...new Set(items.value.map(d => d.groupName))].sort();
});

/** 过滤后的 items */
const filteredItems = computed<SysDict[]>(() => {
  if (!items.value) return [];
  const kw = search.value.trim().toLowerCase();
  return items.value.filter(d => {
    if (filterGroup.value && d.groupName !== filterGroup.value) return false;
    if (!kw) return true;
    return (
      d.dictKey.toLowerCase().includes(kw) ||
      d.dictValue.toLowerCase().includes(kw) ||
      (d.description ?? '').toLowerCase().includes(kw)
    );
  });
});

/** 按 group 分组的最终结构 */
const grouped = computed<Array<{ group: string; rows: SysDict[] }>>(() => {
  const map = new Map<string, SysDict[]>();
  for (const it of filteredItems.value) {
    const arr = map.get(it.groupName) ?? [];
    arr.push(it);
    map.set(it.groupName, arr);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([group, rows]) => ({
      group,
      rows: rows.sort((a, b) => a.dictKey.localeCompare(b.dictKey)),
    }));
});

function toggleGroup(name: string): void {
  collapsed[name] = !collapsed[name];
}
function isExpanded(name: string): boolean {
  return !collapsed[name];
}

/** ─── 内联编辑状态 ─── */
const editingKey = ref<string | null>(null);
const editingValue = ref('');
const savingKey = ref<string | null>(null);

function startEdit(item: SysDict): void {
  editingKey.value = item.dictKey;
  editingValue.value = item.dictValue;
}
function cancelEdit(): void {
  editingKey.value = null;
  editingValue.value = '';
}

/** 校验 value 是否符合 valueType (前端软校验, 后端权威) */
function isValueValid(raw: string, type: SysDict['valueType']): boolean {
  if (type === 'INT')  return /^-?\d+$/.test(raw);
  if (type === 'LONG') return /^-?\d+$/.test(raw);
  if (type === 'BOOL') return raw === 'true' || raw === 'false';
  return raw.length > 0;
}

const updateMutation = useMutation({
  mutationFn: (vars: { key: string; value: string }) =>
    dictApi.update(vars.key, { dictValue: vars.value }),
  onSuccess: () => {
    toast.push({ kind: 'ok', text: t('dict.toastSaved') });
    cancelEdit();
    qc.invalidateQueries({ queryKey: ['dict', 'list'] });
    savingKey.value = null;
  },
  onError: (err: Error) => {
    toast.push({ kind: 'error', text: err.message || t('dict.loadFailed') });
    savingKey.value = null;
  },
});

function commitEdit(item: SysDict): void {
  const newVal = editingValue.value;
  if (newVal === item.dictValue) {
    toast.push({ kind: 'info', text: t('dict.toastNoChange') });
    cancelEdit();
    return;
  }
  if (!isValueValid(newVal, item.valueType)) {
    toast.push({ kind: 'warn', text: t('dict.toastInvalid') });
    return;
  }
  savingKey.value = item.dictKey;
  updateMutation.mutate({ key: item.dictKey, value: newVal });
}

function onKey(e: KeyboardEvent, item: SysDict): void {
  if (e.key === 'Escape') cancelEdit();
  if (e.key === 'Enter') commitEdit(item);
}
</script>

<template>
  <main class="dict">
    <header class="dict__head">
      <div>
        <h1 class="dict__title">{{ t('dict.title') }}</h1>
        <span class="dict__sub mono">{{ t('dict.subtitle') }}</span>
      </div>
      <div class="dict__toolbar">
        <input
          v-model="search"
          type="search"
          class="dict__search mono"
          :placeholder="t('dict.searchPlaceholder')"
        />
        <select v-model="filterGroup" class="dict__filter mono">
          <option value="">{{ t('dict.filterAll') }}</option>
          <option v-for="g in allGroups" :key="g" :value="g">{{ g }}</option>
        </select>
      </div>
    </header>

    <div v-if="isLoading" class="dict__state mono">{{ t('dict.loading') }}</div>

    <div v-else-if="isError" class="dict__state dict__state--err">
      <p class="mono">{{ t('dict.loadFailed') }}</p>
      <button class="btn-line" @click="refetch()">{{ t('dict.retry') }}</button>
    </div>

    <EcEmpty v-else-if="!grouped.length" size="lg" :text="t('dict.empty')" />

    <div v-else class="dict__groups">
      <section
        v-for="g in grouped"
        :key="g.group"
        class="dict-group"
        :class="{ 'dict-group--collapsed': !isExpanded(g.group) }"
      >
        <header class="dict-group__head" @click="toggleGroup(g.group)">
          <span class="dict-group__chevron mono">{{ isExpanded(g.group) ? '▾' : '▸' }}</span>
          <span class="dict-group__name mono">{{ g.group }}</span>
          <span class="dict-group__count mono">{{ g.rows.length }} {{ t('dict.itemCount') }}</span>
        </header>

        <div v-if="isExpanded(g.group)" class="dict-group__body">
          <table class="dict-table mono">
            <colgroup>
              <col class="col-key" />
              <col class="col-value" />
              <col class="col-type" />
              <col class="col-desc" />
              <col class="col-updated" />
              <col class="col-actions" />
            </colgroup>
            <thead>
              <tr>
                <th>{{ t('dict.colKey') }}</th>
                <th>{{ t('dict.colValue') }}</th>
                <th>{{ t('dict.colType') }}</th>
                <th>{{ t('dict.colDesc') }}</th>
                <th>{{ t('dict.colUpdated') }}</th>
                <th>{{ t('dict.colActions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in g.rows"
                :key="item.dictKey"
                :class="{ 'is-editing': editingKey === item.dictKey }"
              >
                <td class="cell-key">{{ item.dictKey }}</td>
                <td class="cell-value">
                  <input
                    v-if="editingKey === item.dictKey"
                    v-model="editingValue"
                    class="cell-input mono"
                    autofocus
                    :disabled="savingKey === item.dictKey"
                    @keydown="onKey($event, item)"
                  />
                  <span v-else class="value-display">{{ item.dictValue }}</span>
                </td>
                <td class="cell-type">
                  <EcPill>{{ item.valueType }}</EcPill>
                </td>
                <td class="cell-desc">{{ item.description ?? '—' }}</td>
                <td class="cell-updated">{{ formatDatetime(item.updatedAt) }}</td>
                <td class="cell-actions">
                  <template v-if="editingKey === item.dictKey">
                    <button
                      class="btn-line btn-line--ok"
                      :disabled="savingKey === item.dictKey"
                      @click="commitEdit(item)"
                    >
                      {{ savingKey === item.dictKey ? t('dict.saving') : t('dict.save') }}
                    </button>
                    <button
                      class="btn-line"
                      :disabled="savingKey === item.dictKey"
                      @click="cancelEdit()"
                    >
                      {{ t('dict.cancel') }}
                    </button>
                  </template>
                  <button
                    v-else
                    class="btn-line"
                    @click="startEdit(item)"
                  >
                    {{ t('dict.edit') }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
.dict { padding: var(--s-5) var(--s-6); }

.dict__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--s-4);
  margin-bottom: var(--s-5);
  padding-bottom: var(--s-3);
  border-bottom: 1px solid var(--line-soft);
}
.dict__title {
  font-family: var(--font-display);
  font-size: var(--fs-h1);
  font-weight: 500;
  letter-spacing: -0.015em;
  margin: 0 0 var(--s-1);
}
.dict__sub {
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
  letter-spacing: 0.06em;
}

.dict__toolbar {
  display: flex;
  gap: var(--s-3);
  align-items: center;
}
.dict__search,
.dict__filter {
  background: var(--bg-elev-1);
  border: 1px solid var(--line-strong);
  color: var(--fg-primary);
  font-size: var(--fs-small);
  padding: 6px 10px;
  border-radius: var(--r-sm);
  outline: none;
  transition: border-color 120ms;
}
.dict__search { min-width: 260px; }
.dict__search:focus,
.dict__filter:focus { border-color: var(--accent); }

.dict__state {
  padding: var(--s-6);
  color: var(--fg-muted);
  text-align: center;
}
.dict__state--err { color: var(--status-down); }
.dict__state--err .btn-line { margin-top: var(--s-3); }

.dict__groups {
  display: flex;
  flex-direction: column;
  gap: var(--s-4);
}
.dict-group {
  background: var(--bg-elev-1);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  overflow: hidden;
}
.dict-group__head {
  display: flex;
  align-items: center;
  gap: var(--s-3);
  padding: var(--s-3) var(--s-4);
  cursor: pointer;
  user-select: none;
  border-bottom: 1px solid var(--line-soft);
  transition: background-color 120ms;
}
.dict-group--collapsed .dict-group__head { border-bottom: 0; }
.dict-group__head:hover { background: rgba(255, 255, 255, 0.02); }
.dict-group__chevron {
  color: var(--accent);
  font-size: var(--fs-small);
  width: 14px;
  text-align: center;
}
.dict-group__name {
  color: var(--fg-primary);
  font-size: var(--fs-base);
  font-weight: 500;
  letter-spacing: 0.04em;
  flex: 1;
}
.dict-group__count {
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
}

.dict-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fs-small);
}
.dict-table thead th {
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
.dict-table tbody td {
  padding: 8px var(--s-4);
  border-bottom: 1px solid var(--line-soft);
  vertical-align: middle;
  color: var(--fg-primary);
}
.dict-table tbody tr:last-child td { border-bottom: 0; }
.dict-table tbody tr.is-editing { background: var(--bg-base); }

.col-key      { width: 22%; }
.col-value    { width: 18%; }
.col-type     { width: 70px; }
.col-desc     { width: auto; }
.col-updated  { width: 160px; }
.col-actions  { width: 140px; }

.cell-key { color: var(--fg-primary); }
.cell-value .value-display {
  color: var(--accent);
  font-weight: 500;
}
.cell-desc {
  color: var(--fg-secondary);
  font-family: var(--font-body, inherit);
}
.cell-updated { color: var(--fg-muted); }
.cell-actions {
  display: flex;
  gap: 6px;
  white-space: nowrap;
}

.cell-input {
  width: 100%;
  background: var(--bg-base);
  border: 1px solid var(--accent);
  color: var(--fg-primary);
  font-size: var(--fs-small);
  padding: 4px 8px;
  border-radius: var(--r-sm);
  outline: none;
}
.cell-input:disabled { opacity: 0.6; }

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
}
.btn-line:hover { border-color: var(--accent); color: var(--accent); }
.btn-line:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-line--ok {
  border-color: var(--accent);
  color: var(--accent);
}
.btn-line--ok:hover { background: var(--accent); color: var(--bg-base); }
</style>
