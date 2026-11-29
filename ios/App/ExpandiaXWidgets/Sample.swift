import SwiftUI
import UIKit

/// What the widget gallery shows before anyone has added one: a real-looking ExpandiaX.
enum Sample {
    static let memory = Payload.Memory(
        kind: "country", title: "Iceland", flag: "🇮🇸", when: "2 years ago today", date: "June 2024",
        photo: nil, focusX: 0.5, focusY: 0.5, colors: ["#4a1450", "#160620"], link: "https://expandiax.com/feed"
    )
    static var photo: UIImage? { UIImage(named: "SampleMemory") }

    static let year = Payload.Year(
        year: Calendar.current.component(.year, from: Date()),
        countries: [("FI", "🇫🇮", "Finland"), ("IT", "🇮🇹", "Italy"), ("ES", "🇪🇸", "Spain"), ("GR", "🇬🇷", "Greece"), ("NO", "🇳🇴", "Norway"),
                    ("PT", "🇵🇹", "Portugal"), ("KE", "🇰🇪", "Kenya"), ("TH", "🇹🇭", "Thailand")]
            .map { Payload.Year.Country(code: $0.0, flag: $0.1, name: $0.2) },
        trips: 11, events: 6, memories: 342, link: "https://expandiax.com/stats"
    )

    static let friends: Payload.Friends = {
        let codes = [("IT", 17), ("FI", 16), ("SE", 16), ("ES", 15), ("FR", 12), ("DE", 11), ("US", 9), ("GB", 9), ("NO", 8), ("PT", 8), ("GR", 7),
                     ("LV", 7), ("LT", 6), ("HR", 5), ("NL", 5), ("AT", 4), ("TH", 4), ("TR", 4), ("CA", 3), ("JP", 3), ("MX", 2), ("BR", 2),
                     ("AU", 2), ("ID", 2), ("EG", 2), ("MA", 2), ("IN", 1), ("CN", 1), ("RU", 3), ("AR", 1), ("ZA", 1), ("KE", 1), ("IS", 2),
                     ("NZ", 1), ("PE", 1), ("VN", 1), ("AE", 2), ("KZ", 1), ("CO", 1), ("CL", 1)]
            .map { Payload.Friends.Count(code: $0.0, n: $0.1) }
        return Payload.Friends(
            people: 21, countries: codes.count, codes: codes,
            top: [.init(code: "IT", name: "Italy", flag: "🇮🇹", n: 17), .init(code: "FI", name: "Finland", flag: "🇫🇮", n: 16), .init(code: "SE", name: "Sweden", flag: "🇸🇪", n: 16)],
            link: "https://expandiax.com/feed?tab=explore"
        )
    }()
}
