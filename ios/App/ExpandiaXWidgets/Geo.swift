import SwiftUI
import WidgetKit

// The world, drawn on the phone: country outlines from countries.json
// (scripts/build-widget-shapes.mjs, the same 110m map the app uses), on a
// globe (orthographic) or flat (Natural Earth, like the Explore map).

struct Atlas {
    /// Each country's rings of (lon, lat).
    let shapes: [String: [[CGPoint]]]
    /// Countries too small for a shape: a point.
    let dots: [String: CGPoint]

    static let shared: Atlas = {
        struct Raw: Decodable { let shapes: [String: [[[Double]]]]; let dots: [String: [Double]] }
        guard let url = Bundle.main.url(forResource: "countries", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let raw = try? JSONDecoder().decode(Raw.self, from: data) else { return Atlas(shapes: [:], dots: [:]) }
        return Atlas(
            shapes: raw.shapes.mapValues { $0.map { $0.map { CGPoint(x: $0[0], y: $0[1]) } } },
            dots: raw.dots.mapValues { CGPoint(x: $0[0], y: $0[1]) }
        )
    }()

    /// Roughly the middle of a country (its biggest ring's average point).
    func center(_ code: String) -> CGPoint? {
        if let d = dots[code] { return d }
        guard let rings = shapes[code], let big = rings.max(by: { $0.count < $1.count }), !big.isEmpty else { return nil }
        return CGPoint(x: big.map(\.x).reduce(0, +) / CGFloat(big.count), y: big.map(\.y).reduce(0, +) / CGFloat(big.count))
    }

    /// Where to turn a globe so the most lit countries face us.
    func facing(_ codes: [String], fallback: CGPoint = CGPoint(x: 15, y: 35)) -> CGPoint {
        var v = (x: 0.0, y: 0.0, z: 0.0)
        for c in codes {
            guard let p = center(c) else { continue }
            let lon = p.x * .pi / 180, lat = p.y * .pi / 180
            v.x += cos(lat) * cos(lon); v.y += cos(lat) * sin(lon); v.z += sin(lat)
        }
        let len = sqrt(v.x * v.x + v.y * v.y + v.z * v.z)
        guard len > 0.3 else { return codes.first.flatMap(center) ?? fallback }
        let lat = asin(v.z / len) * 180 / .pi
        let lon = atan2(v.y, v.x) * 180 / .pi
        // Tilt a little less than the true middle, so the north reads as "up".
        return CGPoint(x: lon, y: max(-20, min(45, lat * 0.8)))
    }
}

// MARK: - Globe

struct Globe {
    let center: CGPoint   // screen
    let radius: CGFloat
    let lon0: Double
    let lat0: Double

    /// The point on screen, and whether it's on the side facing us.
    func project(_ p: CGPoint) -> (CGPoint, Bool) {
        let lon = Double(p.x) * .pi / 180, lat = Double(p.y) * .pi / 180
        let l0 = lon0 * .pi / 180, p0 = lat0 * .pi / 180
        let dl = lon - l0
        let cosc = sin(p0) * sin(lat) + cos(p0) * cos(lat) * cos(dl)
        let x = cos(lat) * sin(dl)
        let y = cos(p0) * sin(lat) - sin(p0) * cos(lat) * cos(dl)
        return (CGPoint(x: center.x + radius * CGFloat(x), y: center.y - radius * CGFloat(y)), cosc >= 0)
    }

    /// A ring as a path, with the part behind the globe pressed onto its edge.
    func path(_ rings: [[CGPoint]]) -> Path {
        var path = Path()
        for ring in rings {
            let pts = ring.map(project)
            // Mostly round the back (e.g. French Guiana behind a Europe-facing globe): leave it out,
            // rather than pressing it into a sliver on the edge.
            let front = pts.filter { $0.1 }.count
            guard front > 0, Double(front) / Double(pts.count) >= 0.5 else { continue }
            let flat = pts.map { (pt, front) -> CGPoint in
                if front { return pt }
                let dx = pt.x - center.x, dy = pt.y - center.y
                let d = max(0.001, sqrt(dx * dx + dy * dy))
                return CGPoint(x: center.x + dx / d * radius, y: center.y + dy / d * radius)
            }
            path.addLines(flat)
            path.closeSubpath()
        }
        return path
    }

    var sphere: Path { Path(ellipseIn: CGRect(x: center.x - radius, y: center.y - radius, width: radius * 2, height: radius * 2)) }

    /// Lines of latitude and longitude every 30°.
    var graticule: Path {
        var path = Path()
        func line(_ pts: [CGPoint]) {
            var pen = false
            for p in pts {
                let (s, front) = project(p)
                if front { pen ? path.addLine(to: s) : path.move(to: s); pen = true } else { pen = false }
            }
        }
        for lon in stride(from: -180.0, to: 180, by: 30) { line(stride(from: -80.0, through: 80, by: 4).map { CGPoint(x: lon, y: $0) }) }
        for lat in stride(from: -60.0, through: 60, by: 30) { line(stride(from: -180.0, through: 180, by: 4).map { CGPoint(x: $0, y: lat) }) }
        return path
    }
}

/// A glowing globe with the given countries lit.
struct GlobeView: View {
    let lit: Set<String>
    var facing: CGPoint
    var glow: Bool = true
    @Environment(\.widgetRenderingMode) private var mode

