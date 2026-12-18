import { reactive, ref } from "vue";

export interface UseRequestListOptions {
  dataKey?: string;
  totalKey?: string;
  defaultSize?: number;
  /** 额外的固定查询参数 */
  fixedParams?: Record<string, any>;
  /** 拿到数据后的加工钩子 */
  afterFetch?: (rows: any[]) => any[];
}

/**
 * 列表分页请求 hook：
 * 分页协议 query: page(1起)/size，响应 { content, count }
 */
export function useRequestList(
  fetchFn: (params: any) => Promise<any>,
  options: UseRequestListOptions = {}
) {
  const {
    dataKey = "content",
    totalKey = "count",
    defaultSize = 20,
    fixedParams = {},
    afterFetch
  } = options;

  const data = ref<any[]>([]);
  const loading = ref(false);
  const pagination = reactive({
    current: 1,
    pageSize: defaultSize,
    total: 0,
    showSizeChanger: true,
    showTotal: (t: number) => `共 ${t} 条`
  });
  // 最近一次查询条件（onQuery 时保存，翻页时复用）
  let lastQuery: Record<string, any> = {};

  async function loadData(query: Record<string, any>, page: number, size: number) {
    loading.value = true;
    try {
      const res: any = await fetchFn({
        ...fixedParams,
        ...query,
        page,
        size
      });
      let rows = res?.[dataKey] ?? [];
      if (afterFetch) rows = afterFetch(rows);
      data.value = rows;
      pagination.current = page;
      pagination.pageSize = size;
      pagination.total = Number(res?.[totalKey] ?? 0);
    } catch (e) {
      data.value = [];
    } finally {
      loading.value = false;
    }
  }

  function onQuery(query: Record<string, any> = {}) {
    lastQuery = { ...query };
    loadData(lastQuery, 1, pagination.pageSize);
  }

  function onPageChange(page: number, pageSize: number) {
    loadData(lastQuery, page, pageSize);
  }

  function refresh() {
    loadData(lastQuery, pagination.current, pagination.pageSize);
  }

  return { data, loading, pagination, onQuery, onPageChange, refresh };
}
