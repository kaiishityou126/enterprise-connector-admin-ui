/**
 * 租户 ID 格式校验
 *
 * 与后端约定: T-XXXXX (T- 前缀 + 大写字母数字, 长度 6-32)
 * 实际后端没有严格 pattern, 这里给前端表单做软校验
 */
const RE_TENANT_ID = /^T-[A-Z0-9]{4,30}$/;

export function isValidTenantId(s: string): boolean {
  return RE_TENANT_ID.test(s);
}

/** 找到两个字符串第一个不同字符的位置 (1-based), 用于 purge modal 的 diff 提示 */
export function firstDiffPos(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i + 1;
}
