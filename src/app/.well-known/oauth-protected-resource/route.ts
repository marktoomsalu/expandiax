import { CORS, json, protectedResource } from "@/lib/oauthMeta";

// Where ChatGPT and Claude learn how to sign in to ExpandiaX's MCP server (RFC 9728).
export const dynamic = "force-static";
export const GET = () => json(protectedResource(), { headers: { "Cache-Control": "public, max-age=3600" } });
export const OPTIONS = () => new Response(null, { status: 204, headers: CORS });
