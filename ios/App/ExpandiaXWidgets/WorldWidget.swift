import SwiftUI
import WidgetKit

// Your world: a glowing globe with every country you've been to lit,
// and how much of the world that is. Also on the Lock Screen.

struct WorldEntry: TimelineEntry {
    let date: Date
    let state: State

    enum State {
        case world(Payload.World)
        case signedOut
        case offline
    }
}

struct WorldProvider: TimelineProvider {
    func placeholder(in context: Context) -> WorldEntry { WorldEntry(date: Date(), state: .world(Sample.world)) }

    func getSnapshot(in context: Context, completion: @escaping (WorldEntry) -> Void) {
        if context.isPreview { return completion(placeholder(in: context)) }
        Task { completion(await entry()) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<WorldEntry>) -> Void) {
        Task { completion(Timeline(entries: [await entry()], policy: .after(Date().addingTimeInterval(6 * 3600)))) }
    }

    private func entry() async -> WorldEntry {
        switch await Store.load() {
        case .ready(let p): return WorldEntry(date: Date(), state: .world(p.world))
        case .signedOut: return WorldEntry(date: Date(), state: .signedOut)
        case .offline: return WorldEntry(date: Date(), state: .offline)
        }
    }
}

struct WorldWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "ExpandiaXWorld", provider: WorldProvider()) { entry in
            WorldView(entry: entry)
        }
        .configurationDisplayName("Your world")
        .description("Every country you've been to, lit up on your globe.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryCircular, .accessoryRectangular])
        .contentMarginsDisabled()
    }
}

struct WorldView: View {
    let entry: WorldEntry
    @Environment(\.widgetFamily) private var realFamily
    @Environment(\.familyOverride) private var familyOverride
    private var family: WidgetFamily { familyOverride ?? realFamily }

    var body: some View {
        switch entry.state {
        case .world(let w):
            switch family {
            case .accessoryCircular: WorldCircular(w: w)
            case .accessoryRectangular: WorldRectangular(w: w)
            case .systemSmall: WorldSmall(w: w)
            case .systemLarge: WorldLarge(w: w)
            default: WorldMedium(w: w)
            }
        case .signedOut:
            if family.isAccessory { AccessoryNote(text: "Sign in") } else {
                Prompt(eyebrow: "Your world", title: "Sign in to light\nup your globe", line: "Open ExpandiaX", link: nil)
            }
        case .offline:
            if family.isAccessory { AccessoryNote(text: "ExpandiaX") } else {
                Prompt(eyebrow: "Your world", title: "Your globe\nis on its way", line: "Waiting for a connection", link: nil)
            }
        }
    }
}

extension WidgetFamily {
    var isAccessory: Bool { self == .accessoryCircular || self == .accessoryRectangular || self == .accessoryInline }
}

private extension Payload.World {
    var facing: CGPoint {
        let home = home.flatMap { Atlas.shared.center($0) }
        return codes.isEmpty ? (home ?? CGPoint(x: 15, y: 35)) : Atlas.shared.facing(codes)
    }
    var lit: Set<String> { Set(codes) }
    var percentText: String {
        percent >= 10 || percent == percent.rounded() ? "\(Int(percent.rounded()))%" : String(format: "%.1f%%", percent)
    }
    var countriesWord: String { countries == 1 ? "country" : "countries" }
}

/// Small: the globe rising from the corner, the number above it.
private struct WorldSmall: View {
    let w: Payload.World

    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .topLeading) {
                GlobeView(lit: w.lit, facing: w.facing)
                    .frame(width: geo.size.width * 1.18, height: geo.size.width * 1.18)
                    .position(x: geo.size.width * 0.7, y: geo.size.height * 1.0)
                VStack(alignment: .leading, spacing: 1) {
                    Eyebrow(text: "Your world")
                        .padding(.bottom, 3)
                    GlowNumber(value: "\(w.countries)", size: 38)
                    Text(w.countriesWord)
                        .font(.system(size: 11.5, weight: .semibold))
                        .foregroundStyle(.white.opacity(0.85))
                }
                .shadow(color: X.night.opacity(0.7), radius: 6)
                .padding(13)
            }
        }
        .panel { X.room(focus: .init(x: 0.7, y: 0.95)) }
        .opens(w.link)
    }
}

