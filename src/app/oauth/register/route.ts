import { NextRequest } from "next/server";
import { redirectAllowed, registerClient } from "@/lib/oauth";
import { CORS, json } from "@/lib/oauthMeta";

export const dynamic = "force-dynamic";

/** Dynamic Client Registration (RFC 7591): an AI app registers itself as a public client. */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { client_name?: string; redirect_uris?: unknown } | null;
  const uris = Array.isArray(body?.redirect_uris) ? body!.redirect_uris.filter((u): u is string => typeof u === "string").slice(0, 10) : [];
  if (!uris.length || uris.some((u) => !redirectAllowed(u, [u]))) {
    return json({ error: "invalid_redirect_uri", error_description: "Redirect URIs must be https, or a loopback address." }, { status: 400 });
  }
  const name = typeof body?.client_name === "string" ? body.client_name.slice(0, 80) : null;
  const client = await registerClient(name, uris);
  return json(
    {
      client_id: client.id,
      client_name: client.name,
      redirect_uris: client.redirect_uris,
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      client_id_issued_at: Math.floor(Date.now() / 1000),
    },
    { status: 201 }
  );
}

export const OPTIONS = () => new Response(null, { status: 204, headers: CORS });
