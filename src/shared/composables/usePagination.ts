/**
 * usePagination · Spring/mybatis-flex 分页参数封装
 *
 * 用法 (view 里):
 *   const { page, size, params } = usePagination();
 *   const { data } = useQuery({
 *     queryKey: ['tenants', params],
 *     queryFn: () => tenantsApi.list(params.value),
 *   });
 *   <el-pagination v-model:current-page="page" v-model:page-size="size" />
 */
import { ref, computed } from 'vue';
import type { PageParams } from '@shared/http/types';

export function usePagination(initial: { page?: number; size?: number } = {}) {
  const page = ref(initial.page ?? 1);
  const size = ref(initial.size ?? 20);

  const params = computed<PageParams>(() => ({
    page: page.value,
    size: size.value,
  }));

  function reset(): void {
    page.value = 1;
    size.value = 20;
  }

  return { page, size, params, reset };
}
