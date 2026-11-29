import SwiftUI
import UIKit

/// What the widget gallery shows before anyone has added one: a real-looking ExpandiaX.
enum Sample {
    static let memory = Payload.Memory(
        kind: "country", title: "Iceland", flag: "🇮🇸", when: "2 years ago today", date: "June 2024", place: nil,
        words: "Midnight sun over the black beaches. We didn't sleep for three days.",
        photo: nil, focusX: 0.5, focusY: 0.5, credit: nil, colors: ["#4a1450", "#160620"], link: "https://expandiax.com/feed"
    )
    static var photo: UIImage? { UIImage(named: "SampleMemory") }

    static let world = Payload.World(
        countries: 13, percent: 6.6, trips: 21, events: 9, continents: 3,
        codes: ["EE", "FI", "SE", "NO", "IS", "DE", "FR", "IT", "ES", "PT", "GR", "KE", "TH"],
        home: "EE", latest: .init(code: "KE", name: "Kenya", flag: "🇰🇪"), link: "https://expandiax.com/my-world"
    )

    static let friends = Payload.Friends(
        people: 12, countries: 41,
        codes: [("ES", 7), ("IT", 6), ("FR", 6), ("US", 5), ("GB", 5), ("DE", 4), ("PT", 4), ("GR", 3), ("TH", 3), ("JP", 2), ("NO", 2), ("FI", 4),
                ("SE", 3), ("HR", 2), ("TR", 2), ("MX", 1), ("BR", 1), ("AU", 1), ("ID", 2), ("VN", 1), ("MA", 1), ("EG", 1), ("IS", 1), ("CA", 1),
                ("NL", 3), ("AT", 2), ("CH", 2), ("PL", 1), ("CZ", 2), ("HU", 1), ("LV", 4), ("LT", 3), ("DK", 2), ("IE", 1), ("AE", 2), ("IN", 1),
                ("KE", 1), ("ZA", 1), ("AR", 1), ("PE", 1), ("NZ", 1)].map { Payload.Friends.Count(code: $0.0, n: $0.1) },
        recent: [
            .init(name: "Emma", code: "NO", country: "Norway", flag: "🇳🇴", when: "Nov 2026", avatar: nil),
            .init(name: "Jonas", code: "JP", country: "Japan", flag: "🇯🇵", when: "Oct 2026", avatar: nil),
            .init(name: "Laura", code: "PT", country: "Portugal", flag: "🇵🇹", when: "Oct 2026", avatar: nil),
        ],
        faces: [.init(name: "Emma", avatar: nil), .init(name: "Jonas", avatar: nil), .init(name: "Laura", avatar: nil), .init(name: "Mia", avatar: nil)],
        link: "https://expandiax.com/feed?tab=explore"
    )
}
