import SwiftUI
import WidgetKit

// Where your friends have been (large): the Explore map, every country shaded
// by how many of your friends (you follow each other) have been, with the
// number on it where it fits, the same key, and where most of them have been.

struct FriendsEntry: TimelineEntry {
    let date: Date
    let state: State

    enum State {
        case friends(Payload.Friends)
        case signedOut
        case offline
    }
}

struct FriendsProvider: TimelineProvider {
    func placeholder(in context: Context) -> FriendsEntry { FriendsEntry(date: Date(), state: .friends(Sample.friends)) }

    func getSnapshot(in context: Context, completion: @escaping (FriendsEntry) -> Void) {
        if context.isPreview { return completion(placeholder(in: context)) }
        Task { completion(await entry()) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<FriendsEntry>) -> Void) {
        Task { completion(Timeline(entries: [await entry()], policy: .after(Date().addingTimeInterval(3 * 3600)))) }
    }

    private func entry() async -> FriendsEntry {
        switch await Store.load() {
        case .ready(let p): return FriendsEntry(date: Date(), state: .friends(p.friends))
        case .signedOut: return FriendsEntry(date: Date(), state: .signedOut)
        case .offline: return FriendsEntry(date: Date(), state: .offline)
        }
    }
}

struct FriendsWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "ExpandiaXFriends", provider: FriendsProvider()) { entry in
            FriendsView(entry: entry)
        }
        .configurationDisplayName("Where your friends have been")
        .description("The world map of every country your friends have been to.")
        .supportedFamilies([.systemLarge])
        .contentMarginsDisabled()
    }
}

struct FriendsView: View {
    let entry: FriendsEntry

    var body: some View {
        switch entry.state {
        case .friends(let f):
            if f.people == 0 {
                Prompt(eyebrow: "Where your friends have been", title: "See where your\nfriends have been", line: "Invite a friend", link: "https://expandiax.com/invite", map: true)
            } else {
                FriendsCard(f: f)
            }
        case .signedOut:
            Prompt(eyebrow: "Where your friends have been", title: "Sign in to see where\nyour friends have been", line: "Open ExpandiaX", link: nil, map: true)
        case .offline:
            Prompt(eyebrow: "Where your friends have been", title: "Their map\nis on its way", line: "Waiting for a connection", link: nil, map: true)
        }
    }
}

private struct FriendsCard: View {
    let f: Payload.Friends

    private var counts: [String: Int] { Dictionary(f.codes.map { ($0.code, $0.n) }, uniquingKeysWith: max) }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Eyebrow(text: "Where your friends have been")
                Spacer()
                Mark(size: 16)
            }
            .padding(.horizontal, 16)
            .padding(.top, 16)

            HStack(alignment: .firstTextBaseline, spacing: 6) {
                GlowNumber(value: "\(f.countries)", size: 32)
                Text(f.countries == 1 ? "country" : "countries").font(X.serif(16, .medium)).foregroundStyle(.white.opacity(0.92))
                Text("· \(f.people) \(f.people == 1 ? "friend" : "friends")").font(.system(size: 12.5, weight: .semibold)).foregroundStyle(.white.opacity(0.6))
            }
            .lineLimit(1)
            .padding(.horizontal, 16)
            .padding(.top, 2)

            // the whole world, edge to edge, numbers where they fit
            GeometryReader { geo in
                let map = FlatMap.fitted(geo.size)
                ZStack(alignment: .topLeading) {
                    LandLayer(map: map, fills: counts.mapValues(FriendShade.of))
                    NumberLayer(map: map, counts: counts)
                }
            }
            .aspectRatio(FlatMap.aspect, contentMode: .fit)
            .padding(.top, 6)

            // the key, as on Explore
            HStack(spacing: 10) {
                Text("Friends who've been").font(.system(size: 10.5, weight: .medium)).foregroundStyle(.white.opacity(0.6))
                Spacer(minLength: 0)
                ForEach(FriendShade.legend, id: \.0) { label, color in
                    HStack(spacing: 4) {
                        RoundedRectangle(cornerRadius: 2).fill(color).frame(width: 9, height: 9)
                        Text(label).font(.system(size: 10.5, weight: .semibold)).foregroundStyle(.white.opacity(0.75))
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 6)

            // where most of them have been
            VStack(spacing: 7) {
                let most = max(1, f.top.first?.n ?? 1)
                ForEach(f.top.prefix(3), id: \.code) { c in
                    HStack(spacing: 8) {
                        Text(c.flag ?? "").font(.system(size: 13))
                        Text(c.name).font(.system(size: 12.5, weight: .semibold)).foregroundStyle(.white).lineLimit(1).frame(width: 96, alignment: .leading)
                        GeometryReader { g in
                            ZStack(alignment: .leading) {
                                Capsule().fill(.white.opacity(0.08))
                                Capsule().fill(FriendShade.of(c.n)).frame(width: max(6, g.size.width * CGFloat(c.n) / CGFloat(most))).widgetAccentable()
                            }
                        }
                        .frame(height: 6)
                        Text("\(c.n)").font(.system(size: 12, weight: .bold)).foregroundStyle(.white.opacity(0.85)).frame(width: 22, alignment: .trailing)
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 12)
            Spacer(minLength: 0)
        }
        .padding(.bottom, 12)
        .panel {
            ZStack {
                LinearGradient(colors: [Color(hex: 0x1C0A24), Color(hex: 0x10051A)], startPoint: .top, endPoint: .bottom)
                RadialGradient(colors: [X.violet.opacity(0.55), .clear], center: .init(x: 0.5, y: 0.4), startRadius: 0, endRadius: 260)
            }
        }
        .opens(f.link)
    }
}
