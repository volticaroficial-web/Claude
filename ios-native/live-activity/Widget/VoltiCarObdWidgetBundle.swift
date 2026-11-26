// VoltiCarObdWidgetBundle.swift — entrada principal da Widget Extension.
import WidgetKit
import SwiftUI

@main
struct VoltiCarObdWidgetBundle: WidgetBundle {
    var body: some Widget {
        if #available(iOS 16.1, *) {
            VoltiCarObdLiveActivityWidget()
        }
    }
}