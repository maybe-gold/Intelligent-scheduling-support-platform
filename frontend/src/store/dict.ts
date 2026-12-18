import { defineStore } from "pinia";
import { ref } from "vue";

export interface DictValue {
  code: string;
  name: string;
}

export interface DictGroup {
  code: string;
  valueList: DictValue[];
}

// 全站数据字典 store（登录时拉 /dict/tree）
export const useDataDicStore = defineStore(
  "dataDict",
  () => {
    const dicMap = ref<Record<string, DictValue[]>>({});

    function save(groups: DictGroup[]) {
      const map: Record<string, DictValue[]> = {};
      (groups || []).forEach((g) => {
        map[g.code] = g.valueList || [];
      });
      dicMap.value = map;
    }

    function getDicOptions(code: string): DictValue[] {
      return dicMap.value[code] || [];
    }

    function getDicTextByValue(code: string, value: string): string {
      const hit = (dicMap.value[code] || []).find((v) => v.code === value);
      return hit?.name ?? value;
    }

    return { dicMap, save, getDicOptions, getDicTextByValue };
  },
  {
    persist: {
      storage: sessionStorage
    }
  }
);
