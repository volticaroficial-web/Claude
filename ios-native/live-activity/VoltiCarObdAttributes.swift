// VoltiCarObdAttributes.swift
// Compartilhado entre o app (target App) e a Widget Extension
// (target VoltiCarObdWidgetExtension). O script Ruby de injeção iOS
// copia este arquivo para ambos os targets do Xcode.
import Foundation
import ActivityKit

@available(iOS 16.1, *)
public struct VoltiCarObdAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        // 3 leituras principais mostradas na ilha
        public var rpm: Int?
        public var speedKmh: Int?
        public var battery12v: Double?     // tensão bateria de partida
        public var socPct: Int?            // %  (elétrico/híbrido)
        public var coolantC: Int?          // temperatura líquido de arrefecimento
        public var status: String          // "Conectado", "Sem sinal", etc.
        public var updatedAt: Date

        public init(rpm: Int? = nil, speedKmh: Int? = nil,
                    battery12v: Double? = nil, socPct: Int? = nil,
                    coolantC: Int? = nil, status: String = "Conectado",
                    updatedAt: Date = Date()) {
            self.rpm = rpm
            self.speedKmh = speedKmh
            self.battery12v = battery12v
            self.socPct = socPct
            self.coolantC = coolantC
            self.status = status
            self.updatedAt = updatedAt
        }
    }

    // Atributos imutáveis pela vida da atividade
    public var vehicleLabel: String
    public var deviceName: String

    public init(vehicleLabel: String, deviceName: String) {
        self.vehicleLabel = vehicleLabel
        self.deviceName = deviceName
    }
}