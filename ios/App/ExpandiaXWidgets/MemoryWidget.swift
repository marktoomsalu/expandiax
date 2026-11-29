import SwiftUI
import WidgetKit

// One to remember: the same memory the feed shows today, full bleed.

struct MemoryEntry: TimelineEntry {
    let date: Date
    let state: State

    enum State {
        case memory(Payload.Memory, UIImage?)
        /// Signed in, but nothing to remember yet.
        case empty
        case signedOut
        case offline
    }
}

struct MemoryProvider: TimelineProvider {
    func placeholder(in context: Context) -> MemoryEntry { MemoryEntry(date: Date(), state: .memory(Sample.memory, Sample.photo)) }

    func getSnapshot(in context: Context, completion: @escaping (MemoryEntry) -> Void) {
        if context.isPreview { return completion(placeholder(in: context)) }
        Task { completion(await entry(for: context)) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<MemoryEntry>) -> Void) {
        Task {
            let e = await entry(for: context)
            // A new memory each day (just after midnight), and a fresh photo link every few hours.
            let cal = Calendar.current
            let midnight = cal.date(byAdding: .minute, value: 3, to: cal.startOfDay(for: cal.date(byAdding: .day, value: 1, to: Date())!))!
            let next = min(midnight, Date().addingTimeInterval(4 * 3600))
            completion(Timeline(entries: [e], policy: .after(next)))
        }
    }

    private func entry(for context: Context) async -> MemoryEntry {
        switch await Store.load() {
        case .signedOut: return MemoryEntry(date: Date(), state: .signedOut)
        case .offline: return MemoryEntry(date: Date(), state: .offline)
        case .ready(let p):
            guard let m = p.memory else { return MemoryEntry(date: Date(), state: .empty) }
            let px: CGFloat = context.family == .systemSmall ? 520 : 1100
            return MemoryEntry(date: Date(), state: .memory(m, await Store.image(m.photo, maxPixels: px)))
        }
    }
}

struct MemoryWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "ExpandiaXMemory", provider: MemoryProvider()) { entry in
            MemoryView(entry: entry)
        }
        .configurationDisplayName("One to remember")
        .description("A trip or event from your past, back on your Home Screen every day.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
        .contentMarginsDisabled()
    }
}

struct MemoryView: View {
    let entry: MemoryEntry
    @Environment(\.widgetFamily) private var realFamily
    @Environment(\.familyOverride) private var familyOverride
    private var family: WidgetFamily { familyOverride ?? realFamily }

    var body: some View {
        switch entry.state {
        case .memory(let m, let photo):
            MemoryCard(m: m, photo: photo)
        case .empty:
            Prompt(eyebrow: "One to remember", title: "Your memories\nwill live here", line: "Add a trip or an event", link: "https://expandiax.com/my-world")
        case .signedOut:
            Prompt(eyebrow: "ExpandiaX", title: "Sign in to see\nyour memories", line: "Open ExpandiaX", link: nil)
        case .offline:
            Prompt(eyebrow: "One to remember", title: "Your memory\nis on its way", line: "Waiting for a connection", link: nil)
        }
    }
}

private struct MemoryCard: View {
    let m: Payload.Memory
    let photo: UIImage?
    @Environment(\.widgetFamily) private var realFamily
    @Environment(\.familyOverride) private var familyOverride
    private var family: WidgetFamily { familyOverride ?? realFamily }
    @Environment(\.widgetRenderingMode) private var mode

