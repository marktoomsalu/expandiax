import SwiftUI
import WidgetKit

// The world, drawn on the phone: country outlines from countries.json
// (scripts/build-widget-shapes.mjs, the same 110m map the app uses), flat
// in Natural Earth like the Explore map.

struct Atlas {
    /// Each country's rings of (lon, lat).
    let shapes: [String: [[CGPoint]]]
    /// Countries too small for a shape: a point.
    let dots: [String: CGPoint]
    /// Each country's main land (France without French Guiana): where its pin or number goes.
    let mainland: [String: [CGPoint]]

    static let shared: Atlas = {
        struct Raw: Decodable { let shapes: [String: [[[Double]]]]; let dots: [String: [Double]] }
        guard let url = Bundle.main.url(forResource: "countries", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let raw = try? JSONDecoder().decode(Raw.self, from: data) else { return Atlas(shapes: [:], dots: [:], mainland: [:]) }
        let shapes = raw.shapes.mapValues { $0.map { $0.map { CGPoint(x: $0[0], y: $0[1]) } } }
        // biggest ring by (rough) area
        let area = { (r: [CGPoint]) -> CGFloat in
            var a: CGFloat = 0
            for i in r.indices { let p = r[i], q = r[(i + 1) % r.count]; a += p.x * q.y - q.x * p.y }
            return abs(a) / 2
        }
        // A ring across the date line (Russia, Fiji) made continuous, so its middle and size come out right.
        let unwrap = { (r: [CGPoint]) -> [CGPoint] in
            guard r.contains(where: { $0.x > 150 }), r.contains(where: { $0.x < -150 }) else { return r }
            return r.map { $0.x < 0 ? CGPoint(x: $0.x + 360, y: $0.y) : $0 }
        }
        let mainland = shapes.compactMapValues { rings in rings.map(unwrap).max(by: { area($0) < area($1) }) }
        return Atlas(shapes: shapes, dots: raw.dots.mapValues { CGPoint(x: $0[0], y: $0[1]) }, mainland: mainland)
    }()

    /// The middle of a country's main land (lon, lat): the centre of its area.
    func center(_ code: String) -> CGPoint? {
        if let d = dots[code] { return d }
        guard let ring = mainland[code], ring.count > 2 else { return nil }
        var a: CGFloat = 0, cx: CGFloat = 0, cy: CGFloat = 0
        for i in ring.indices {
            let p = ring[i], q = ring[(i + 1) % ring.count]
            let k = p.x * q.y - q.x * p.y
            a += k; cx += (p.x + q.x) * k; cy += (p.y + q.y) * k
        }
        guard abs(a) > 1e-6 else { return ring.first }
        var x = cx / (3 * a)
        if x > 180 { x -= 360 }
        return CGPoint(x: x, y: cy / (3 * a))
    }
}

// MARK: - Flat map (Natural Earth, like Explore)

struct FlatMap {
    let rect: CGRect
    // cropped to where people live (no Antarctica, little Arctic)
    static let latTop = 80.0, latBottom = -57.0

