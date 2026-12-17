import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recordAuditLog } from "@/lib/audit/audit-log";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { cmsStatusLabels } from "@/lib/home-cms/types";
import { listAdminHomeCampaigns } from "@/lib/home-cms/queries";
import { formatTaipeiDateTime } from "@/lib/format";

export const runtime = "edge";

type Props = {
  searchParams: Promise<{ error?: string; saved?: string; status?: string; remove?: string; deleted?: string }>;
};

async function deleteCampaign(form: FormData) {
  "use server";
  const actor = await requireRole(["admin", "owner"]);
  const path = "/admin/home-campaigns";
  const status = form.get("status");
  const back = path + "?status=" + (status === "published" || status === "archived" || status === "draft" ? status : "all");
  const id = form.get("campaignId");
  const version = form.get("version");
  if (typeof id !== "string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id) ||
      typeof version !== "string" || !Number.isFinite(Date.parse(version))) {
    redirect(back + "&error=delete_failed");
  }
  const db = await createSupabaseServerClient();
  const { data, error: failure } = await db.from("home_campaigns").delete()
    .eq("id", id).eq("updated_at", version).select("*").single();
  if (failure || !data) redirect(back + "&error=delete_failed");
  await recordAuditLog({
    action: "content_delete", resourceType: "home_campaign", resourceId: id,
    beforeData: data, afterData: null, userId: actor.user.id,
    userEmail: actor.user.email || actor.profile.email || null, actorRole: actor.profile.role
  });
  revalidatePath("/");
  revalidatePath(path);
  redirect(back + "&deleted=1");
}

export default async function AdminHomeCampaignsPage({ searchParams }: Props) {
  const params = await searchParams;
  const current = await requireRole(["editor", "admin", "owner"]);
  const { data: campaigns, error } = await listAdminHomeCampaigns();

  const tabs = ["all", "published", "archived", "draft"] as const;
  const selected = tabs.find(key => key === params.status) ?? "all";
  const visible = campaigns.filter(item => selected === "all" || item.status === selected);
  const path = "/admin/home-campaigns";
  const back = path + "?status=" + selected;
  const canDelete = ["admin", "owner"].includes(current.profile.role);
  const target = canDelete ? visible.find(item => item.id === params.remove) : undefined;

  return (
    <main className="section">
      <div className="container">
        <div className="admin-page-header">
          <div>
            <p className="eyebrow">Home CMS</p>
            <h1>首頁 Campaign</h1>
            <p className="muted">管理首頁 Hero / Campaign 檔期、CTA、圖片與排序。</p>
          </div>
          <div className="admin-actions">
            <Link className="button ghost" href="/admin">返回後台</Link>
            <Link className="button" href="/admin/home-campaigns/new">新增 Campaign</Link>
          </div>
        </div>
        <nav aria-label="依狀態篩選" style={{display:"flex", flexWrap:"wrap", gap:8, marginBlock:16}}>
          {tabs.map(key => (
            <Link key={key} href={path + "?status=" + key}
              aria-current={selected === key ? "page" : undefined}
              className={selected === key ? "button" : "button ghost"}>
              {key === "all" ? "全部" : cmsStatusLabels[key]}
              {!error && "（" + campaigns.filter(item => key === "all" || item.status === key).length + "）"}
            </Link>
          ))}
        </nav>
        {target && (
          <form id="confirm-delete" style={{scrollMarginTop:100}} className="notice" action={deleteCampaign}>
            <input type="hidden" name="campaignId" value={target.id} />
            <input type="hidden" name="version" value={target.updated_at} />
            <input type="hidden" name="status" value={selected} />
            <p>確定永久刪除「{target.title}」（{cmsStatusLabels[target.status]}）嗎？刪除後無法復原，媒體庫圖片會保留。</p>
            <Link className="button ghost" href={back}>取消</Link>{" "}
            <button className="button" style={{background:"#a32020",color:"white"}} type="submit">確認永久刪除</button>
          </form>
        )}
        {params.deleted && <div className="success" role="status">Campaign 已刪除。</div>}
        {params.saved ? <div className="success">Campaign 已儲存。</div> : null}
        {params.error ? <div className="notice">操作失敗：{params.error === "delete_failed" ? "未能刪除，請重新整理並確認資料及權限。" : params.error}</div> : null}
        {error ? <div className="notice">Campaign 讀取失敗。</div> : null}

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>標題</th>
                <th>狀態</th>
                <th>排序</th>
                <th>開始</th>
                <th>結束</th>
                <th>更新時間</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((campaign) => (
                <tr key={campaign.id}>
                  <td><strong>{campaign.title}</strong><br /><span className="muted">{campaign.subtitle || "-"}</span></td>
                  <td style={{whiteSpace:"nowrap"}}>{cmsStatusLabels[campaign.status]}</td>
                  <td>{campaign.sort_order}</td>
                  <td>{formatTaipeiDateTime(campaign.starts_at)}</td>
                  <td>{formatTaipeiDateTime(campaign.ends_at)}</td>
                  <td>{formatTaipeiDateTime(campaign.updated_at)}</td>
                  <td style={{whiteSpace:"nowrap"}}><Link className="button ghost" href={`/admin/home-campaigns/${campaign.id}/edit`}>編輯</Link>
                    {canDelete && <>{" "}<Link prefetch={false} className="button ghost" style={{color:"#a32020"}} href={back + "&remove=" + campaign.id + "#confirm-delete"} aria-label={"刪除「" + campaign.title + "」"}>刪除</Link></>}
                  </td>
                </tr>
              ))}
              {!error && !visible.length ? (
                <tr><td colSpan={7}><div className="admin-users-empty">此分類尚無 Campaign。</div></td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