/// Medium: the numbers on the left, a big globe leaning in from the right.
private struct WorldMedium: View {
    let w: Payload.World

    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                GlobeView(lit: w.lit, facing: w.facing)
                    .frame(width: geo.size.height * 1.3, height: geo.size.height * 1.3)
                    .position(x: geo.size.width - geo.size.height * 0.42, y: geo.size.height * 0.6)
                VStack(alignment: .leading, spacing: 0) {
                    Eyebrow(text: "Your world")
                    Spacer(minLength: 0)
                    HStack(alignment: .firstTextBaseline, spacing: 6) {
                        GlowNumber(value: "\(w.countries)", size: 46)
                        Text(w.countriesWord)
                            .font(X.serif(16, .medium))
                            .foregroundStyle(.white.opacity(0.9))
                    }
                    Text("\(w.percentText) of the world")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(.white.opacity(0.72))
                        .padding(.bottom, 9)
                    HStack(spacing: 6) {
                        Chip(value: w.trips, word: w.trips == 1 ? "trip" : "trips")
                        if w.events > 0 { Chip(value: w.events, word: w.events == 1 ? "event" : "events") }
                        else { Chip(value: w.continents, word: w.continents == 1 ? "continent" : "continents") }
                    }
                }
                .padding(16)
                .frame(maxWidth: geo.size.width * 0.58, alignment: .leading)
            }
        }
        .panel { X.room(focus: .init(x: 0.85, y: 0.65)) }
        .opens(w.link)
    }
}

/// Large: the globe in full, and the story under it.
private struct WorldLarge: View {
    let w: Payload.World

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Eyebrow(text: "Your world")
                Spacer()
                Mark(size: 16)
            }
            GlobeView(lit: w.lit, facing: w.facing)
                .padding(.horizontal, 22)
                .padding(.vertical, 8)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            HStack(alignment: .lastTextBaseline) {
                VStack(alignment: .leading, spacing: 0) {
                    GlowNumber(value: "\(w.countries)", size: 40)
                    Text(w.countriesWord).font(.system(size: 11.5, weight: .semibold)).foregroundStyle(.white.opacity(0.75))
                }
                Spacer()
                Stat(value: "\(w.trips)", word: w.trips == 1 ? "trip" : "trips")
                Spacer()
                Stat(value: w.percentText, word: "of the world")
            }
            if let latest = w.latest {
                Divider().overlay(.white.opacity(0.12)).padding(.vertical, 9)
                HStack(spacing: 6) {
                    Text("Latest").font(.system(size: 11, weight: .semibold)).foregroundStyle(.white.opacity(0.55))
                    Text([latest.flag, latest.name].compactMap { $0 }.joined(separator: " "))
                        .font(.system(size: 12.5, weight: .semibold)).foregroundStyle(.white.opacity(0.92)).lineLimit(1)
                }
            }
        }
        .padding(16)
        .panel { X.room(focus: .init(x: 0.5, y: 0.42)) }
        .opens(w.link)
    }
}

private struct Chip: View {
    let value: Int
    let word: String
    var body: some View {
        HStack(spacing: 3) {
            Text("\(value)").font(.system(size: 11.5, weight: .bold)).foregroundStyle(.white)
            Text(word).font(.system(size: 11, weight: .medium)).foregroundStyle(.white.opacity(0.72))
        }
        .lineLimit(1)
        .padding(.horizontal, 8).padding(.vertical, 4)
        .background(Capsule().fill(.white.opacity(0.09)))
        .overlay(Capsule().strokeBorder(.white.opacity(0.12), lineWidth: 0.5))
    }
}

private struct Stat: View {
    let value: String
    let word: String
    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(value).font(X.serif(22)).foregroundStyle(.white)
            Text(word).font(.system(size: 11, weight: .semibold)).foregroundStyle(.white.opacity(0.6))
        }
    }
}

// MARK: - Lock Screen

/// A ring of how much of the world you've seen, the count inside.
private struct WorldCircular: View {
    let w: Payload.World
    var body: some View {
        Gauge(value: min(1, max(0.02, w.percent / 100))) {
            Text("World")
        } currentValueLabel: {
            Text("\(w.countries)").font(X.serif(17))
        }
        .gaugeStyle(.accessoryCircularCapacity)
        .panel { AccessoryWidgetBackground() }
        .opens(w.link)
    }
}

private struct WorldRectangular: View {
    let w: Payload.World
    var body: some View {
        HStack(spacing: 8) {
            GlobeView(lit: w.lit, facing: w.facing, glow: false)
                .frame(width: 44, height: 44)
            VStack(alignment: .leading, spacing: 0) {
                Text("\(w.countries) \(w.countriesWord)").font(.system(size: 15, weight: .semibold)).widgetAccentable()
                Text("\(w.percentText) of the world").font(.system(size: 12)).opacity(0.8)
            }
            Spacer(minLength: 0)
        }
        .panel { Color.clear }
        .opens(w.link)
    }
}

struct AccessoryNote: View {
    let text: String
    var body: some View {
        Text(text).font(.system(size: 12, weight: .semibold))
            .panel { AccessoryWidgetBackground() }
    }
}
