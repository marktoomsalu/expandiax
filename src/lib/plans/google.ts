import "server-only";
import { adminId } from "@/lib/adminAuth";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Google Maps places through Google's Data Portability API: with the
// person's permission, a one-time copy of their Starred places and saved
// lists. Google's own consent screen says what's shared; the copy is an
// archive Google prepares (minutes, sometimes longer), which we read once,
// keep only the places from, and then end the access (authorization:reset).
//
// Needs GOOGLE_PORTABILITY_CLIENT_ID / _SECRET (a Google Cloud OAuth client
// with the Data Portability API on and these scopes; until Google has
// verified the app, only its test users can connect).

export const PORTABILITY_RESOURCES = ["maps.starred_places", "saved.collections"] as const;
const SCOPES = PORTABILITY_RESOURCES.map((r) => `https://www.googleapis.com/auth/dataportability.${r}`);
const API = "https://dataportability.googleapis.com/v1";
export const CALLBACK_PATH = "/api/google/callback";

export function portabilityConfigured(): boolean {
  return !!(process.env.GOOGLE_PORTABILITY_CLIENT_ID && process.env.GOOGLE_PORTABILITY_CLIENT_SECRET);
}

/**
 * Whether this person may use "Connect Google Maps". Until Google has
 * verified the app (then set GOOGLE_PORTABILITY_VERIFIED=1), only test
 * users can get through Google's consent screen, so the button shows
 * for admins only; everyone else uses a Takeout file or a link.
 */
export async function canConnect(): Promise<boolean> {
  if (!portabilityConfigured()) return false;
  if (process.env.GOOGLE_PORTABILITY_VERIFIED === "1") return true;
  return !!(await adminId());
}

const secret = (purpose: string) => createHash("sha256").update(`${process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""}|${purpose}`).digest();

/** What the round trip through Google carries: who, which plan to come back to, and whether it's the app. */
export type ConnectState = { u: string; plan: string | null; app: boolean; exp: number };

export function signState(s: Omit<ConnectState, "exp">, ttlSeconds = 15 * 60): string {
  const body = Buffer.from(JSON.stringify({ ...s, exp: Math.floor(Date.now() / 1000) + ttlSeconds })).toString("base64url");
  const mac = createHmac("sha256", secret("google-state")).update(body).digest("base64url");
  return `${body}.${mac}`;
}

export function readState(token: string | null): ConnectState | null {
  if (!token) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const want = createHmac("sha256", secret("google-state")).update(body).digest();
  const got = Buffer.from(mac, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString()) as ConnectState;
    return s.exp > Date.now() / 1000 ? s : null;
  } catch {
    return null;
  }
}

/** A refresh token, encrypted at rest (AES-256-GCM). */
export function sealToken(token: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", secret("google-token"), iv);
  const enc = Buffer.concat([c.update(token, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64url")).join(".");
}

export function openToken(sealed: string): string | null {
  try {
    const [iv, tag, enc] = sealed.split(".").map((s) => Buffer.from(s, "base64url"));
    const d = createDecipheriv("aes-256-gcm", secret("google-token"), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export function consentUrl(origin: string, state: string): string {
  const qs = new URLSearchParams({
    client_id: process.env.GOOGLE_PORTABILITY_CLIENT_ID!,
    redirect_uri: `${origin}${CALLBACK_PATH}`,
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "false",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${qs}`;
}

type Tokens = { access_token: string; refresh_token?: string; scope?: string };

async function tokenRequest(params: Record<string, string>): Promise<Tokens> {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_PORTABILITY_CLIENT_ID!, client_secret: process.env.GOOGLE_PORTABILITY_CLIENT_SECRET!, ...params }),
    cache: "no-store",
  });
  // Google's own reason (no secrets in it), for the logs.
  if (!r.ok) throw new Error(`google_token_${r.status} ${(await r.text().catch(() => "")).slice(0, 300)}`);
  return (await r.json()) as Tokens;
}

export const exchangeCode = (origin: string, code: string) => tokenRequest({ grant_type: "authorization_code", code, redirect_uri: `${origin}${CALLBACK_PATH}` });
export const refreshAccess = (refreshToken: string) => tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken });

async function api<T>(accessToken: string, path: string, method: "GET" | "POST", body?: unknown): Promise<T> {
  const r = await fetch(`${API}/${path}`, {
    method,
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`portability_${r.status} ${(await r.text().catch(() => "")).slice(0, 300)}`);
  return (await r.json().catch(() => ({}))) as T;
}

/** Starts the one-time copy; Google prepares it in the background. */
export async function startArchive(accessToken: string, granted: string | undefined): Promise<string> {
  // Only what the person agreed to on Google's screen (they can untick one).
  const resources = PORTABILITY_RESOURCES.filter((r) => !granted || granted.includes(`dataportability.${r}`));
  const d = await api<{ archiveJobId?: string }>(accessToken, "portabilityArchive:initiate", "POST", { resources });
  if (!d.archiveJobId) throw new Error("portability_no_job");
  return d.archiveJobId;
}

export type ArchiveState = { state: "IN_PROGRESS" | "COMPLETE" | "FAILED" | "CANCELLED" | "STATE_UNSPECIFIED"; urls: string[] };

export async function archiveState(accessToken: string, jobId: string): Promise<ArchiveState> {
  const d = await api<{ state?: ArchiveState["state"]; urls?: string[] }>(accessToken, `archiveJobs/${encodeURIComponent(jobId)}/portabilityArchiveState`, "GET");
  return { state: d.state ?? "STATE_UNSPECIFIED", urls: (d.urls ?? []).filter((u) => /^https:\/\/[^/]*(googleapis|googleusercontent|google)\.com\//.test(u)) };
}

/** Ends ExpandiaX's access once the places are in (they can connect again any time). */
export async function endAccess(accessToken: string): Promise<void> {
  await api(accessToken, "authorization:reset", "POST", {}).catch(() => {});
}
