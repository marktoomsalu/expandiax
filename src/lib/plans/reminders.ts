import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { countryByCode } from "@/lib/countries";
import { PRIORITY } from "@/lib/pushPolicy";
import { logPush, sendToDevices, textsFor, type Device } from "@/lib/pushDelivery";
import { fillTemplate } from "@/lib/pushTexts";
import { afterEventDue, planName, todayIn, welcomeDue, type TripPlan } from "./core";

// Before you go's two reminders, each sent once, in the person's morning,
// to those who allow reminders:
//  - "Welcome home from Greece": the day after a planned trip ends, so its
//    photos are added while it's fresh (opens the plan, which turns into
//    the trip).
//  - "Velvet Coast was yesterday": the day after an event they said they
//    were going to (opens its page, with "add it to your events").

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

export async function sendBeforeYouGo(admin: SupabaseClient, now = new Date()): Promise<number> {
  const [plansRes, goingRes] = await Promise.all([
    admin
      .from("trip_plans")
      .select("id, user_id, kind, title, stops, places, event_key, country_code, end_date, welcome_sent_at, became_visit_id")
      .is("welcome_sent_at", null)
      .is("became_visit_id", null)
      .gte("end_date", iso(now.getTime() - 6 * DAY))
      .lte("end_date", iso(now.getTime()))
      .limit(500),
    admin
      .from("event_interest")
      .select("user_id, event_key, name, event_date, going, after_nudged_at")
      .eq("going", true)
      .is("after_nudged_at", null)
      .gte("event_date", iso(now.getTime() - 4 * DAY))
      .lte("event_date", iso(now.getTime()))
      .limit(500),
  ]);
  const plans = plansRes.data ?? [];
  const going = goingRes.data ?? [];
  if (!plans.length && !going.length) return 0;

  const people = [...new Set([...plans.map((p) => p.user_id as string), ...going.map((g) => g.user_id as string)])];
  const [{ data: allow }, { data: tokens }] = await Promise.all([
    admin.from("profiles").select("id").in("id", people).eq("push_reminders", true),
    admin.from("device_tokens").select("user_id, token, platform, timezone").in("user_id", people),
  ]);
  const allowed = new Set((allow ?? []).map((p) => p.id as string));
  const devices = new Map<string, Device[]>();
  for (const t of (tokens ?? []) as (Device & { user_id: string })[]) devices.set(t.user_id, [...(devices.get(t.user_id) ?? []), t]);
  const texts = await textsFor(admin, ["plan_welcome", "event_after"]);
  const sentTo = new Set<string>();
  let sent = 0;

  async function send(userId: string, kind: "plan_welcome" | "event_after", values: Record<string, string>, link: string, target: string) {
    const words = texts[kind];
    const ds = devices.get(userId);
    if (!words || !ds?.length || sentTo.has(userId)) return false;
    sentTo.add(userId); // one of these a day each, at most
    const title = fillTemplate(words.title, values).trim();
    const body = fillTemplate(words.body, values);
    const logId = await logPush(admin, { user_id: userId, kind, priority: PRIORITY.reminder, target, outcome: "sent", title, body });
    const r = await sendToDevices(admin, ds, { title, body, group: kind, mode: "alert", data: { kind, link, ...(logId ? { logId } : {}) } }).catch(() => ({ delivered: 0 }));
    if (!r.delivered && logId) await admin.from("push_log").update({ outcome: "skipped", reason: "not_delivered" }).eq("id", logId);
    sent += r.delivered ? 1 : 0;
    return true;
  }

  for (const p of plans) {
    const userId = p.user_id as string;
    const tz = devices.get(userId)?.[0]?.timezone ?? null;
    const plan = { end_date: p.end_date as string, welcome_sent_at: null, became_visit_id: null };
    // Too late to say welcome home (or nobody to tell): stop checking it.
    if (todayIn(tz, now) > iso(Date.parse(`${plan.end_date}T00:00:00Z`) + 5 * DAY) || !allowed.has(userId)) {
      await admin.from("trip_plans").update({ welcome_sent_at: now.toISOString() }).eq("id", p.id);
      continue;
    }
    // A listed event's plan: "going" already brings its own reminder.
    if (p.kind === "event" && p.event_key) {
      await admin.from("trip_plans").update({ welcome_sent_at: now.toISOString() }).eq("id", p.id);
      continue;
    }
    if (!welcomeDue(plan, tz, now)) continue;
    const c = countryByCode(p.country_code as string);
    const sentNow =
      p.kind === "event"
        ? await send(userId, "event_after", { title: (p.title as string) || "Your event" }, `/plans/${p.id}`, `plan:${p.id}`)
        : await send(userId, "plan_welcome", { place: planName(p as unknown as TripPlan, (code) => countryByCode(code)?.name, p.country_code as string | null), flag: c?.flag ?? "" }, `/plans/${p.id}`, `plan:${p.id}`);
    if (sentNow) {
      await admin.from("trip_plans").update({ welcome_sent_at: now.toISOString() }).eq("id", p.id);
    }
  }

  for (const g of going) {
    const userId = g.user_id as string;
    const tz = devices.get(userId)?.[0]?.timezone ?? null;
    const e = { event_date: g.event_date as string, going: true, after_nudged_at: null };
    if (!allowed.has(userId) || todayIn(tz, now) > iso(Date.parse(`${e.event_date}T00:00:00Z`) + 3 * DAY)) {
      await admin.from("event_interest").update({ after_nudged_at: now.toISOString() }).eq("user_id", userId).eq("event_key", g.event_key);
      continue;
    }
    if (!afterEventDue(e, tz, now)) continue;
    const key = g.event_key as string;
    if (await send(userId, "event_after", { title: g.name as string }, `/upcoming/${encodeURIComponent(key)}`, `upcoming:${key}`)) {
      await admin.from("event_interest").update({ after_nudged_at: now.toISOString() }).eq("user_id", userId).eq("event_key", key);
    }
  }
  return sent;
}
