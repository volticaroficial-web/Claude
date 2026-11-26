// VoltiCarLiveActivityPlugin.swift
// Plugin Capacitor exposto ao JS como "VoltiCarLiveActivity".
// Métodos: isSupported, start, update, end.
//
// Fica no target App. Registro é feito via macro CAP_PLUGIN no arquivo .m.
import Foundation
import Capacitor
import ActivityKit

@objc(VoltiCarLiveActivityPlugin)
public class VoltiCarLiveActivityPlugin: CAPPlugin {

    private var currentActivityId: String?

    @objc func isSupported(_ call: CAPPluginCall) {
        if #available(iOS 16.2, *) {
            let enabled = ActivityAuthorizationInfo().areActivitiesEnabled
            call.resolve(["supported": true, "enabled": enabled])
        } else {
            call.resolve(["supported": false, "enabled": false])
        }
    }

    @objc func start(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else {
            call.reject("Live Activities requer iOS 16.2+")
            return
        }
        let vehicleLabel = call.getString("vehicleLabel") ?? "Veículo"
        let deviceName = call.getString("deviceName") ?? "OBD"

        // Encerra atividade anterior antes de iniciar uma nova
        if let prevId = currentActivityId {
            Task { await endActivityById(prevId, dismissImmediately: true) }
            currentActivityId = nil
        }

        let attrs = VoltiCarObdAttributes(vehicleLabel: vehicleLabel, deviceName: deviceName)
        let state = buildState(from: call)

        do {
            let content = ActivityContent(state: state, staleDate: Date().addingTimeInterval(60))
            let activity = try Activity.request(attributes: attrs, content: content, pushType: nil)
            currentActivityId = activity.id
            call.resolve(["activityId": activity.id])
        } catch {
            call.reject("Falha ao iniciar Live Activity: \(error.localizedDescription)")
        }
    }

    @objc func update(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else {
            call.resolve(); return
        }
        let activityId = call.getString("activityId") ?? currentActivityId
        guard let activityId else {
            call.resolve(); return
        }
        let state = buildState(from: call)
        Task {
            for activity in Activity<VoltiCarObdAttributes>.activities where activity.id == activityId {
                let content = ActivityContent(state: state, staleDate: Date().addingTimeInterval(60))
                await activity.update(content)
            }
            call.resolve()
        }
    }

    @objc func end(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else {
            call.resolve(); return
        }
        let activityId = call.getString("activityId") ?? currentActivityId
        let dismiss = call.getBool("dismissImmediately") ?? true
        currentActivityId = nil
        Task {
            if let activityId {
                await endActivityById(activityId, dismissImmediately: dismiss)
            } else {
                // Encerra todas do tipo, por segurança
                for activity in Activity<VoltiCarObdAttributes>.activities {
                    await activity.end(nil, dismissalPolicy: dismiss ? .immediate : .default)
                }
            }
            call.resolve()
        }
    }

    @available(iOS 16.2, *)
    private func endActivityById(_ id: String, dismissImmediately: Bool) async {
        for activity in Activity<VoltiCarObdAttributes>.activities where activity.id == id {
            await activity.end(nil, dismissalPolicy: dismissImmediately ? .immediate : .default)
        }
    }

    private func buildState(from call: CAPPluginCall) -> VoltiCarObdAttributes.ContentState {
        return VoltiCarObdAttributes.ContentState(
            rpm: call.getInt("rpm"),
            speedKmh: call.getInt("speedKmh"),
            battery12v: call.getDouble("battery12v"),
            socPct: call.getInt("socPct"),
            coolantC: call.getInt("coolantC"),
            status: call.getString("status") ?? "Conectado",
            updatedAt: Date()
        )
    }
}