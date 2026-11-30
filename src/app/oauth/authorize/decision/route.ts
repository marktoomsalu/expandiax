import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/supabase/server";
import { findClient, ISSUER, issueCode, MCP_RESOURCE, redirectAllowed, SCOPES } from "@/lib/oauth";

export const dynamic = "force-dynamic";

/**
 * Allow or Not now, from the consent screen. Everything is checked again
 * here (the form could be edited), then the person goes back to the app with
 * a one-time code, or with access_denied. `iss` says it's ExpandiaX (RFC 9207).
 */
export async function POST(request: NextRequest) {
  const form = await request.formData();
  const get = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : "";
  };
  const user = await getAuthUser();
  if (!user) return NextResponse.redirect(new URL("/sign-in", request.url), 303);

  const client = await findClient(get("client_id"));
  const redirectUri = get("redirect_uri");
  if (!client || !redirectAllowed(redirectUri, client.redirect_uris) || get("code_challenge_method") !== "S256" || !get("code_challenge")) {
    return new NextResponse("This request isn't valid any more. Try connecting again from the app.", { status: 400 });
  }
  const back = new URL(redirectUri);
  if (get("state")) back.searchParams.set("state", get("state"));
  back.searchParams.set("iss", ISSUER);

  if (get("decision") !== "allow") {
    back.searchParams.set("error", "access_denied");
    return NextResponse.redirect(back, 303);
  }
  const scope = get("scope").split(" ").filter((s) => SCOPES.includes(s)).join(" ") || SCOPES[0];
  const code = await issueCode({
    clientId: client.id,
    userId: user.id,
    redirectUri,
    codeChallenge: get("code_challenge"),
    scope,
    resource: get("resource") || MCP_RESOURCE,
  });
  back.searchParams.set("code", code);
  return NextResponse.redirect(back, 303);
}
