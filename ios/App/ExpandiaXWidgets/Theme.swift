import SwiftUI
import WidgetKit

// The ExpandiaX look for the Home Screen: deep plum, the pink-to-orange glow,
// and a serif for the things that matter (a place, a number).

extension Color {
    init(hex: UInt32, opacity: Double = 1) {
        self.init(.sRGB,
                  red: Double((hex >> 16) & 0xFF) / 255,
                  green: Double((hex >> 8) & 0xFF) / 255,
                  blue: Double(hex & 0xFF) / 255,
                  opacity: opacity)
    }

    /// "#rrggbb" from the server (a flag's colours); nil if it isn't one.
    init?(css: String) {
        let s = css.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: "#", with: "")
        guard s.count == 6, let v = UInt32(s, radix: 16) else { return nil }
        self.init(hex: v)
    }
}

enum X {
    static let violet = Color(hex: 0x4A1450)
    static let plum = Color(hex: 0x2B0B2E)
    static let deep = Color(hex: 0x160620)
    static let night = Color(hex: 0x0B0310)
    static let pink = Color(hex: 0xFA51A2)
    static let orange = Color(hex: 0xFB7822)
    static let blush = Color(hex: 0xFFD1E8)

    /// The brand glow, for numbers and lit countries.
    static let glow = LinearGradient(colors: [blush, pink, orange], startPoint: .topLeading, endPoint: .bottomTrailing)

    /// The purple room every non-photo widget sits in.
    static func room(focus: UnitPoint = .init(x: 0.7, y: 0.75)) -> some View {
        ZStack {
            LinearGradient(colors: [plum, deep, night], startPoint: .top, endPoint: .bottom)
            RadialGradient(colors: [violet.opacity(0.95), violet.opacity(0)], center: focus, startRadius: 0, endRadius: 220)
        }
    }

    static func serif(_ size: CGFloat, _ weight: Font.Weight = .semibold) -> Font {
        .system(size: size, weight: weight, design: .serif)
    }
}

/// The small, tracked label above things ("ONE TO REMEMBER", "YOUR WORLD").
struct Eyebrow: View {
    let text: String
    var dot = true
    var color: Color = .white.opacity(0.78)
    /// Tighter, for small widgets.
    var compact = false

    var body: some View {
        HStack(spacing: compact ? 4 : 5) {
            if dot {
                Circle().fill(X.glow).frame(width: 5, height: 5).widgetAccentable()
            }
            Text(text.uppercased())
                .font(.system(size: compact ? 8.5 : 9.5, weight: .bold))
                .tracking(compact ? 0.5 : 1.1)
                .foregroundStyle(color)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
        }
    }
}

/// The ExpandiaX mark, quietly in a corner.
struct Mark: View {
    var size: CGFloat = 15
    var body: some View {
        Image("LogoMark")
            .resizable()
            .scaledToFit()
            .frame(width: size, height: size)
            .opacity(0.92)
    }
}

/// A number set in the brand gradient (white in tinted Home Screens).
struct GlowNumber: View {
    let value: String
    let size: CGFloat
    @Environment(\.widgetRenderingMode) private var mode

    var body: some View {
        let t = Text(value).font(X.serif(size, .semibold)).monospacedDigit()
        if mode == .fullColor {
            t.foregroundStyle(X.glow)
        } else {
            t.foregroundStyle(.white).widgetAccentable()
        }
    }
}

extension View {
    /// Opening the app from a widget lands on its page (and says it came from a widget).
    func opens(_ link: String?) -> some View {
        var url = URL(string: link ?? "https://expandiax.com/feed")
        if let u = url, var c = URLComponents(url: u, resolvingAgainstBaseURL: false) {
            c.queryItems = (c.queryItems ?? []) + [URLQueryItem(name: "from", value: "widget")]
            url = c.url
        }
        return widgetURL(url)
    }
}

/// Off in the widgets; on in the preview harness that renders them to pictures for review.
enum Harness { static var on = false }

extension View {
    /// The widget's background (in the harness, a plain background, as there is no widget container).
    @ViewBuilder func panel<B: View>(@ViewBuilder _ background: () -> B) -> some View {
        if Harness.on { self.background(background()) } else { self.containerBackground(for: .widget, content: background) }
    }
}

/// Lets the preview harness say which size it's drawing (WidgetKit's own value can't be set).
private struct FamilyOverrideKey: EnvironmentKey { static let defaultValue: WidgetFamily? = nil }
extension EnvironmentValues {
    var familyOverride: WidgetFamily? {
        get { self[FamilyOverrideKey.self] }
        set { self[FamilyOverrideKey.self] = newValue }
    }
}
