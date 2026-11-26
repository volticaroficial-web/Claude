import Capacitor
import UIKit

/// Cena do iPhone (modelo oficial da Apple para apps com CarPlay).
/// O Info.plist declara UISceneStoryboardFile = "Main": o UIKit cria a janela,
/// carrega o Main.storyboard e instancia a ÚNICA CAPBridgeViewController antes
/// de chamar willConnectTo. Este delegate não cria outro bridge; só cria a
/// janela se o UIKit não a tiver criado (rede de segurança contra tela preta).
final class PhoneSceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    private var appDelegate: AppDelegate? { UIApplication.shared.delegate as? AppDelegate }

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        if window == nil {
            let created = UIWindow(windowScene: windowScene)
            created.rootViewController = UIStoryboard(name: "Main", bundle: nil).instantiateInitialViewController()
            window = created
        }
        window?.makeKeyAndVisible()
        // Plugins e o patch de bounce leem AppDelegate.window.
        appDelegate?.window = window

        if let context = connectionOptions.urlContexts.first {
            _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: context.url, options: [:])
        }
        if let activity = connectionOptions.userActivities.first(where: { $0.activityType == NSUserActivityTypeBrowsingWeb }) {
            _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, continue: activity, restorationHandler: { _ in })
        }
    }

    // Com cenas, o UIKit deixa de chamar estes métodos no AppDelegate.
    func sceneDidBecomeActive(_ scene: UIScene) {
        appDelegate?.applicationDidBecomeActive(UIApplication.shared)
    }

    func sceneWillResignActive(_ scene: UIScene) {
        appDelegate?.applicationWillResignActive(UIApplication.shared)
    }

    func sceneWillEnterForeground(_ scene: UIScene) {
        appDelegate?.applicationWillEnterForeground(UIApplication.shared)
    }

    func sceneDidEnterBackground(_ scene: UIScene) {
        appDelegate?.applicationDidEnterBackground(UIApplication.shared)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        for context in URLContexts {
            _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: context.url, options: [:])
        }
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, continue: userActivity, restorationHandler: { _ in })
    }
}
