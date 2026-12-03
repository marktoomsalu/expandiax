import { describe, expect, it } from "vitest";
import { deflateRawSync } from "node:zlib";
import { afterEventDue, categoryFromOsm, categoryFromText, countdownLabel, dateRangeLabel, distanceLabel, mapsPlaceUrl, metresBetween, planName, planPhase, planTowns, tripLength, welcomeDue } from "./core";
import { coordsFromUrl, isMapsUrl, nameFromUrl, parseCsv, placesFromCsv, placesFromFiles, placesFromGeoJson } from "./googleSaved";
import { listingTemplates, plainText, suggestionsFrom } from "./wikivoyage";
import { unzip } from "./unzip";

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
  it("towns", () => expect(planTowns("Naxos, Paros and Athens")).toEqual(["Naxos", "Paros", "Athens"]));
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

describe("categories", () => {
  it("from OpenStreetMap", () => {
    expect(categoryFromOsm("amenity", "cafe")).toBe("cafe");
    expect(categoryFromOsm("natural", "beach")).toBe("beach");
    expect(categoryFromOsm("historic", "ruins")).toBe("sight");
    expect(categoryFromOsm("tourism", "hotel")).toBe("stay");
  });
  it("from a name", () => {
    expect(categoryFromText("Plaka beach")).toBe("beach");
    expect(categoryFromText("Café Sperl")).toBe("cafe");
    expect(categoryFromText("Taverna To Limanaki")).toBe("food");
    expect(categoryFromText("Portara")).toBe("place");
  });
});

describe("Google's export", () => {
  it("reads CSV with quotes and newlines", () => {
    expect(parseCsv('a,b\n"x, y","he said ""hi""\nthere"\n')).toEqual([
      ["a", "b"],
      ["x, y", 'he said "hi"\nthere'],
    ]);
  });
  it("finds coordinates and names in links", () => {
    expect(coordsFromUrl("https://www.google.com/maps/place/Portara/@37.1102,25.3721,17z")).toEqual({ lat: 37.1102, lng: 25.3721 });
    expect(coordsFromUrl("https://www.google.com/maps/place/X/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d37.5!4d25.1")).toEqual({ lat: 37.5, lng: 25.1 });
    expect(coordsFromUrl("https://maps.google.com/?q=48.2,16.37")).toEqual({ lat: 48.2, lng: 16.37 });
    expect(coordsFromUrl("https://www.google.com/maps/place/Caf%C3%A9+Sperl/data=!4m2!3m1!1s0x476d:0x8fd")).toBeNull();
    expect(nameFromUrl("https://www.google.com/maps/place/Caf%C3%A9+Sperl/data=!4m2")).toBe("Café Sperl");
  });
  it("reads a saved list", () => {
    const csv = `Title,Note,URL,Tags,Comment\nCafé Sperl,Best cake,https://www.google.com/maps/place/Caf%C3%A9+Sperl/data=!4m2,,\n,,"https://www.google.com/maps/place/Belvedere/@48.19,16.38,17z",,\n`;
    const list = placesFromCsv(csv, "Vienna");
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ list: "Vienna", name: "Café Sperl", note: "Best cake", lat: null });
    expect(list[1]).toMatchObject({ name: "Belvedere", lat: 48.19, lng: 16.38 });
  });
  it("reads starred places in both shapes", () => {
    const now = JSON.stringify({
      type: "FeatureCollection",
      features: [
        { geometry: { type: "Point", coordinates: [25.37, 37.11] }, properties: { google_maps_url: "https://maps.google.com/?cid=1", location: { name: "Portara", address: "Naxos 843 00, Greece", country_code: "GR" } } },
        { geometry: { type: "Point", coordinates: [0, 0] }, properties: { google_maps_url: "https://maps.google.com/?q=48.2,16.37", location: { address: "Vienna" } } },
      ],
    });
    const old = JSON.stringify({ features: [{ properties: { Title: "Old place", Location: { Address: "Somewhere", "Country Code": "pt", "Geo Coordinates": { Latitude: "38.7", Longitude: "-9.1" } } } }] });
    expect(placesFromGeoJson(now)).toEqual([
      { list: "Starred places", name: "Portara", address: "Naxos 843 00, Greece", note: "", url: "https://maps.google.com/?cid=1", lat: 37.11, lng: 25.37, countryCode: "GR" },
      { list: "Starred places", name: "Vienna", address: "Vienna", note: "", url: "https://maps.google.com/?q=48.2,16.37", lat: 48.2, lng: 16.37, countryCode: null },
    ]);
    expect(placesFromGeoJson(old)[0]).toMatchObject({ name: "Old place", lat: 38.7, lng: -9.1, countryCode: "PT" });
  });
  it("reads a whole export, once each", () => {
    const csv = "Title,Note,URL\nA,,https://maps.google.com/?cid=1\nA,,https://maps.google.com/?cid=1\n";
    const places = placesFromFiles([
      { name: "Takeout/Saved/Want to go.csv", text: csv },
      { name: "Takeout/Maps (your places)/Saved Places.json", text: JSON.stringify({ features: [{ properties: { location: { name: "B", country_code: "GR" } }, geometry: { type: "Point", coordinates: [1, 2] } }] }) },
    ]);
    expect(places.map((p) => `${p.list}:${p.name}`)).toEqual(["Want to go:A", "Starred places:B"]);
  });
});

