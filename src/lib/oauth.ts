// OAuth 2.1 for ExpandiaX in ChatGPT and Claude (migration 090). Server only.
//
// expandiax.com is both the MCP server (/mcp) and its authorization server:
// discovery at /.well-known/*, registration at /oauth/register, consent at
// /oauth/authorize, tokens at /oauth/token. Public clients with PKCE (S256);
// Claude may also identify with a client ID metadata document (CIMD).

import { createHash, randomBytes } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export const ISSUER = "https://expandiax.com";
export const MCP_RESOURCE = `${ISSUER}/mcp`;
export const SCOPES = ["world:read", "offline_access"];
export const ACCESS_TTL_S = 60 * 60;
const REFRESH_TTL_S = 60 * 60 * 24 * 60;
const CODE_TTL_MS = 10 * 60 * 1000;

export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const secret = () => randomBytes(32).toString("base64url");

/** Where a redirect may go: https anywhere, or a loopback address on any port (native apps like Claude Code). */
export function redirectAllowed(uri: string, registered: string[]): boolean {
  let u: URL;
  try {
    u = new URL(uri);
  } catch {
    return false;
  }
  const loopback = u.protocol === "http:" && (u.hostname === "localhost" || u.hostname === "127.0.0.1");
  if (u.protocol !== "https:" && !loopback) return false;
  return registered.some((r) => {
    if (r === uri) return true;
    if (!loopback) return false;
    // RFC 8252: a loopback redirect matches whatever port the app picked.
    try {
      const reg = new URL(r);
      return reg.protocol === "http:" && reg.hostname === u.hostname && reg.pathname === u.pathname;
    } catch {
      return false;
    }
  });
}

export type Client = { id: string; name: string | null; redirect_uris: string[] };

/**
 * The app asking: registered with us (DCR), or a client ID metadata document
 * (the client_id is an https URL serving its name and redirect URIs).
 */
export async function findClient(clientId: string): Promise<Client | null> {
  if (/^https:\/\//.test(clientId)) {
    try {
      const r = await fetch(clientId, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(5000) });
      if (!r.ok) return null;
      const doc = (await r.json()) as { client_id?: string; client_name?: string; redirect_uris?: string[] };
      if (doc.client_id !== clientId || !Array.isArray(doc.redirect_uris)) return null;
      return { id: clientId, name: doc.client_name ?? new URL(clientId).hostname, redirect_uris: doc.redirect_uris };
    } catch {
      return null;
    }
  }
  const { data } = await createAdminClient().from("oauth_clients").select("id, name, redirect_uris").eq("id", clientId).maybeSingle();
  return (data as Client | null) ?? null;
}

export async function registerClient(name: string | null, redirectUris: string[]): Promise<Client> {
  const id = `exx_${randomBytes(16).toString("hex")}`;
  const { error } = await createAdminClient().from("oauth_clients").insert({ id, name, redirect_uris: redirectUris });
  if (error) throw new Error(error.message);
  return { id, name, redirect_uris: redirectUris };
}

export async function issueCode(o: { clientId: string; userId: string; redirectUri: string; codeChallenge: string; scope: string; resource: string | null }): Promise<string> {
  const code = secret();
  const { error } = await createAdminClient()
    .from("oauth_codes")
    .insert({
      code_hash: hash(code),
      client_id: o.clientId,
      user_id: o.userId,
      redirect_uri: o.redirectUri,
      code_challenge: o.codeChallenge,
      scope: o.scope,
      resource: o.resource,
      expires_at: new Date(Date.now() + CODE_TTL_MS).toISOString(),
    });
  if (error) throw new Error(error.message);
  return code;
}

type Grant = { access_token: string; token_type: "Bearer"; expires_in: number; refresh_token: string; scope: string };

async function newTokens(row: { user_id: string; client_id: string; client_name: string | null; scope: string | null; resource: string | null }): Promise<Grant> {
  const access = `exa_${secret()}`;
  const refresh = `exr_${secret()}`;
  const { error } = await createAdminClient()
    .from("oauth_tokens")
    .insert({
      user_id: row.user_id,
      client_id: row.client_id,
      client_name: row.client_name,
      access_hash: hash(access),
      refresh_hash: hash(refresh),
      scope: row.scope,
      resource: row.resource,
      access_expires_at: new Date(Date.now() + ACCESS_TTL_S * 1000).toISOString(),
      refresh_expires_at: new Date(Date.now() + REFRESH_TTL_S * 1000).toISOString(),
    });
  if (error) throw new Error(error.message);
  return { access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL_S, refresh_token: refresh, scope: row.scope ?? SCOPES[0] };
}

export class OAuthError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

const challengeOf = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");

/** authorization_code: the one-time code, checked against PKCE, the client and the redirect. */
export async function exchangeCode(o: { code: string; clientId: string; redirectUri: string; verifier: string }): Promise<Grant> {
  const admin = createAdminClient();
  // Taken once: deleting it as it's read means a code can never be used twice.
  const { data } = await admin.from("oauth_codes").delete().eq("code_hash", hash(o.code)).select().maybeSingle();
  if (!data) throw new OAuthError("invalid_grant", "That code isn't valid any more.");
  if (Date.parse(data.expires_at as string) < Date.now()) throw new OAuthError("invalid_grant", "That code has expired.");
  if (data.client_id !== o.clientId) throw new OAuthError("invalid_grant", "That code was for another app.");
  if (data.redirect_uri !== o.redirectUri) throw new OAuthError("invalid_grant", "The redirect doesn't match.");
  if (!o.verifier || challengeOf(o.verifier) !== data.code_challenge) throw new OAuthError("invalid_grant", "PKCE check failed.");
  const client = await findClient(o.clientId);
  return newTokens({ user_id: data.user_id as string, client_id: o.clientId, client_name: client?.name ?? null, scope: data.scope as string, resource: data.resource as string | null });
}

/** refresh_token: rotated, so the old one stops working the moment the new one is issued. */
export async function refresh(o: { refreshToken: string; clientId: string | null }): Promise<Grant> {
  const admin = createAdminClient();
  const { data } = await admin.from("oauth_tokens").delete().eq("refresh_hash", hash(o.refreshToken)).select().maybeSingle();
  if (!data) throw new OAuthError("invalid_grant", "That refresh token isn't valid any more.");
  if (o.clientId && data.client_id !== o.clientId) throw new OAuthError("invalid_grant", "That token was for another app.");
  if (data.refresh_expires_at && Date.parse(data.refresh_expires_at as string) < Date.now()) throw new OAuthError("invalid_grant", "Please connect again.");
  return newTokens(data as never);
}

/** The person behind an access token (null: missing, unknown or expired). */
export async function tokenUser(authorization: string | null): Promise<{ userId: string; clientName: string | null } | null> {
  const token = (authorization ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token.startsWith("exa_")) return null;
  const admin = createAdminClient();
  const { data } = await admin.from("oauth_tokens").select("id, user_id, client_name, access_expires_at").eq("access_hash", hash(token)).maybeSingle();
  if (!data || Date.parse(data.access_expires_at as string) < Date.now()) return null;
  void admin.from("oauth_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", data.id).then(() => {});
  return { userId: data.user_id as string, clientName: (data.client_name as string) ?? null };
}

/** For the consent screen: the app's name, and the host it sends the person back to. */
export const describeRedirect = (uri: string) => {
  try {
    return new URL(uri).host;
  } catch {
    return uri;
  }
};
