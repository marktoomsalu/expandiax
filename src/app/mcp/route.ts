import { NextRequest } from "next/server";
import { tokenUser } from "@/lib/oauth";
import { CORS } from "@/lib/oauthMeta";
import { callTool, TOOLS } from "@/lib/mcpTools";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// ExpandiaX's MCP server (Streamable HTTP, stateless, JSON responses): what
// ChatGPT and Claude call once someone connects their ExpandiaX. Every call
// needs an access token from /oauth/token; without one, a 401 points the app
// at the sign-in (RFC 9728), which is how the connection starts.

const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
const INSTRUCTIONS =
  "ExpandiaX is the person's own record of the countries they've been to, their trips, and the concerts, festivals and matches they went to, plus where their friends have been. Use these read-only tools to answer questions about their travels and memories, suggest where to go next from what they and their friends have done, or recap a year. Link to expandiax.com when they want to see or add more.";

type Rpc = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Record<string, unknown> };

const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS, ...headers } });

const unauthorized = () =>
  reply({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Sign in to ExpandiaX to connect." } }, 401, {
    "WWW-Authenticate": 'Bearer resource_metadata="https://expandiax.com/.well-known/oauth-protected-resource", scope="world:read offline_access"',
  });

export async function POST(request: NextRequest) {
  const who = await tokenUser(request.headers.get("authorization"));
  if (!who) return unauthorized();

  const msg = (await request.json().catch(() => null)) as Rpc | null;
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return reply({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
  }
  // Notifications (no id) need no answer.
  if (msg.id === undefined || msg.method.startsWith("notifications/")) return reply(null, 202);
  const ok = (result: unknown) => reply({ jsonrpc: "2.0", id: msg.id, result });
  const fail = (code: number, message: string) => reply({ jsonrpc: "2.0", id: msg.id, error: { code, message } });

  switch (msg.method) {
    case "initialize": {
      const asked = String(msg.params?.protocolVersion ?? "");
      return ok({
        protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "ExpandiaX", title: "ExpandiaX", version: "1.0.0", websiteUrl: "https://expandiax.com" },
        instructions: INSTRUCTIONS,
      });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: TOOLS });
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      if (!TOOLS.some((t) => t.name === name)) return fail(-32602, `Unknown tool: ${name}`);
      try {
        const data = await callTool(who.userId, name, (msg.params?.arguments as Record<string, unknown>) ?? {});
        return ok({ content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data, isError: false });
      } catch (e) {
        return ok({ content: [{ type: "text", text: `That didn't work: ${(e as Error).message}` }], isError: true });
      }
    }
    default:
      return fail(-32601, `Method not found: ${msg.method}`);
  }
}

// No server-sent stream and no sessions: every call stands alone.
export const GET = () => reply({ error: "Use POST" }, 405, { Allow: "POST" });
export const DELETE = () => reply(null, 405, { Allow: "POST" });
export const OPTIONS = () => new Response(null, { status: 204, headers: CORS });
