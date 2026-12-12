import { SiteHeader } from "@/components/layout/site-header";
import { defaultCompanySettings, getPublicCompanySettings } from "@/lib/company-settings";
import { getAllPublicNavigationItems } from "@/lib/navigation";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export default async function RealPriceLayout({ children }: { children: React.ReactNode }) {
  const [settings, navigation] = await Promise.all([
    getPublicCompanySettings().catch(() => defaultCompanySettings),
    getAllPublicNavigationItems().catch(() => [])
  ]);

  return (
    <>
      <SiteHeader settings={settings} navigation={navigation} />
      {children}
    </>
  );
}
