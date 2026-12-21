#!/usr/bin/env python3
"""Explicit partial/verification-failed statuses, without implying rollback."""
import json
import os
import pathlib


def classify(s):
    n = int(s.get("new_transactions", 0))
    prior = s.get("verified_prefix_count")
    after = s.get("verified_final_prefix_count")
    if s.get("completed") and prior is not None and after is not None and after - prior == n:
        return "完整完成／來源已搬完" if s.get("source_exhausted") else "本輪完整驗證成功"
    if s.get("phase") in ("final_verification", "verification_failed"):
        return "驗證失敗／已寫入的批次須核對，不可直接重跑"
    if n:
        return "部分成功／已寫入的批次須核對，不可直接重跑"
    return "安全停止／沒有已確認新增筆數"


def main():
    p = pathlib.Path("/tmp/moi-paced-resume-report.json")
    s = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
    lines = [
        "# 彰化縣實價登錄 Production 續傳稽核報告", "",
        f"- GitHub Run：{os.environ.get('GITHUB_RUN_ID', '未提供')}",
        f"- 匯入狀態：{classify(s)}",
        f"- 本輪已確認交易新增：{int(s.get('new_transactions', 0)):,} 筆",
        f"- 本輪已確認明細新增：{int(s.get('new_details', 0)):,} 筆",
        f"- 初始前綴驗證數：{s.get('verified_prefix_count', '未驗證')}",
        f"- 最終前綴驗證數：{s.get('verified_final_prefix_count', '未驗證')}",
        f"- 最後來源 ID：{s.get('last_source_id', '未提供')}",
        f"- 階段：{s.get('phase', '未執行')}",
        "- 公開查詢設定：本流程未異動",
        "- 未完成時應人工核對批次帳冊、來源鍵及明細，不得依最大 ID 直接續傳。",
        "- 前綴分段筆數一致不代表所有欄位相同，亦不代表官方歷年資料已補齊。",
    ]
    report = "\n".join(lines) + "\n"
    pathlib.Path("/tmp/moi-production-import-report.md").write_text(report, encoding="utf-8")
    print(report)


if __name__ == "__main__":
    main()