describe("Wikivoyage listings", () => {
  const text = `==See==
* {{see | name=[[Portara]] | lat=37.11 | long=25.37 | image=Portara Naxos.jpg | content=The huge marble gate of an '''unfinished''' temple.<ref>x</ref> }}
* {{listing | type=eat | name=Taverna Nikos | url=https://nikos.example | content=Fish by the harbour, see {{marker|x}} }}
* {{sleep | name=Hotel X | content=Rooms}}
* {{do | name=Hike Mount Zas}}`;
  it("finds the templates and their fields", () => {
    const t = listingTemplates(text);
    expect(t.map((x) => x.kind)).toEqual(["see", "listing", "sleep", "do"]);
    expect(t[1].fields.url).toBe("https://nikos.example");
  });
  it("cleans the words", () => expect(plainText("The '''big''' [[Temple|temple]] {{x}}<ref>a</ref>")).toBe("The big temple"));
  it("makes suggestions, sleep left out, ones with words first", () => {
    const s = suggestionsFrom(text, "Naxos");
    expect(s.map((x) => [x.name, x.category])).toEqual([
      ["Portara", "sight"],
      ["Taverna Nikos", "food"],
      ["Hike Mount Zas", "activity"],
    ]);
    expect(s[0]).toMatchObject({ lat: 37.11, lng: 25.37, text: "The huge marble gate of an unfinished temple." });
    expect(s[0].image).toContain("Portara_Naxos.jpg");
  });
});

