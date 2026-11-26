import Foundation
import UIKit
import Capacitor
import StoreKit

@objc(RateAppPlugin)
public class RateAppPlugin: CAPPlugin {
    @objc public func requestReview(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let scene = UIApplication.shared.connectedScenes
                .first(where: { $0.activationState == .foregroundActive }) as? UIWindowScene
            guard let scene = scene else {
                call.resolve(["flowShown": false])
                return
            }
            if #available(iOS 14.0, *) {
                SKStoreReviewController.requestReview(in: scene)
            } else {
                SKStoreReviewController.requestReview()
            }
            call.resolve(["flowShown": true])
        }
    }
}
