import SwiftUI
import WidgetKit

// ExpandiaX on the Home Screen: three widgets, each its own size and its own
// thing: One to remember (small), Your year in numbers (medium), Where your
// friends have been (large). Data: GET /api/widget with the share key (Shared/ShareKeychain).

@main
struct ExpandiaXWidgets: WidgetBundle {
    var body: some Widget {
        MemoryWidget()
        YearWidget()
        FriendsWidget()
    }
}
