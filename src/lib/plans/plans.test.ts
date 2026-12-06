import { describe, expect, it } from "vitest";
import { afterEventDue, countdownLabel, dateRangeLabel, planPhase, tripLength, upcomingHref, welcomeDue } from "./core";

describe("plan dates", () => {
  const p = { start_date: "2027-06-12", end_date: "2027-06-19" };
  it("phases and lengths", () => {
    expect(tripLength(p)).toBe(8);
    expect(planPhase(p, "2027-06-11")).toBe("upcoming");
    expect(planPhase(p, "2027-06-19")).toBe("now");
    expect(planPhase(p, "2027-06-20")).toBe("over");
  });
  it("countdown", () => {
    expect(countdownLabel(p, "2027-06-11")).toBe("Tomorrow");
    expect(countdownLabel(p, "2027-06-02")).toBe("In 10 days");
    expect(countdownLabel(p, "2027-05-01")).toBe("In 6 weeks");
    expect(countdownLabel(p, "2027-01-01")).toBe("In 5 months");
    expect(countdownLabel(p, "2027-06-14")).toBe("Day 3 of 8");
    expect(countdownLabel(p, "2027-06-20")).toBe("Back since yesterday");
  });
  it("date ranges", () => {
    expect(dateRangeLabel("2027-06-12", "2027-06-19")).toBe("12–19 Jun 2027");
    expect(dateRangeLabel("2027-06-28", "2027-07-03")).toBe("28 Jun – 3 Jul 2027");
    expect(dateRangeLabel("2027-12-30", "2028-01-04")).toBe("30 Dec 2027 – 4 Jan 2028");
  });
});

describe("reminders", () => {
  const plan = { end_date: "2027-06-19", welcome_sent_at: null, became_visit_id: null };
  it("welcome home the next morning, in their time zone", () => {
    expect(welcomeDue(plan, "Europe/Tallinn", new Date("2027-06-20T08:00:00Z"))).toBe(true); // 11:00 in Tallinn
    expect(welcomeDue(plan, "Europe/Tallinn", new Date("2027-06-20T05:00:00Z"))).toBe(false); // 8:00
    expect(welcomeDue(plan, "Europe/Tallinn", new Date("2027-06-19T12:00:00Z"))).toBe(false); // still there
    expect(welcomeDue({ ...plan, welcome_sent_at: "x" }, "UTC", new Date("2027-06-20T12:00:00Z"))).toBe(false);
    expect(welcomeDue(plan, "UTC", new Date("2027-06-30T12:00:00Z"))).toBe(false); // too late
  });
  it("after an event, only if going", () => {
    const e = { event_date: "2027-03-14", going: true, after_nudged_at: null };
    expect(afterEventDue(e, "UTC", new Date("2027-03-15T11:00:00Z"))).toBe(true);
    expect(afterEventDue({ ...e, going: false }, "UTC", new Date("2027-03-15T11:00:00Z"))).toBe(false);
  });
});

describe("event pages", () => {
  it("carry the listing in the link", () => {
    const href = upcomingHref({ key: "tm-1", name: "Velvet Coast", date: "2027-03-14", venue: "Arena", city: "Tallinn", countryCode: "EE", category: "music", url: null, image: null });
    expect(href.startsWith("/upcoming/tm-1?")).toBe(true);
    expect(new URLSearchParams(href.split("?")[1]).get("n")).toBe("Velvet Coast");
  });
});
