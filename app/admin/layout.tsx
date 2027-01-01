import Link from "next/link";
import { headers } from "next/headers";
import { getCurrentProfile } from "@/lib/auth";
import { canManageUsers } from "@/lib/auth/permissions";
import { hasSupabaseConfig } from "@/lib/supabase/server";
import { logoutAction } from "./login/actions";
import {sheepPath} from "@/lib/sheep-app";

export const dynamic = "force-dynamic";
export const runtime = "edge";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const headerStore = await headers();
  const pathname = headerStore.get("x-good-m2-pathname") || "";
  const current = hasSupabaseConfig() ? await getCurrentProfile() : null;

  if (sheepPath(pathname) || !current || pathname === "/admin/login" || pathname === "/admin/login/" || pathname === "/admin/pending" || pathname === "/admin/pending/") {
    return <>{children}</>;
  }
  const accountLabel = current.profile.display_name || current.profile.email || current.user.email || "我的帳號";

  return (
    <>
      <header className="topbar">
        <div className="container topbar-inner">
          <Link className="brand" href="/admin/properties">
            後台管理
          </Link>
          <nav className="nav" aria-label="後台導覽">
            {["editor","admin","owner"].includes(current.profile.role) ? <><Link href="/admin/ai-secretary">小羊 AI 秘書</Link><Link href="/admin/ai-secretary/app">小羊 App</Link></> : null}
            <Link href="/admin/properties">物件管理</Link>
            {["editor","admin","owner"].includes(current.profile.role) ? <Link href="/admin/case-tracking">案件追蹤</Link> : null}
            <Link href="/admin/people">客戶 / People</Link>
            <Link href="/admin/crm/requirements">客需管理</Link>
            <Link href="/admin/knowledge">知識管理</Link>
            <Link href="/admin/social-posts">社群發文</Link>
            <Link href="/admin/media">媒體中心</Link>
            <Link href="/admin/property-collections">物件分享主題</Link>
            <Link href="/admin/home-campaigns">首頁 Campaign</Link>
            <Link href="/admin/site-pages">靜態頁面</Link>
            <Link href="/admin/areas">服務地區</Link>
            <Link href="/admin/navigation">導覽選單</Link>
            <Link href="/admin/inquiries">詢問單</Link>
            {current.profile.role === "admin" || current.profile.role === "owner" ? <Link href="/admin/analyze">成效分析</Link> : null}
            {current.profile.role === "admin" || current.profile.role === "owner" ? <Link href="/admin/ai-conversations">AI 對話紀錄</Link> : null}
            <Link href="/admin/real-price-reports">成交行情報告</Link>
            {current.profile.role === "admin" || current.profile.role === "owner" ? <Link href="/admin/real-price-imports">實價資料管理</Link> : null}
            <Link href="/admin/tools">後台工具</Link>
            <Link href="/admin/settings/company">公司資料</Link>
            <Link href="/admin/settings/display">前台顯示</Link>
            {current.profile.role === "admin" || current.profile.role === "owner" ? <Link href="/admin/system/email">Email 診斷</Link> : null}
            {canManageUsers(current.profile.role) ? <Link href="/admin/users">使用者管理</Link> : null}
            {current.profile.role === "owner" ? <Link href="/admin/audit">稽核紀錄</Link> : null}
            <Link href="/properties" target="_blank" rel="noopener noreferrer">前台物件</Link>
            <details className="account-menu">
              <summary>{accountLabel}</summary>
              <div className="account-menu-panel">
                <Link href="/admin/account">我的帳號</Link>
                <Link href="/admin/account#password">修改密碼</Link>
                <form action={logoutAction}>
                  <button type="submit">登出</button>
                </form>
              </div>
            </details>
          </nav>
        </div>
      </header>
      {children}
    </>
  );
}