    var body: some View {
        GeometryReader { geo in
            let r = min(geo.size.width, geo.size.height) / 2 * 0.94
            let g = Globe(center: CGPoint(x: geo.size.width / 2, y: geo.size.height / 2), radius: r, lon0: Double(facing.x), lat0: Double(facing.y))
            let atlas = Atlas.shared
            ZStack {
                // the sphere, its land and lines
                Canvas { ctx, _ in
                    if glow && mode == .fullColor {
                        ctx.drawLayer { l in
                            l.addFilter(.blur(radius: r * 0.09))
                            l.stroke(g.sphere, with: .color(X.pink.opacity(0.55)), lineWidth: r * 0.07)
                        }
                    }
                    ctx.fill(g.sphere, with: .radialGradient(
                        Gradient(colors: [Color(hex: 0x5E2266), Color(hex: 0x2C0C33), Color(hex: 0x12041A)]),
                        center: CGPoint(x: g.center.x - r * 0.38, y: g.center.y - r * 0.42), startRadius: 0, endRadius: r * 1.55))
                    ctx.stroke(g.graticule, with: .color(.white.opacity(0.06)), lineWidth: 0.5)
                    var land = Path()
                    for (code, rings) in atlas.shapes where !lit.contains(code) { land.addPath(g.path(rings)) }
                    ctx.fill(land, with: .color(.white.opacity(mode == .fullColor ? 0.14 : 0.22)))
                    ctx.stroke(land, with: .color(Color(hex: 0x2C0C33).opacity(0.9)), lineWidth: 0.45)
                    // light from the top left, and a thin rim
                    ctx.fill(g.sphere, with: .radialGradient(Gradient(colors: [.white.opacity(0.13), .clear]),
                                                             center: CGPoint(x: g.center.x - r * 0.45, y: g.center.y - r * 0.5), startRadius: 0, endRadius: r * 0.9))
                    ctx.stroke(g.sphere, with: .linearGradient(Gradient(colors: [X.blush.opacity(0.55), X.pink.opacity(0.15), .clear]),
                                                               startPoint: CGPoint(x: g.center.x - r, y: g.center.y - r), endPoint: CGPoint(x: g.center.x + r, y: g.center.y + r)), lineWidth: 1)
                }
                // the countries they've been to
                Canvas { ctx, _ in
                    var been = Path()
                    for code in lit { if let rings = atlas.shapes[code] { been.addPath(g.path(rings)) } }
                    let fill: GraphicsContext.Shading = mode == .fullColor
                        ? .linearGradient(Gradient(colors: [X.blush, X.pink, X.orange]), startPoint: CGPoint(x: g.center.x - r, y: g.center.y - r), endPoint: CGPoint(x: g.center.x + r, y: g.center.y + r))
                        : .color(.white)
                    ctx.fill(been, with: fill)
                    ctx.stroke(been, with: .color(X.blush.opacity(0.7)), lineWidth: 0.5)
                    for code in lit {
                        guard let d = atlas.dots[code] else { continue }
                        let (p, front) = g.project(d)
                        guard front else { continue }
                        let s = max(2.4, r * 0.035)
                        ctx.fill(Path(ellipseIn: CGRect(x: p.x - s, y: p.y - s, width: s * 2, height: s * 2)), with: fill)
                    }
                }
                .widgetAccentable()
            }
        }
    }
}

// MARK: - Flat map (like Explore)

struct FlatMap {
    let rect: CGRect
    // Natural Earth, cropped to where people live (no Antarctica, little Arctic).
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
}

/// The world flat, with countries shaded by how many friends have been (like Explore).
struct FriendsMapView: View {
    let counts: [String: Int]
    /// Where to look: 0 = the whole map, more = closer (centred on `focus`).
    var zoom: CGFloat = 1
    var focus: CGPoint = CGPoint(x: 10, y: 30)
    @Environment(\.widgetRenderingMode) private var mode

    /// The more friends have been, the warmer: soft rose, pink, brand pink, then orange.
    static func shade(_ n: Int) -> Color {
        n >= 7 ? X.orange : n >= 4 ? X.pink : n >= 2 ? Color(hex: 0xE45A9E) : Color(hex: 0xB0487F)
    }

    var body: some View {
        GeometryReader { geo in
            // The map is sized to cover the widget, then zoomed around the focus.
            let w = max(geo.size.width, geo.size.height * FlatMap.aspect) * zoom
            let h = w / FlatMap.aspect
            let base = FlatMap(rect: CGRect(x: 0, y: 0, width: w, height: h))
            let f = base.project(focus)
            let ox = min(0, max(geo.size.width - w, geo.size.width / 2 - f.x))
            let oy = min(0, max(geo.size.height - h, geo.size.height / 2 - f.y))
            let map = FlatMap(rect: CGRect(x: ox, y: oy, width: w, height: h))
            let atlas = Atlas.shared
            ZStack {
                Canvas { ctx, _ in
                    var land = Path()
                    for (code, rings) in atlas.shapes where counts[code] == nil { land.addPath(map.path(rings)) }
                    ctx.fill(land, with: .color(.white.opacity(mode == .fullColor ? 0.12 : 0.2)))
                }
                Canvas { ctx, _ in
                    for (code, n) in counts {
                        let color = mode == .fullColor ? Self.shade(n) : .white.opacity(0.45 + 0.55 * min(1, Double(n) / 6))
                        if let rings = atlas.shapes[code] {
                            ctx.fill(map.path(rings), with: .color(color))
                        } else if let d = atlas.dots[code] {
                            let p = map.project(d)
                            ctx.fill(Path(ellipseIn: CGRect(x: p.x - 2.2, y: p.y - 2.2, width: 4.4, height: 4.4)), with: .color(color))
                        }
                    }
                }
                .widgetAccentable()
            }
        }
    }
}
