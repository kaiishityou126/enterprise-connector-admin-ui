/**
 * vitest setup · jsdom 环境补丁
 *
 * jsdom 默认有 localStorage, 但没实现 clipboard, 这里 mock 一下。
 */
import { vi } from 'vitest';

if (!navigator.clipboard) {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
    configurable: true,
  });
}