    static func ne(_ lonDeg: Double, _ latDeg: Double) -> (Double, Double) {
        let l = lonDeg * .pi / 180, p = latDeg * .pi / 180
        let p2 = p * p, p4 = p2 * p2
        let x = l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4)))
        let y = p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))
        return (x, y)
    }

    private static let xMax = ne(180, 0).0
    private static let yTop = ne(0, latTop).1
    private static let yBottom = ne(0, latBottom).1
    /// Width over height of the whole map.
    static let aspect = CGFloat(2 * xMax / (yTop - yBottom))

    func project(_ p: CGPoint) -> CGPoint {
        let (x, y) = Self.ne(Double(p.x), Double(p.y))
        return CGPoint(x: rect.minX + rect.width * CGFloat((x + Self.xMax) / (2 * Self.xMax)),
                       y: rect.minY + rect.height * CGFloat((Self.yTop - y) / (Self.yTop - Self.yBottom)))
    }

    func path(_ rings: [[CGPoint]]) -> Path {
        var path = Path()
        for ring in rings {
            var prev: CGPoint?
            for (i, p) in ring.enumerated() {
                let s = project(p)
                // across the date line: lift the pen
                if i == 0 || abs(p.x - (prev?.x ?? p.x)) > 180 { path.move(to: s) } else { path.addLine(to: s) }
                prev = p
            }
            path.closeSubpath()
        }
        return path
    }

    /// The map laid into `size`: the whole width at zoom 1, or closer around `focus` (a point on the zoom-1 map, 0…1).
    static func fitted(_ size: CGSize, zoom: CGFloat = 1, focus: CGPoint = CGPoint(x: 0.5, y: 0.5)) -> FlatMap {
        let w = max(size.width, size.height * aspect) * zoom
        let h = w / aspect
        let ox = min(0, max(size.width - w, size.width / 2 - focus.x * w))
        let oy = min(0, max(size.height - h, size.height / 2 - focus.y * h))
        return FlatMap(rect: CGRect(x: ox, y: oy, width: w, height: h))
    }

    /// Where a point sits on the whole map (0…1 across and down).
    static func unit(_ p: CGPoint) -> CGPoint {
        let m = FlatMap(rect: CGRect(x: 0, y: 0, width: 1, height: 1))
        return m.project(p)
    }
}

/// Land, with some countries filled.
struct LandLayer: View {
    let map: FlatMap
    /// Country code → fill. Others are plain land.
    let fills: [String: Color]
    var land: Color = .white.opacity(0.12)
    var borders = true
    @Environment(\.widgetRenderingMode) private var mode

    var body: some View {
        let atlas = Atlas.shared
        ZStack {
            Canvas { ctx, _ in
                var plain = Path()
                for (code, rings) in atlas.shapes where fills[code] == nil { plain.addPath(map.path(rings)) }
                ctx.fill(plain, with: .color(mode == .fullColor ? land : .white.opacity(0.2)))
            }
            Canvas { ctx, _ in
                for (code, color) in fills {
                    let c = mode == .fullColor ? color : .white
                    if let rings = atlas.shapes[code] {
                        let p = map.path(rings)
                        ctx.fill(p, with: .color(c))
                        if borders { ctx.stroke(p, with: .color(Color(hex: 0x1C0A24).opacity(0.7)), lineWidth: 0.5) }
                    } else if let d = atlas.dots[code] {
                        let p = map.project(d)
                        ctx.fill(Path(ellipseIn: CGRect(x: p.x - 2.4, y: p.y - 2.4, width: 4.8, height: 4.8)), with: .color(c))
                    }
                }
            }
            .widgetAccentable()
        }
    }
}

// MARK: - Friends: shades and numbers, as on Explore

enum FriendShade {
    /// The more friends have been, the warmer: rose, pink, brand pink, then orange (1, 2–3, 4–6, 7+).
    static func of(_ n: Int) -> Color {
        n >= 7 ? X.orange : n >= 4 ? X.pink : n >= 2 ? Color(hex: 0xE45A9E) : Color(hex: 0xB0487F)
    }
    static let legend: [(String, Color)] = [("1", of(1)), ("2–3", of(2)), ("4–6", of(4)), ("7+", of(7))]
}

/// How many friends have been, on each country with room for the number (like Explore).
struct NumberLayer: View {
    let map: FlatMap
    let counts: [String: Int]

    var body: some View {
        let badges = placed()
        ZStack(alignment: .topLeading) {
            ForEach(Array(badges.enumerated()), id: \.offset) { _, b in
                Text("\(b.n)")
                    .font(.system(size: b.n > 9 ? 8 : 8.5, weight: .bold))
                    .foregroundStyle(.white)
                    .frame(width: b.n > 9 ? 17 : 15, height: b.n > 9 ? 17 : 15)
                    .background(Circle().fill(X.plum))
                    .overlay(Circle().strokeBorder(.white, lineWidth: 1))
                    .position(b.at)
            }
        }
    }