describe("unzip", () => {
  // A zip with one deflated and one stored file, built by hand.
  function zip(files: { name: string; data: Buffer; deflate: boolean }[]) {
    const locals: Buffer[] = [];
    const central: Buffer[] = [];
    let offset = 0;
    for (const f of files) {
      const body = f.deflate ? deflateRawSync(f.data) : f.data;
      const name = Buffer.from(f.name);
      const lh = Buffer.alloc(30);
      lh.writeUInt32LE(0x04034b50, 0);
      lh.writeUInt16LE(f.deflate ? 8 : 0, 8);
      lh.writeUInt32LE(body.length, 18);
      lh.writeUInt32LE(f.data.length, 22);
      lh.writeUInt16LE(name.length, 26);
      const ch = Buffer.alloc(46);
      ch.writeUInt32LE(0x02014b50, 0);
      ch.writeUInt16LE(f.deflate ? 8 : 0, 10);
      ch.writeUInt32LE(body.length, 20);
      ch.writeUInt32LE(f.data.length, 24);
      ch.writeUInt16LE(name.length, 28);
      ch.writeUInt32LE(offset, 42);
      locals.push(lh, name, body);
      central.push(ch, name);
      offset += 30 + name.length + body.length;
    }
    const cd = Buffer.concat(central);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(files.length, 8);
    end.writeUInt16LE(files.length, 10);
    end.writeUInt32LE(cd.length, 12);
    end.writeUInt32LE(offset, 16);
    return Buffer.concat([...locals, cd, end]);
  }
  it("reads stored and deflated files", () => {
    const z = zip([
      { name: "Saved/A.csv", data: Buffer.from("Title,URL\nX,https://a\n"), deflate: true },
      { name: "readme.html", data: Buffer.from("<p>hi</p>"), deflate: false },
    ]);
    const files = unzip(z);
    expect(files.map((f) => [f.name, f.data.toString()])).toEqual([
      ["Saved/A.csv", "Title,URL\nX,https://a\n"],
      ["readme.html", "<p>hi</p>"],
    ]);
    expect(unzip(z, (n) => n.endsWith(".csv"))).toHaveLength(1);
  });
  it("says when it isn't a zip", () => expect(() => unzip(Buffer.from("nope, not a zip at all, just some words here"))).toThrow("not_a_zip"));
});

describe("saved lists keep only Google Maps places", () => {
  it("leaves out saved web pages", () => {
    const csv = `Title,Note,URL,Tags,Comment
Café Sperl,,https://www.google.com/maps/place/Caf%C3%A9+Sperl/data=!4m2!3m1!1s0x0:0x1,,
A recipe,,https://example.com/recipe,,
Figlmüller,,https://maps.app.goo.gl/abc123,,`;
    expect(placesFromCsv(csv, "Vienna").map((p) => p.name)).toEqual(["Café Sperl", "Figlmüller"]);
  });
  it("knows Maps links", () => {
    expect(isMapsUrl("https://www.google.at/maps/place/x")).toBe(true);
    expect(isMapsUrl("https://maps.google.com/?cid=1")).toBe(true);
    expect(isMapsUrl("https://www.google.com/search?q=x")).toBe(false);
  });
});

describe("planning trips and events", () => {
  const base = { kind: "trip" as const, title: "", stops: [], places: "" };
  const names = (code: string) => ({ GR: "Greece" })[code];
  it("names a trip by its stops, or its country", () => {
    expect(planName({ ...base, stops: [{ name: "Naxos", place_id: null, lat: null, lng: null, country_code: "GR", scale: "area" }] }, names, "GR")).toBe("Naxos");
    expect(planName({ ...base, places: "Naxos, Paros" }, names, "GR")).toBe("Naxos and Paros");
    expect(planName({ ...base, stops: [{ name: "Greece", place_id: null, lat: null, lng: null, country_code: "GR", scale: "country" }] }, names, "GR")).toBe("Greece");
    expect(planName({ ...base, places: "A, B, C, D" }, names, "GR")).toBe("A, B and 2 more");
  });
  it("names an event by its title", () => expect(planName({ ...base, kind: "event", title: "Velvet Coast" }, names, null)).toBe("Velvet Coast"));
  it("measures distances", () => {
    expect(metresBetween({ lat: 59.437, lng: 24.7536 }, { lat: 59.437, lng: 24.7536 })).toBe(0);
    expect(distanceLabel(380)).toBe("400 m");
    expect(distanceLabel(1240)).toBe("1.2 km");
  });
  it("links to Google Maps places", () => expect(mapsPlaceUrl("Café Sperl", "ChIJ123")).toBe("https://www.google.com/maps/search/?api=1&query=Caf%C3%A9%20Sperl&query_place_id=ChIJ123"));
});
