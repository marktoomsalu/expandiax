import { NextRequest } from "next/server";
import { exchangeCode, OAuthError, refresh } from "@/lib/oauth";
import { CORS, json } from "@/lib/oauthMeta";

export const dynamic = "force-dynamic";

/** The token endpoint (form-encoded, RFC 6749): a code for tokens, or a refresh token for new ones. */
export async function POST(request: NextRequest) {
  const type = request.headers.get("content-type") ?? "";
  const form = type.includes("application/json")
    ? new URLSearchParams(Object.entries((await request.json().catch(() => ({}))) as Record<string, string>))
    : new URLSearchParams(await request.text());
  const get = (k: string) => form.get(k) ?? "";
  try {
    if (get("grant_type") === "authorization_code") {
      return json(await exchangeCode({ code: get("code"), clientId: get("client_id"), redirectUri: get("redirect_uri"), verifier: get("code_verifier") }));
    }
    if (get("grant_type") === "refresh_token") {
      return json(await refresh({ refreshToken: get("refresh_token"), clientId: form.get("client_id") }));
    }
    return json({ error: "unsupported_grant_type" }, { status: 400 });
  } catch (e) {
    if (e instanceof OAuthError) return json({ error: e.code, error_description: e.message }, { status: 400 });
    return json({ error: "server_error" }, { status: 500 });
  }
}

export const OPTIONS = () => new Response(null, { status: 204, headers: CORS });
