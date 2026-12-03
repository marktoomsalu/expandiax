import { NextRequest, NextResponse } from "next/server";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { plansOn } from "@/lib/plans/release";
import { listsForCountry } from "@/lib/plans/importPlaces";
import { planTowns } from "@/lib/plans/core";
import { countryByCode } from "@/lib/countries";

export const maxDuration = 60;

// Someone's Google Maps lists, each with its places in this trip's country.
export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const user = await getAuthUser();
  if (!user || !(await plansOn())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data: plan } = await createClient().from("trip_plans").select("country_code, places").eq("id", params.id).maybeSingle();
  if (!plan) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const code = plan.country_code as string;
  const hints = [countryByCode(code)?.name ?? "", ...planTowns(plan.places as string)];
  return NextResponse.json(await listsForCountry(createAdminClient(), user.id, code, hints));
}
