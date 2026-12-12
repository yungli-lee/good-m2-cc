export const officialBatchFiles = {
  sale: "n_lvr_land_a.csv",
  presale: "n_lvr_land_b.csv"
} as const;

export type BatchDataset = keyof typeof officialBatchFiles;
export const maxBatchBytes = 400_000;
const maxRows = 1_500;

export class OfficialBatchInputError extends Error {}

/** The ministry files use quoted CSV cells and a bilingual two-row header. */
function csvRows(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false, closed = false;
  const push = () => { row.push(field); field = ""; closed = false; };
  const finish = () => {
    push();
    if (row.some(Boolean)) rows.push(row);
    row = [];
    if (rows.length > maxRows + 2) throw new OfficialBatchInputError("筆數超過單期對帳上限。");
  };
  const s = input.replace(/^\uFEFF/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') { quoted = false; closed = true; }
      else field += c;
    } else if (c === '"') {
      if (field || closed) throw new OfficialBatchInputError("CSV 引號格式錯誤。");
      quoted = true;
    } else if (c === ",") push();
    else if (c === "\r" || c === "\n") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      finish();
    } else {
      if (closed) throw new OfficialBatchInputError("CSV 欄位格式錯誤。");
      field += c;
    }
  }
  if (quoted) throw new OfficialBatchInputError("CSV 有未結束的引號。");
  if (row.length || field || closed) finish();
  return rows;
}

export function parseOfficialBatchKeys(input: string, dataset: BatchDataset): string[] {
  const [header = [], english = [], ...data] = csvRows(input);
  const id = header.indexOf("編號");
  if (id < 0 || header.lastIndexOf("編號") !== id || english[id]?.trim().toLowerCase() !== "serial number") {
    throw new OfficialBatchInputError("找不到內政部的雙語交易編號欄。");
  }
  if (data.length === 0) throw new OfficialBatchInputError("檔案沒有可核對的交易，不能把空檔當成已同步。");
  const prefix = dataset === "sale" ? "n:a:" : "n:b:";
  const keys = new Set<string>();
  for (const row of data) {
    const value = row[id]?.trim();
    if (row.length !== header.length || !value || !/^[A-Z0-9]{8,40}$/.test(value)) {
      throw new OfficialBatchInputError("CSV 有欄數不符或無效的交易編號。");
    }
    if (keys.has(prefix + value)) throw new OfficialBatchInputError("CSV 含重複交易編號，請使用原始官方檔。");
    keys.add(prefix + value);
  }
  return [...keys];
}

export function reconcileOfficialBatch(source: string[], present: ReadonlySet<string>) {
  const missingKeys = source.filter((key) => !present.has(key));
  return { official: source.length, present: source.length - missingKeys.length, missing: missingKeys.length, missingKeys };
}
