<template>
  <div class="schedule-calendar">
    <div class="cal-toolbar">
      <a-button size="small" @click="changeMonth(-1)"><left-outlined /></a-button>
      <span class="cal-month">{{ year }} 年 {{ month }} 月</span>
      <a-button size="small" @click="changeMonth(1)"><right-outlined /></a-button>
      <a-button size="small" style="margin-left: 8px" @click="goToday">今天</a-button>
      <div class="cal-legend">
        <span v-for="sh in shifts" :key="sh.id" class="legend-item">
          <i :style="{ background: sh.color }"></i>{{ sh.name }}
        </span>
      </div>
    </div>

    <div class="cal-head">
      <div v-for="d in ['一','二','三','四','五','六','日']" :key="d" class="cal-head-cell">{{ d }}</div>
    </div>

    <div class="cal-body">
      <div
        v-for="cell in cells"
        :key="cell.key"
        class="cal-cell"
        :class="{ dim: !cell.inMonth }"
        @dblclick="$emit('add', cell.date)"
      >
        <div class="cell-date" :class="{ today: cell.isToday }">{{ cell.day }}</div>
        <div class="cell-items">
          <div
            v-for="item in cell.items.slice(0, 4)"
            :key="item.id"
            class="cell-item"
            :style="{ borderLeftColor: item.shift_color || '#0088f0' }"
            :title="`${item.person_name} · ${item.shift_name} · ${item.org_name || ''}（点击编辑）`"
            @click.stop="$emit('edit', item)"
          >
            <span class="ci-name">{{ item.person_name }}</span>
            <span class="ci-shift">{{ item.shift_name }}</span>
          </div>
          <div v-if="cell.items.length > 4" class="cell-more">+{{ cell.items.length - 4 }} 人</div>
        </div>
        <div class="cell-add" @click.stop="$emit('add', cell.date)" title="新增排班">
          <plus-outlined />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { LeftOutlined, PlusOutlined, RightOutlined } from "@ant-design/icons-vue";
import { computed } from "vue";

const props = defineProps<{
  data: Record<string, any[]>;
  shifts: any[];
  year: number;
  month: number;
}>();

const emit = defineEmits(["add", "edit", "monthChange"]);

function buildCells(y: number, m: number) {
  const first = new Date(y, m - 1, 1);
  const startOffset = (first.getDay() + 6) % 7; // 周一起始
  const daysInMonth = new Date(y, m, 0).getDate();
  const today = new Date();
  const cells: any[] = [];
  // 上月补位
  for (let i = startOffset - 1; i >= 0; i--) {
    const d = new Date(y, m - 1, -i);
    cells.push(mkCell(d, false));
  }
  // 本月
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(mkCell(new Date(y, m - 1, day), true));
  }
  // 下月补位到满 6 行
  let lastRaw = new Date(y, m - 1, daysInMonth);
  while (cells.length % 7 !== 0 || cells.length < 42) {
    lastRaw = new Date(lastRaw.getTime() + 86400000);
    cells.push(mkCell(lastRaw, false));
  }
  return cells;

  function mkCell(d: Date, inMonth: boolean) {
    const key = fmt(d);
    return {
      key: key + "-" + cells.length,
      date: key,
      day: d.getDate(),
      inMonth,
      isToday: fmt(today) === key,
      items: props.data[key] || []
    };
  }
  function fmt(d: Date) {
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
}

const cells = computed(() => buildCells(props.year, props.month));

function changeMonth(delta: number) {
  emit("monthChange", props.year, props.month + delta);
}
function goToday() {
  const now = new Date();
  emit("monthChange", now.getFullYear(), now.getMonth() + 1);
}
</script>

<style scoped lang="scss">
.schedule-calendar {
  background: #fff;
  border-radius: 6px;
  padding: 12px;
  height: 100%;
  display: flex;
  flex-direction: column;
  .cal-toolbar {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
    .cal-month {
      font-size: 16px;
      font-weight: 600;
      min-width: 100px;
      text-align: center;
    }
    .cal-legend {
      margin-left: auto;
      display: flex;
      gap: 12px;
      .legend-item {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: 12px;
        color: #515a6e;
        i { width: 10px; height: 10px; border-radius: 2px; display: inline-block; }
      }
    }
  }
  .cal-head {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    .cal-head-cell {
      text-align: center;
      padding: 6px 0;
      font-size: 13px;
      color: #515a6e;
      background: #f5f7fb;
      border-bottom: 1px solid #e8ecf1;
    }
  }
  .cal-body {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    grid-template-rows: repeat(6, 1fr);
    min-height: 0;
    .cal-cell {
      border-right: 1px solid #f0f2f5;
      border-bottom: 1px solid #f0f2f5;
      padding: 4px 6px;
      position: relative;
      overflow: hidden;
      min-height: 88px;
      &.dim { background: #fafbfc; .cell-date { color: #c3cbd4; } }
      &:hover .cell-add { display: flex; }
      .cell-date {
        font-size: 13px;
        font-weight: 600;
        color: #333;
        &.today {
          color: #fff;
          background: #00599c;
          border-radius: 50%;
          width: 22px;
          height: 22px;
          line-height: 22px;
          text-align: center;
        }
      }
      .cell-items {
        margin-top: 4px;
        .cell-item {
          font-size: 11px;
          line-height: 18px;
          padding: 0 4px;
          margin-bottom: 2px;
          background: #f5f8fc;
          border-left: 3px solid #0088f0;
          cursor: pointer;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          &:hover { background: #e8f1fb; }
          .ci-shift { color: #9aa4b1; margin-left: 4px; }
        }
        .cell-more {
          font-size: 11px;
          color: #9aa4b1;
          padding-left: 6px;
        }
      }
      .cell-add {
        display: none;
        position: absolute;
        right: 6px;
        top: 4px;
        width: 20px;
        height: 20px;
        border-radius: 4px;
        background: #00599c;
        color: #fff;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        font-size: 11px;
      }
    }
  }
}
</style>
