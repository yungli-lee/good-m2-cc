export const districtTowns = "彰化市 員林市 鹿港鎮 和美鎮 溪湖鎮 田中鎮 北斗鎮 二林鎮 線西鄉 伸港鄉 福興鄉 秀水鄉 花壇鄉 芬園鄉 大村鄉 埔鹽鄉 埔心鄉 永靖鄉 社頭鄉 二水鄉 田尾鄉 埤頭鄉 芳苑鄉 大城鄉 竹塘鄉 溪州鄉".split(" ");
export const levelLabels = { elementary: "國小", junior: "國中" };
export const kindLabels = { basic: "一般學區", shared: "共同學區", mixed: "混合／例外", free: "自由學區" };
export const neighborLabels = { all: "全部", include: "指定鄰", exclude: "排除指定鄰", complex: "待整理" };
export type Rule = {
 id: string; level: keyof typeof levelLabels; town: string|null; village: string|null;
 neighbor_mode: keyof typeof neighborLabels; neighbor_numbers: number[]; address_condition: string;
 rule_kind: keyof typeof kindLabels; school_names: string[]; review_status: "pending"|"confirmed"; active: boolean;
 source_document: string|null; source_date: string|null; source_page: number|null; source_text: string|null; source_clause: string|null;
 updated_at: string; updated_by: string|null;
};
