/**
 * SQL 命名参数 (:name) 提取 + 类型推断.
 *
 * 正则与剥离逻辑镜像后端 SqlWhitelistValidator / stripLiteralsAndComments,
 * 模板页 (生成 paramSchema) 与租户自定义 SQL 页 (生成 customParams 增量) 共用,
 * 避免三处 (后端 + 两个 view) 各写一份微妙正则导致漂移。
 */
import type { ParamSchemaEntry } from '@shared/api/templates';

type PType = ParamSchemaEntry['type'];

/** PG ::cast 类型 → paramSchema type; 推不出的回退 string */
export function castToType(cast: string): PType {
  const c = cast.toLowerCase();
  if (/^(int|int2|int4|int8|integer|bigint|smallint|serial|bigserial|numeric|decimal|real|float|float4|float8|money)$/.test(c)) return 'number';
  if (/^(bool|boolean)$/.test(c)) return 'boolean';
  if (c === 'date') return 'date';
  if (/^(timestamp|timestamptz)$/.test(c)) return 'datetime';
  return 'string'; // varchar/text/uuid/char/time… 一律 string
}

/** 剥离字符串字面量与注释, 避免把 'HH24:MI' / -- :foo 里的冒号误当占位符 (镜像后端 stripLiteralsAndComments) */
export function stripLiteralsAndComments(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, ' ')                    // 块注释
    .replace(/--[^\n]*/g, ' ')                            // 行注释
    .replace(/'(?:[^']|'')*'/g, " '' ")                   // 单引号字符串 (含 '' 转义)
    .replace(/\$([A-Za-z_]\w*)?\$[\s\S]*?\$\1\$/g, ' ');  // PG 美元引用
}

/** 抽取 :name 命名参数 + 可选 ::cast, 去重保序. 负向后顾避开 ::cast 的右半部分 */
export function extractSqlParams(sql: string): { name: string; type: PType }[] {
  const cleaned = stripLiteralsAndComments(sql);
  const re = /(?<!:):([A-Za-z_][A-Za-z0-9_]*)(?:::([A-Za-z_][A-Za-z0-9_]*))?/g;
  const order: string[] = [];
  const typeByName = new Map<string, PType>();
  const lockedByCast = new Set<string>(); // 首个 cast 锁定, 后续 bare 出现不覆盖
  let m: RegExpExecArray | null;
  while ((m = re.exec(cleaned)) !== null) {
    const name = m[1];
    if (!name) continue;
    const cast = m[2];
    if (!typeByName.has(name)) {
      order.push(name);
      typeByName.set(name, cast ? castToType(cast) : 'string');
      if (cast) lockedByCast.add(name);
    } else if (cast && !lockedByCast.has(name)) {
      typeByName.set(name, castToType(cast));
      lockedByCast.add(name);
    }
  }
  return order.map(name => ({ name, type: typeByName.get(name)! }));
}

/** 只要占位符名字 (保序去重) */
export function extractPlaceholderNames(sql: string): string[] {
  return extractSqlParams(sql).map(p => p.name);
}
