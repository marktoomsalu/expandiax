import Foundation
import UIKit
import ImageIO
import CryptoKit

// What the widgets show, from GET /api/widget (src/app/api/widget/route.ts),
// signed in with the share key the app keeps in the shared keychain.

struct Payload: Codable {
    var name: String?
    var memory: Memory?
    var world: World
    var friends: Friends

    struct Memory: Codable {
        var kind: String
        var title: String
        var flag: String?
        var when: String
        var date: String?
        var place: String?
        var words: String?
        var photo: String?
        var focusX: Double?
        var focusY: Double?
        var credit: String?
        var colors: [String]?
        var link: String
    }

    struct World: Codable {
        var countries: Int
        var percent: Double
        var trips: Int
        var events: Int
        var continents: Int
        var codes: [String]
        var home: String?
        var latest: Latest?
        var link: String

        struct Latest: Codable {
            var code: String
            var name: String
            var flag: String?
        }
    }

    struct Friends: Codable {
        var people: Int
        var countries: Int
        var codes: [Count]
        var recent: [Trip]
        var faces: [Face]
        var link: String

        struct Count: Codable { var code: String; var n: Int }
        struct Trip: Codable {
            var name: String
            var code: String
            var country: String
            var flag: String?
            var when: String
            var avatar: String?
        }
        struct Face: Codable { var name: String; var avatar: String? }
    }
}

enum Loaded {
    case ready(Payload)
    /// No share key on this phone yet: sign in to ExpandiaX in the app.
    case signedOut
    /// Never loaded and can't reach the server.
    case offline
}

enum Store {
    private static let server = URL(string: (Bundle.main.object(forInfoDictionaryKey: "ExpandiaXServer") as? String) ?? "https://expandiax.com")!
    private static var caches: URL { FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0] }
    private static var cacheFile: URL { caches.appendingPathComponent("widget-payload.json") }

    /// The three widgets ask at about the same time: one fetch serves them all for a while.
    static func load(maxAge: TimeInterval = 10 * 60) async -> Loaded {
        guard let key = ShareKeychain.read() else { return .signedOut }
        let cached = readCache(for: key.userId)
        if let cached, Date().timeIntervalSince(cached.at) < maxAge { return .ready(cached.payload) }

        var request = URLRequest(url: server.appendingPathComponent("api/widget"), timeoutInterval: 20)
        request.setValue("Bearer \(key.token)", forHTTPHeaderField: "Authorization")
        do {
            let (data, response) = try await URLSession.shared.data(for: request)
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            if status == 401 { return .signedOut }
            guard status == 200 else { throw URLError(.badServerResponse) }
            let payload = try JSONDecoder().decode(Payload.self, from: data)
            writeCache(Cached(userId: key.userId, at: Date(), payload: payload))
            return .ready(payload)
        } catch {
            // Offline: what we had, however old, beats an empty widget.
            return cached.map { .ready($0.payload) } ?? .offline
        }
    }

    private struct Cached: Codable {
        var userId: String
        var at: Date
        var payload: Payload
    }

    private static func readCache(for userId: String) -> Cached? {
        guard let data = try? Data(contentsOf: cacheFile), let c = try? JSONDecoder().decode(Cached.self, from: data), c.userId == userId else { return nil }
        return c
    }

    private static func writeCache(_ c: Cached) {
        if let data = try? JSONEncoder().encode(c) { try? data.write(to: cacheFile, options: .atomic) }
    }

    // MARK: - Images

    /// A photo at the size the widget needs (widgets have little memory), cached on disk.
    static func image(_ link: String?, maxPixels: CGFloat) async -> UIImage? {
        guard let link, let url = URL(string: link) else { return nil }
        let dir = caches.appendingPathComponent("widget-images", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let name = SHA256.hash(data: Data("\(link)#\(Int(maxPixels))".utf8)).map { String(format: "%02x", $0) }.joined()
        let file = dir.appendingPathComponent(name + ".jpg")
        if let data = try? Data(contentsOf: file), let img = UIImage(data: data) { return img }

        var request = URLRequest(url: url, timeoutInterval: 20)
        request.setValue("image/jpeg,image/png,image/*;q=0.8", forHTTPHeaderField: "Accept")
        guard let (data, response) = try? await URLSession.shared.data(for: request),
              (response as? HTTPURLResponse)?.statusCode == 200,
              let small = downsample(data, maxPixels: maxPixels) else { return nil }
        if let jpg = small.jpegData(compressionQuality: 0.86) { try? jpg.write(to: file, options: .atomic) }
        prune(dir)
        return small
    }

    private static func downsample(_ data: Data, maxPixels: CGFloat) -> UIImage? {
        guard let src = CGImageSourceCreateWithData(data as CFData, [kCGImageSourceShouldCache: false] as CFDictionary) else { return nil }
        let opts: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceThumbnailMaxPixelSize: maxPixels,
        ]
        guard let cg = CGImageSourceCreateThumbnailAtIndex(src, 0, opts as CFDictionary) else { return nil }
        return UIImage(cgImage: cg)
    }

    /// Keeps the image cache to the newest few dozen.
    private static func prune(_ dir: URL) {
        let fm = FileManager.default
        guard let files = try? fm.contentsOfDirectory(at: dir, includingPropertiesForKeys: [.contentModificationDateKey]), files.count > 40 else { return }
        let dated = files.map { ($0, (try? $0.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate) ?? .distantPast) }
        for (f, _) in dated.sorted(by: { $0.1 > $1.1 }).dropFirst(40) { try? fm.removeItem(at: f) }
    }
}