    private func placed() -> [(n: Int, at: CGPoint)] {
        let atlas = Atlas.shared
        var out: [(n: Int, at: CGPoint)] = []
        // the most-visited first, so they win when two would touch
        for (code, n) in counts.sorted(by: { $0.value > $1.value }) {
            guard let ring = atlas.mainland[code], let c = atlas.center(code) else { continue }
            let pts = ring.map(map.project)
            let xs = pts.map(\.x), ys = pts.map(\.y)
            // room for the number: as on Explore, only where it fits inside the country
            guard (xs.max()! - xs.min()!) >= 20, (ys.max()! - ys.min()!) >= 13 else { continue }
            let at = map.project(c)
            guard at.x > 10, at.x < map.rect.maxX - 10 else { continue }
            if out.contains(where: { hypot($0.at.x - at.x, $0.at.y - at.y) < 18 }) { continue }
            out.append((n, at))
        }
        return out
    }
}

// MARK: - Pins: this year's countries, every one a flag on the map

struct PinLayer: View {
    let map: FlatMap
    let countries: [Payload.Year.Country]
    let size: CGSize

    static let diameter: CGFloat = 18

    var body: some View {
        let pins = Self.place(map: map, countries: countries, in: size)
        ZStack(alignment: .topLeading) {
            // where each one really is, and a hair to its flag when the flag had to move
            Canvas { ctx, _ in
                for p in pins {
                    if hypot(p.at.x - p.place.x, p.at.y - p.place.y) > 5 {
                        var line = Path()
                        line.move(to: p.place)
                        line.addLine(to: p.at)
                        ctx.stroke(line, with: .color(.white.opacity(0.55)), lineWidth: 0.7)
                    }
                    ctx.fill(Path(ellipseIn: CGRect(x: p.place.x - 1.8, y: p.place.y - 1.8, width: 3.6, height: 3.6)), with: .color(X.blush))
                }
            }
            ForEach(Array(pins.enumerated()), id: \.offset) { _, p in
                Pin(flag: p.flag).position(p.at)
            }
        }
    }

    /// Every pin on its place, then nudged apart until none overlap (staying near their place, inside the frame).
    static func place(map: FlatMap, countries: [Payload.Year.Country], in size: CGSize) -> [(flag: String, place: CGPoint, at: CGPoint)] {
        var pins: [(flag: String, place: CGPoint, at: CGPoint)] = countries.compactMap { c in
            guard let ll = Atlas.shared.center(c.code) else { return nil }
            let p = map.project(ll)
            return (c.flag ?? "📍", p, p)
        }
        let gap = diameter + 1.5, r = diameter / 2 + 1
        for step in 0..<160 {
            for i in pins.indices {
                for j in pins.indices where j > i {
                    var dx = pins[j].at.x - pins[i].at.x, dy = pins[j].at.y - pins[i].at.y
                    var d = hypot(dx, dy)
                    if d >= gap { continue }
                    if d < 0.01 { let a = CGFloat(i * 7 + j * 13 + step); dx = cos(a); dy = sin(a); d = 1 }
                    let push = (gap - d) / 2
                    pins[i].at.x -= dx / d * push; pins[i].at.y -= dy / d * push
                    pins[j].at.x += dx / d * push; pins[j].at.y += dy / d * push
                }
            }
            for i in pins.indices {
                // a gentle pull home, and stay inside
                pins[i].at.x += (pins[i].place.x - pins[i].at.x) * 0.03
                pins[i].at.y += (pins[i].place.y - pins[i].at.y) * 0.03
                pins[i].at.x = min(size.width - r, max(r, pins[i].at.x))
                pins[i].at.y = min(size.height - r, max(r, pins[i].at.y))
            }
        }
        return pins
    }
}

struct Pin: View {
    let flag: String

    var body: some View {
        Text(flag)
            .font(.system(size: 10.5))
            .frame(width: PinLayer.diameter, height: PinLayer.diameter)
            .background(Circle().fill(.white))
            .overlay(Circle().strokeBorder(X.glow, lineWidth: 1.5))
            .shadow(color: .black.opacity(0.45), radius: 2.5, y: 1)
    }
}
