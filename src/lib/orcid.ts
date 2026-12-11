import "server-only";
import { appUrl } from "./config";

export function orcidConfigured(): boolean {
  return Boolean(process.env.ORCID_CLIENT_ID && process.env.ORCID_CLIENT_SECRET);
}

export function orcidBase(): string {
  return process.env.ORCID_SANDBOX === "true" ? "https://sandbox.orcid.org" : "https://orcid.org";
}

export function orcidRedirectUri(): string {
  return `${appUrl()}/api/orcid/callback`;
}

export function orcidAuthorizeUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.ORCID_CLIENT_ID ?? "",
    response_type: "code",
    scope: "/authenticate",
    redirect_uri: orcidRedirectUri(),
    state,
  });
  return `${orcidBase()}/oauth/authorize?${params}`;
}

export async function exchangeOrcidCode(code: string): Promise<{ orcid: string; name: string } | null> {
  const res = await fetch(`${orcidBase()}/oauth/token`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.ORCID_CLIENT_ID ?? "",
      client_secret: process.env.ORCID_CLIENT_SECRET ?? "",
      grant_type: "authorization_code",
      code,
      redirect_uri: orcidRedirectUri(),
    }),
    cache: "no-store",
  });
  if (!res.ok) {
    console.error("[orcid] token exchange failed", res.status);
    return null;
  }
  const data = (await res.json()) as { orcid?: string; name?: string };
  if (!data.orcid) return null;
  return { orcid: data.orcid, name: data.name ?? "" };
}
