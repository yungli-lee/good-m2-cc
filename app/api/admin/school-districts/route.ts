import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth-api";
import { saveDistrictRule, importDistrictRules } from "./mutations";

export const runtime = "edge";

function redirectTo(path: string) {
  return new NextResponse(null, { status: 303, headers: { Location: path, "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const { response } = await requireApiRole(["admin", "owner"]);
  if (response) return response;
  // Native browser POSTs carry Origin; do not accept cross-origin or missing origins.
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return redirectTo("/admin/school-districts/new?error=invalid");
  }
  const operation = form.get("operation");
  if (operation !== "save" && operation !== "import") {
    return NextResponse.json({ error: "Invalid operation" }, { status: 400 });
  }
  try {
    return redirectTo(await (operation === "save" ? saveDistrictRule(form) : importDistrictRules(form)));
  } catch {
    console.error("School district mutation failed", operation);
    return redirectTo(operation === "import" ? "/admin/school-districts/import?error=save" : "/admin/school-districts/new?error=save");
  }
}
