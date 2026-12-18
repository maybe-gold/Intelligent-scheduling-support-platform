// 大屏图表数据源注册表：图表部件可绑定真实后端统计接口
// 每个数据源声明：支持的图表类型 / 数据指标 / 接口适配器（响应 → 类目 + 系列）

export interface ChartSource {
  key: string;
  label: string;
  endpoint: string;
  params?: Record<string, any>;
  /** 支持的图表类型 */
  types: string[];
  /** 数据指标（按图表类型可选的维度/系列） */
  metrics: { key: string; label: string }[];
  /** 适配器：接口数据 + 指标 → echarts 类目与系列 */
  build: (
    data: any,
    metric: string,
    type: string
  ) => { categories?: string[]; series: { name: string; data: any[] }[] };
}

const currentMonth = () => new Date().toISOString().slice(0, 7);

export const CHART_SOURCES: ChartSource[] = [
  {
    key: "vehicleFlow",
    label: "口岸车辆通关统计（当日）",
    endpoint: "/stat/carFlow",
    types: ["bar", "line", "pie"],
    metrics: [
      { key: "合计", label: "合计车次" },
      { key: "入境", label: "入境车次" },
      { key: "出境", label: "出境车次" }
    ],
    build(data, metric, type) {
      const rows = (data || []) as any[];
      const categories = rows.map((r) => r.port_code);
      const pick = (k: string) => rows.map((r) => Number(k === "合计" ? r.total : k === "入境" ? r.inbound : r.outbound));
      if (type === "pie") {
        const m = metric || "合计";
        return {
          categories,
          series: [
            {
              name: m,
              data: rows.map((r) => ({
                name: r.port_code,
                value: Number(m === "合计" ? r.total : m === "入境" ? r.inbound : r.outbound)
              }))
            }
          ]
        };
      }
      return {
        categories,
        series: [
          { name: "入境", data: pick("入境") },
          { name: "出境", data: pick("出境") }
        ]
      };
    }
  },
  {
    key: "deviceStatus",
    label: "设备状态分布",
    endpoint: "/deviceStat/count",
    types: ["pie", "gauge", "bar"],
    metrics: [{ key: "状态分布", label: "四态设备数" }],
    build(data, _metric, type) {
      const d = data || {};
      const items = [
        { name: "运行", value: Number(d.running || 0) },
        { name: "待机", value: Number(d.idle || 0) },
        { name: "故障", value: Number(d.fault || 0) },
        { name: "停机", value: Number(d.off || 0) }
      ];
      if (type === "gauge") {
        const total = Number(d.total || 0) || 1;
        const rate = Math.round((Number(d.running || 0) / total) * 100);
        return {
          categories: [],
          series: [{ name: "设备完好率", data: [rate] }]
        };
      }
      if (type === "bar") {
        return {
          categories: items.map((i) => i.name),
          series: [{ name: "设备数", data: items.map((i) => i.value) }]
        };
      }
      return { categories: [], series: [{ name: "设备状态", data: items }] };
    }
  },
  {
    key: "deviceByPort",
    label: "各口岸设备分布",
    endpoint: "/deviceStat/countByOrg",
    types: ["bar", "pie"],
    metrics: [
      { key: "合计", label: "设备合计" },
      { key: "运行", label: "运行中" },
      { key: "故障", label: "故障数" }
    ],
    build(data, metric, type) {
      const rows = (data || []) as any[];
      const ports = [...new Set(rows.map((r) => r.port))];
      const sum = (port: string, status?: string) =>
        rows
          .filter((r) => r.port === port && (!status || r.status === status))
          .reduce((s, r) => s + Number(r.c), 0);
      if (type === "pie") {
        const m = metric || "合计";
        return {
          categories: ports,
          series: [
            {
              name: m,
              data: ports.map((p) => ({ name: p, value: sum(p, m === "合计" ? undefined : m) }))
            }
          ]
        };
      }
      return {
        categories: ports,
        series: [
          { name: "合计", data: ports.map((p) => sum(p)) },
          { name: "运行", data: ports.map((p) => sum(p, "RUNNING")) },
          { name: "故障", data: ports.map((p) => sum(p, "FAULT")) }
        ]
      };
    }
  },
  {
    key: "passTime",
    label: "通关环节时长（当日）",
    endpoint: "/stat/statPassTime",
    types: ["bar", "line"],
    metrics: [
      { key: "avg_total", label: "总时长" },
      { key: "avg_declare_to_gate1", label: "申报→一道卡" },
      { key: "avg_gate1_to_gate2", label: "一道→二道卡" },
      { key: "avg_yard", label: "场站时长" }
    ],
    build(data, metric, _type) {
      const rows = (data || []) as any[];
      const m = metric || "avg_total";
      return {
        categories: rows.map((r) => (r.trade_type === "BIG" ? "大贸" : r.trade_type === "MUTUAL" ? "互市" : r.trade_type)),
        series: [{ name: "时长(分)", data: rows.map((r) => Number(r[m] || 0)) }]
      };
    }
  },
  {
    key: "topProducts",
    label: "商品单价 Top10",
    endpoint: "/goodsStat/topProducts",
    params: { direction: "I" },
    types: ["bar"],
    metrics: [
      { key: "avg_import", label: "进口单价" },
      { key: "avg_export", label: "出口单价" }
    ],
    build(data, metric, _type) {
      const m = metric || "avg_import";
      const rows = (data || [])
        .slice()
        .sort((a, b) => Number(b[m] || 0) - Number(a[m] || 0))
        .slice(0, 10);
      return {
        categories: rows.map((r) => r.name),
        series: [{ name: m === "avg_import" ? "进口单价" : "出口单价", data: rows.map((r) => Number(r[m] || 0)) }]
      };
    }
  },
  {
    key: "freightTrend",
    label: "货运量月度趋势",
    endpoint: "/trendAnalysis/freight",
    params: () => ({ month: currentMonth() }), // 运行时注入当月
    types: ["line", "bar"],
    metrics: [
      { key: "cargo", label: "货运量(吨)" },
      { key: "vehicles", label: "车辆数" },
      { key: "passage", label: "平均通行(分)" }
    ],
    build(data, metric, _type) {
      const rows = (data || []) as any[];
      const m = metric || "cargo";
      const dates = [...new Set(rows.map((r) => String(r.date).slice(5)))].sort();
      const series = ["I", "E"].map((dir) => ({
        name: dir === "I" ? "进口" : "出口",
        data: dates.map((d) => {
          const hit = rows.find((r) => String(r.date).slice(5) === d && r.direction === dir);
          return Number(hit?.[m] || 0);
        })
      }));
      return { categories: dates, series };
    }
  }
];

export function getChartSource(key?: string) {
  return CHART_SOURCES.find((s) => s.key === key) || null;
}
