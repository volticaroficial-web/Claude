import Foundation
import Capacitor
import FirebaseCore
import FirebaseMessaging

/**
 * Ponte Firebase para iOS.
 *
 * - Inicializa o FirebaseApp assim que o plugin carrega (o GoogleService-Info.plist
 *   é injetado no build pelo Codemagic).
 * - Expõe getToken(), que devolve o token FCM do aparelho. O Firebase faz a
 *   ponte com a APNs automaticamente (method swizzling padrão), então o token
 *   APNs recebido pelo Capacitor não precisa ser repassado manualmente.
 *
 * Mesmo contrato do plugin Android "NativeFirebaseReady": { ready, token, reason }.
 */
@objc(NativeFirebaseReadyPlugin)
public class NativeFirebaseReadyPlugin: CAPPlugin, CAPBridgedPlugin {
  // Capacitor 7/8: plugins Swift precisam declarar identifier, jsName e a
  // lista de métodos. Sem isso o bridge responde
  // "plugin is not implemented on ios" mesmo com a macro CAP_PLUGIN no .m.
  public let identifier = "NativeFirebaseReadyPlugin"
  public let jsName = "NativeFirebaseReady"
  public let pluginMethods: [CAPPluginMethod] = [
    CAPPluginMethod(name: "isReady", returnType: CAPPluginReturnPromise),
    CAPPluginMethod(name: "getToken", returnType: CAPPluginReturnPromise),
  ]

  public override func load() {
    if FirebaseApp.app() == nil {
      if Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist") != nil {
        FirebaseApp.configure()
      }
    }
  }

  @objc func isReady(_ call: CAPPluginCall) {
    if FirebaseApp.app() == nil {
      call.resolve(["ready": false, "reason": "GoogleService-Info.plist ausente no bundle"])
      return
    }
    call.resolve(["ready": true])
  }

  @objc func getToken(_ call: CAPPluginCall) {
    if FirebaseApp.app() == nil {
      call.resolve(["ready": false, "reason": "firebase nao inicializado"])
      return
    }
    Messaging.messaging().token { token, error in
      if let error = error {
        call.resolve(["ready": false, "reason": "fcm token erro: \(error.localizedDescription)"])
        return
      }
      guard let token = token, !token.isEmpty else {
        call.resolve(["ready": false, "reason": "fcm token vazio (APNs ainda nao registrado)"])
        return
      }
      call.resolve(["ready": true, "token": token])
    }
  }
}