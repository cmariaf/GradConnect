import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser, sanitizeNext } from "@/lib/auth";
import { appUrl, isProduction } from "@/lib/config";
import { orcidAuthorizeUrl, orcidConfigured } from "@/lib/orcid";

export async function GET(req: NextRequest) {
  if (!orcidConfigured()) return NextResponse.redirect(`${appUrl()}/settings?orcid=unavailable`);
  const mode = req.nextUrl.searchParams.get("mode") === "login" ? "login" : "link";
  const next = sanitizeNext(req.nextUrl.searchParams.get("next"));
  if (mode === "link" && !(await getCurrentUser())) return NextResponse.redirect(`${appUrl()}/login`);

  const state = randomBytes(24).toString("base64url");
  const jar = await cookies();
  jar.set("gc_orcid", JSON.stringify({ state, mode, next }), {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/api/orcid",
    maxAge: 600,
  });
  return NextResponse.redirect(orcidAuthorizeUrl(state));
}
