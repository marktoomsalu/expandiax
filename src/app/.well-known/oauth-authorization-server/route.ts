import { authorizationServer, CORS, json } from "@/lib/oauthMeta";

// ExpandiaX's OAuth server, described for ChatGPT and Claude (RFC 8414).
export const dynamic = "force-static";
export const GET = () => json(authorizationServer(), { headers: { "Cache-Control": "public, max-age=3600" } });
export const OPTIONS = () => new Response(null, { status: 204, headers: CORS });
