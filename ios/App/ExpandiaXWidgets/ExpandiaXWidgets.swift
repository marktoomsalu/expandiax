import SwiftUI
import WidgetKit

// ExpandiaX on the Home Screen (and Lock Screen): One to remember, Your world,
// and Friends' travels. Data: GET /api/widget with the share key (Shared/ShareKeychain).

@main
struct ExpandiaXWidgets: WidgetBundle {
    var body: some Widget {
        MemoryWidget()
        WorldWidget()
        FriendsWidget()
    }
}
