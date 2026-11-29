import SwiftUI
import WidgetKit

// Where your friends have been: the Explore map, shaded by how many of your
// friends (people you follow who follow you back) have been to each country.

struct FriendsEntry: TimelineEntry {
    let date: Date
    let state: State

    enum State {
        case friends(Payload.Friends, faces: [UIImage?], recent: [UIImage?])
        case signedOut
        case offline
    }
}

struct FriendsProvider: TimelineProvider {
    func placeholder(in context: Context) -> FriendsEntry {
        FriendsEntry(date: Date(), state: .friends(Sample.friends, faces: [], recent: []))
    }

    func getSnapshot(in context: Context, completion: @escaping (FriendsEntry) -> Void) {
        if context.isPreview { return completion(placeholder(in: context)) }
        Task { completion(await entry(for: context)) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<FriendsEntry>) -> Void) {
        Task { completion(Timeline(entries: [await entry(for: context)], policy: .after(Date().addingTimeInterval(3 * 3600)))) }
    }

    private func entry(for context: Context) async -> FriendsEntry {
        switch await Store.load() {
        case .signedOut: return FriendsEntry(date: Date(), state: .signedOut)
        case .offline: return FriendsEntry(date: Date(), state: .offline)
        case .ready(let p):
            var faces: [UIImage?] = []
            var recent: [UIImage?] = []
            if context.family != .systemSmall {
                for f in p.friends.faces.prefix(4) { faces.append(await Store.image(f.avatar, maxPixels: 120)) }
            }
            if context.family == .systemLarge {
                for t in p.friends.recent.prefix(3) { recent.append(await Store.image(t.avatar, maxPixels: 120)) }
            }
            return FriendsEntry(date: Date(), state: .friends(p.friends, faces: faces, recent: recent))
        }
    }
}

struct FriendsWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "ExpandiaXFriends", provider: FriendsProvider()) { entry in
            FriendsView(entry: entry)
        }
        .configurationDisplayName("Friends' travels")
        .description("Where your friends have been, on one map.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
        .contentMarginsDisabled()
    }
}

struct FriendsView: View {
    let entry: FriendsEntry
    @Environment(\.widgetFamily) private var realFamily
    @Environment(\.familyOverride) private var familyOverride
    private var family: WidgetFamily { familyOverride ?? realFamily }

    var body: some View {
        switch entry.state {
        case .friends(let f, let faces, let recent):
            if f.people == 0 {
                FriendsEmpty(link: f.link)
            } else {
                switch family {
                case .systemSmall: FriendsSmall(f: f)
                case .systemLarge: FriendsLarge(f: f, faces: faces, recent: recent)
                default: FriendsMedium(f: f, faces: faces)
                }
            }
        case .signedOut:
            Prompt(eyebrow: "Friends' travels", title: "Sign in to see where\nyour friends have been", line: "Open ExpandiaX", link: nil)
        case .offline:
            Prompt(eyebrow: "Friends' travels", title: "Their map\nis on its way", line: "Waiting for a connection", link: nil)
        }
    }
}

private extension Payload.Friends {
    var counts: [String: Int] { Dictionary(codes.map { ($0.code, $0.n) }, uniquingKeysWith: max) }
    var countriesWord: String { countries == 1 ? "country" : "countries" }
    /// Where on the map most of them have been.
    var focus: CGPoint { Atlas.shared.facing(codes.prefix(12).map(\.code), fallback: CGPoint(x: 10, y: 35)) }
}

/// The deep night the map sits on.
private func night() -> some View {
    ZStack {
        LinearGradient(colors: [Color(hex: 0x1C0A24), Color(hex: 0x10051A)], startPoint: .top, endPoint: .bottom)
        RadialGradient(colors: [X.violet.opacity(0.55), .clear], center: .init(x: 0.5, y: 0.35), startRadius: 0, endRadius: 260)
    }
}

/// Small: their count over a close-up of where they've been.
private struct FriendsSmall: View {
    let f: Payload.Friends

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            // looking a little south of where they've been, so their countries sit above the number
            FriendsMapView(counts: f.counts, zoom: 2.2, focus: CGPoint(x: f.focus.x, y: f.focus.y - 14))
            LinearGradient(stops: [.init(color: .clear, location: 0.3), .init(color: Color(hex: 0x10051A).opacity(0.94), location: 0.85)], startPoint: .top, endPoint: .bottom)
            VStack(alignment: .leading, spacing: 1) {
                GlowNumber(value: "\(f.countries)", size: 34)
                Text("\(f.countriesWord) your\nfriends have been to")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(.white.opacity(0.8))
                    .lineLimit(2)
            }
            .padding(13)
        }
        .panel { night() }
        .opens(f.link)
    }
}