    private var small: Bool { family == .systemSmall }
    private var large: Bool { family == .systemLarge }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .center) {
                // "2 years ago today" on a dark chip, readable on any photo
                Eyebrow(text: small ? m.shortWhen : m.when, color: .white.opacity(0.95), compact: small)
                    .padding(.horizontal, small ? 7 : 8).padding(.vertical, 4.5)
                    .background(Capsule().fill(.black.opacity(0.32)))
                    .overlay(Capsule().strokeBorder(.white.opacity(0.14), lineWidth: 0.5))
                Spacer(minLength: 4)
                if !small { Mark(size: 16).shadow(color: .black.opacity(0.35), radius: 4) }
            }
            Spacer(minLength: 0)
            VStack(alignment: .leading, spacing: large ? 6 : 3) {
                if large, let words = m.words, !words.isEmpty {
                    Text("“\(words)”")
                        .font(X.serif(15, .regular).italic())
                        .foregroundStyle(.white.opacity(0.92))
                        .lineLimit(3)
                        .padding(.bottom, 6)
                }
                HStack(alignment: .firstTextBaseline, spacing: 6) {
                    if let flag = m.flag { Text(flag).font(.system(size: small ? 16 : large ? 24 : 20)) }
                    Text(m.title)
                        .font(X.serif(small ? 20 : large ? 32 : 25))
                        .foregroundStyle(.white)
                        .lineLimit(small ? 2 : 1)
                        .minimumScaleFactor(0.7)
                }
                if let line = [m.date, small ? nil : m.place].compactMap({ $0 }).filter({ !$0.isEmpty }).joined(separator: " · ").nilIfEmpty {
                    Text(line)
                        .font(.system(size: small ? 11 : 12.5, weight: .medium))
                        .foregroundStyle(.white.opacity(0.78))
                        .lineLimit(1)
                }
            }
            .shadow(color: .black.opacity(0.35), radius: 8, y: 2)
        }
        .padding(small ? 13 : 16)
        .overlay(alignment: .bottomTrailing) {
            if let credit = m.credit, !small {
                Text(credit).font(.system(size: 7.5, weight: .medium)).foregroundStyle(.white.opacity(0.55)).padding(8)
            }
        }
        .panel { background }
        .opens(m.link)
    }

    @ViewBuilder private var background: some View {
        let colors = (m.colors ?? []).compactMap(Color.init(css:))
        ZStack {
            LinearGradient(colors: colors.count == 2 ? colors : [X.violet, X.deep], startPoint: .topLeading, endPoint: .bottomTrailing)
            if let photo {
                FocusedPhoto(image: photo, focus: CGPoint(x: m.focusX ?? 0.5, y: m.focusY ?? 0.5))
            }
            // dark at the top for the chip, darker at the bottom for the words
            LinearGradient(stops: [
                .init(color: .black.opacity(0.28), location: 0),
                .init(color: .clear, location: 0.26),
                .init(color: .clear, location: large ? 0.42 : 0.4),
                .init(color: .black.opacity(large ? 0.78 : 0.7), location: 1),
            ], startPoint: .top, endPoint: .bottom)
        }
    }
}

/// A photo filling its frame, keeping the part the person chose (focal point) in view.
struct FocusedPhoto: View {
    let image: UIImage
    let focus: CGPoint

    var body: some View {
        GeometryReader { geo in
            let s = image.size
            let scale = max(geo.size.width / max(s.width, 1), geo.size.height / max(s.height, 1))
            let w = s.width * scale, h = s.height * scale
            let dx = min(0, max(geo.size.width - w, geo.size.width / 2 - focus.x * w))
            let dy = min(0, max(geo.size.height - h, geo.size.height / 2 - focus.y * h))
            photo
                .frame(width: w, height: h)
                .offset(x: dx, y: dy)
        }
    }
}

extension FocusedPhoto {
    /// In tinted Home Screens the photo stays, in the tint's tones (iOS 18 on).
    @ViewBuilder fileprivate var photo: some View {
        if #available(iOS 18, *) {
            Image(uiImage: image).resizable().widgetAccentedRenderingMode(.accentedDesaturated)
        } else {
            Image(uiImage: image).resizable()
        }
    }
}

/// The calm state: nothing to show yet, signed out, or offline.
struct Prompt: View {
    let eyebrow: String
    let title: String
    let line: String
    let link: String?
    /// A faint world map behind it (friends' widget, before there are friends).
    var map = false
    @Environment(\.widgetFamily) private var realFamily
    @Environment(\.familyOverride) private var familyOverride
    private var family: WidgetFamily { familyOverride ?? realFamily }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Eyebrow(text: eyebrow)
                Spacer()
                Mark(size: 16)
            }
            Spacer(minLength: 0)
            Text(title)
                .font(X.serif(family == .systemSmall ? 18 : 22))
                .foregroundStyle(.white)
                .lineLimit(3)
                .minimumScaleFactor(0.8)
            Text(line)
                .font(.system(size: 11.5, weight: .semibold))
                .foregroundStyle(X.pink)
                .padding(.top, 4)
        }
        .padding(family == .systemSmall ? 13 : 16)
        .panel {
            ZStack {
                X.room(focus: .init(x: 0.85, y: 0.1))
                if map {
                    FriendsMapView(counts: [:]).opacity(0.7)
                    LinearGradient(colors: [.clear, Color(hex: 0x10051A).opacity(0.9)], startPoint: .top, endPoint: .bottom)
                }
            }
        }
        .opens(link)
    }
}

extension Payload.Memory {
    /// For the small widget: "4 years and 4 months ago today" → "4+ years ago".
    var shortWhen: String {
        guard let r = when.range(of: #"^(\d+) years? and \d+ months? ago"#, options: .regularExpression) else { return when }
        let years = when[r].split(separator: " ").first ?? ""
        return "\(years)+ years ago"
    }
}

extension String {
    var nilIfEmpty: String? { isEmpty ? nil : self }
}
