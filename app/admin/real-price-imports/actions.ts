"use server";

import { requireRole } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { maxBatchBytes, officialBatchFiles, OfficialBatchInputError, parseOfficialBatchKeys, reconcileOfficialBatch, type BatchDataset } from "@/lib/real-price/official-batch-audit";

type BatchResult = ReturnType<typeof reconcileOfficialBatch> & { dataset: BatchDataset; fileName: string };
export type BatchState = { error?: string; results?: BatchResult[] };

export async function auditOfficialBatch(_previous: BatchState, form: FormData): Promise<BatchState> {
  await requireRole(["admin", "owner"]);
  if (getSupabaseEnv().url !== "https://rlbuadkmylulieoryzal.supabase.co") {
    return { error: "此環境不是正式資料庫，不能用來確認正式收錄狀態。" };
  }
  try {
    const sources: Array<{ dataset: BatchDataset; fileName: string; keys: string[] }> = [];
    for (const dataset of ["sale", "presale"] as const) {
      const file = form.get(dataset);
      if (!(file instanceof File) || file.size === 0) continue;
      const name = officialBatchFiles[dataset];
      if (file.name !== name || file.size > maxBatchBytes) {
        return { error: `請使用單期官方原檔 ${name}，每檔上限 400 KB。` };
      }
      const decoded = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      sources.push({ dataset, fileName: name, keys: parseOfficialBatchKeys(decoded, dataset) });
    }
    if (!sources.length) return { error: "請選取至少一個彰化縣官方 CSV。" };

    const db = createSupabaseAdminClient();
    const results = await Promise.all(sources.map(async ({ dataset, fileName, keys }) => {
      const seen = new Set<string>();
      for (let i = 0; i < keys.length; i += 70) {
        const { data, error } = await db
          .from("moi_real_price_transactions")
          .select("source_record_key")
          .eq("county", "彰化縣")
          .eq("dataset_type", dataset)
          .in("source_record_key", keys.slice(i, i + 70));
        if (error) throw new Error("production_reconciliation_failed");
        for (const record of data ?? []) if (typeof record.source_record_key === "string") seen.add(record.source_record_key);
      }
      return { dataset, fileName, ...reconcileOfficialBatch(keys, seen) };
    }));
    return { results };
  } catch (error) {
    if (error instanceof OfficialBatchInputError) return { error: error.message };
    return { error: "無法完成對帳。請確認是 UTF-8 官方 CSV 並稍後重試；這不代表正式庫沒有收錄。" };
  }
}