/// Medium: the map edge to edge, faces and the count under it.
private struct FriendsMedium: View {
    let f: Payload.Friends
    let faces: [UIImage?]

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            FriendsMapView(counts: f.counts)
                .padding(.top, 10)
            LinearGradient(stops: [
                .init(color: Color(hex: 0x1C0A24).opacity(0.85), location: 0),
                .init(color: .clear, location: 0.24),
                .init(color: .clear, location: 0.4),
                .init(color: Color(hex: 0x10051A).opacity(0.96), location: 0.86),
            ], startPoint: .top, endPoint: .bottom)
            HStack(alignment: .bottom, spacing: 10) {
                Faces(faces: faces, names: f.faces.map(\.name), size: 26)
                VStack(alignment: .leading, spacing: 0) {
                    HStack(alignment: .firstTextBaseline, spacing: 5) {
                        GlowNumber(value: "\(f.countries)", size: 24)
                        Text(f.countriesWord).font(X.serif(14, .medium)).foregroundStyle(.white.opacity(0.92))
                    }
                    Text(f.recent.first.map { "\($0.name) · \([$0.flag, $0.country].compactMap { $0 }.joined(separator: " "))" } ?? "Where your friends have been")
                        .font(.system(size: 11.5, weight: .semibold))
                        .foregroundStyle(.white.opacity(0.7))
                        .lineLimit(1)
                }
                Spacer(minLength: 0)
            }
            .padding(14)
        }
        .overlay(alignment: .topLeading) { Eyebrow(text: "Friends' travels").padding(14) }
        .panel { night() }
        .opens(f.link)
    }
}

/// Large: the map, then who went where lately.
private struct FriendsLarge: View {
    let f: Payload.Friends
    let faces: [UIImage?]
    let recent: [UIImage?]

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Eyebrow(text: "Friends' travels")
                Spacer()
                Mark(size: 16)
            }
            .padding([.horizontal, .top], 16)
            FriendsMapView(counts: f.counts)
                .frame(height: 150)
                .padding(.top, 6)
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                GlowNumber(value: "\(f.countries)", size: 30)
                Text("\(f.countriesWord) between \(f.people == 1 ? "your friend" : "\(f.people) friends")")
                    .font(X.serif(15, .medium)).foregroundStyle(.white.opacity(0.92)).lineLimit(1).minimumScaleFactor(0.8)
            }
            .padding(.horizontal, 16)
            .padding(.top, 4)
            VStack(spacing: 9) {
                ForEach(Array(f.recent.prefix(3).enumerated()), id: \.offset) { i, t in
                    HStack(spacing: 10) {
                        Avatar(image: i < recent.count ? recent[i] : nil, name: t.name, size: 30)
                        VStack(alignment: .leading, spacing: 1) {
                            Text(t.name).font(.system(size: 13, weight: .semibold)).foregroundStyle(.white)
                            Text([t.flag, t.country].compactMap { $0 }.joined(separator: " "))
                                .font(.system(size: 12, weight: .medium)).foregroundStyle(.white.opacity(0.72))
                        }
                        Spacer(minLength: 0)
                        Text(t.when).font(.system(size: 11, weight: .semibold)).foregroundStyle(.white.opacity(0.5))
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 12)
            Spacer(minLength: 0)
        }
        .padding(.bottom, 14)
        .panel { night() }
        .opens(f.link)
    }
}

private struct FriendsEmpty: View {
    let link: String
    var body: some View {
        ZStack(alignment: .bottomLeading) {
            Prompt(eyebrow: "Friends' travels", title: "See where your\nfriends have been", line: "Invite a friend", link: "https://expandiax.com/invite", map: true)
        }
        .opens("https://expandiax.com/invite")
    }
}

// MARK: - Faces

struct Avatar: View {
    let image: UIImage?
    let name: String
    let size: CGFloat

    var body: some View {
        ZStack {
            if let image {
                Image(uiImage: image).resizable().scaledToFill()
            } else {
                LinearGradient(colors: [X.pink, X.orange], startPoint: .topLeading, endPoint: .bottomTrailing)
                Text(String(name.prefix(1)).uppercased())
                    .font(.system(size: size * 0.42, weight: .bold))
                    .foregroundStyle(.white)
            }
        }
        .frame(width: size, height: size)
        .clipShape(Circle())
        .overlay(Circle().strokeBorder(Color(hex: 0x1C0A24), lineWidth: 2))
    }
}

struct Faces: View {
    let faces: [UIImage?]
    let names: [String]
    let size: CGFloat

    var body: some View {
        HStack(spacing: -size * 0.32) {
            ForEach(Array(names.prefix(4).enumerated()), id: \.offset) { i, n in
                Avatar(image: i < faces.count ? faces[i] : nil, name: n, size: size)
                    .zIndex(Double(10 - i))
            }
        }
    }
}
