import SwiftUI
import WidgetKit

// Your year in numbers (medium): this year's countries, trips and memories,
// and every country of the year as a flag pin on the map.

struct YearEntry: TimelineEntry {
    let date: Date
    let state: State

    enum State {
        case year(Payload.Year)
        case signedOut
        case offline
    }
}

struct YearProvider: TimelineProvider {
    func placeholder(in context: Context) -> YearEntry { YearEntry(date: Date(), state: .year(Sample.year)) }

    func getSnapshot(in context: Context, completion: @escaping (YearEntry) -> Void) {
        if context.isPreview { return completion(placeholder(in: context)) }
        Task { completion(await entry()) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<YearEntry>) -> Void) {
        Task { completion(Timeline(entries: [await entry()], policy: .after(Date().addingTimeInterval(4 * 3600)))) }
    }

    private func entry() async -> YearEntry {
        switch await Store.load() {
        case .ready(let p): return YearEntry(date: Date(), state: .year(p.year))
        case .signedOut: return YearEntry(date: Date(), state: .signedOut)
        case .offline: return YearEntry(date: Date(), state: .offline)
        }
    }
}

struct YearWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "ExpandiaXYear", provider: YearProvider()) { entry in
            YearView(entry: entry)
        }
        .configurationDisplayName("Your year in numbers")
        .description("This year's countries, trips and memories, with a pin for every country.")
        .supportedFamilies([.systemMedium])
        .contentMarginsDisabled()
    }
}

struct YearView: View {
    let entry: YearEntry

    var body: some View {
        switch entry.state {
        case .year(let y): YearCard(y: y)
        case .signedOut: Prompt(eyebrow: "Your year in numbers", title: "Sign in to see\nyour year", line: "Open ExpandiaX", link: nil)
        case .offline: Prompt(eyebrow: "Your year in numbers", title: "Your year\nis on its way", line: "Waiting for a connection", link: nil)
        }
    }
}

private struct YearCard: View {
    let y: Payload.Year

    var body: some View {
        GeometryReader { geo in
            let mapWidth = geo.size.width * 0.66
            let area = CGSize(width: mapWidth, height: geo.size.height)
            let map = Self.frame(for: y.countries, in: area)
            ZStack(alignment: .topLeading) {
                // the map, on the right, fading in from the numbers
                ZStack(alignment: .topLeading) {
                    LandLayer(map: map, fills: Dictionary(y.countries.map { ($0.code, X.pink.opacity(0.55)) }, uniquingKeysWith: { a, _ in a }), land: .white.opacity(0.1))
                    PinLayer(map: map, countries: y.countries, size: area)
                }
                .frame(width: mapWidth, height: geo.size.height)
                .clipped()
                .mask(LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .black, location: 0.3)], startPoint: .leading, endPoint: .trailing))
                .offset(x: geo.size.width - mapWidth)

                VStack(alignment: .leading, spacing: 0) {
                    Eyebrow(text: "Your \(String(y.year))")
                        .padding(.bottom, 8)
                    Number(value: y.countries.count, word: y.countries.count == 1 ? "country" : "countries")
                    Number(value: y.trips, word: y.trips == 1 ? "trip" : "trips")
                    Number(value: y.memories, word: y.memories == 1 ? "memory" : "memories")
                    Spacer(minLength: 0)
                }
                .padding(16)
                .shadow(color: X.night.opacity(0.8), radius: 8)

                if y.countries.isEmpty {
                    Text("Your first trip of \(String(y.year))\nputs a pin here")
                        .font(X.serif(13, .medium))
                        .multilineTextAlignment(.center)
                        .foregroundStyle(.white.opacity(0.8))
                        .frame(width: mapWidth)
                        .position(x: geo.size.width - mapWidth / 2, y: geo.size.height / 2)
                }
            }
        }
        .panel { X.room(focus: .init(x: 0.75, y: 0.45)) }
        .opens(y.link)
    }

    /// Zoomed so every pin of the year fits, with room above each for the pin itself.
    static func frame(for countries: [Payload.Year.Country], in size: CGSize) -> FlatMap {
        let pts = countries.compactMap { Atlas.shared.center($0.code) }.map(FlatMap.unit)
        guard !pts.isEmpty else { return FlatMap.fitted(size) }
        let base = FlatMap.fitted(size)
        let w0 = base.rect.width, h0 = base.rect.height
        let minX = pts.map(\.x).min()!, maxX = pts.map(\.x).max()!
        let minY = pts.map(\.y).min()!, maxY = pts.map(\.y).max()!
        // room round the edge for the flags, and clear of the fade on the left
        let padLeft = size.width * 0.3 + 12, padRight: CGFloat = 16, padTop: CGFloat = 20, padBottom: CGFloat = 20
        let zx = (size.width - padLeft - padRight) / max((maxX - minX) * w0, 1)
        let zy = (size.height - padTop - padBottom) / max((maxY - minY) * h0, 1)
        let zoom = min(5, max(1, min(zx, zy)))
        // the pins' middle sits in the middle of the clear part, not of the whole map
        let focus = CGPoint(x: (minX + maxX) / 2 - (padLeft - padRight) / 2 / (w0 * zoom), y: (minY + maxY) / 2)
        return FlatMap.fitted(size, zoom: zoom, focus: focus)
    }
}

private struct Number: View {
    let value: Int
    let word: String

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
            GlowNumber(value: "\(value)", size: 27)
            Text(word)
                .font(.system(size: 12.5, weight: .semibold))
                .foregroundStyle(.white.opacity(0.82))
        }
        .lineLimit(1)
        .frame(height: 33, alignment: .leading)
    }
}
