// VoltiCarObdWidget.swift — UI da Live Activity (Lock Screen + Dynamic Island).
import ActivityKit
import WidgetKit
import SwiftUI

@available(iOS 16.1, *)
struct VoltiCarObdLiveActivityWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: VoltiCarObdAttributes.self) { context in
            LockScreenView(state: context.state, attrs: context.attributes)
                .activityBackgroundTint(Color.black.opacity(0.85))
                .activitySystemActionForegroundColor(Color.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(context.attributes.vehicleLabel)
                            .font(.caption2).foregroundStyle(.secondary)
                        MetricLabel(title: "RPM",
                                    value: context.state.rpm.map { "\($0)" } ?? "—")
                    }
                }
                DynamicIslandExpandedRegion(.trailing) {
                    VStack(alignment: .trailing, spacing: 2) {
                        Text("VoltiCar").font(.caption2).foregroundStyle(.secondary)
                        MetricLabel(title: "Vel",
                                    value: context.state.speedKmh.map { "\($0) km/h" } ?? "—")
                    }
                }
                DynamicIslandExpandedRegion(.center) {
                    HStack(spacing: 12) {
                        if let soc = context.state.socPct {
                            MetricLabel(title: "SoC", value: "\(soc)%")
                        }
                        if let v = context.state.battery12v {
                            MetricLabel(title: "12V", value: String(format: "%.1fV", v))
                        }
                        if let c = context.state.coolantC {
                            MetricLabel(title: "Motor", value: "\(c)°C")
                        }
                    }
                }
                DynamicIslandExpandedRegion(.bottom) {
                    Text(context.state.status)
                        .font(.caption2).foregroundStyle(.secondary)
                }
            } compactLeading: {
                Image(systemName: "bolt.car.fill").foregroundStyle(.green)
            } compactTrailing: {
                Text(context.state.rpm.map { "\($0)" }
                     ?? context.state.speedKmh.map { "\($0)" } ?? "OBD")
                    .font(.caption2).monospacedDigit()
            } minimal: {
                Image(systemName: "bolt.car.fill").foregroundStyle(.green)
            }
            .keylineTint(Color.green)
        }
    }
}

@available(iOS 16.1, *)
private struct LockScreenView: View {
    let state: VoltiCarObdAttributes.ContentState
    let attrs: VoltiCarObdAttributes
    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: "bolt.car.fill")
                .font(.title2).foregroundStyle(.green)
            VStack(alignment: .leading, spacing: 4) {
                Text(attrs.vehicleLabel).font(.headline).lineLimit(1)
                HStack(spacing: 14) {
                    if let rpm = state.rpm {
                        MetricLabel(title: "RPM", value: "\(rpm)")
                    }
                    if let v = state.speedKmh {
                        MetricLabel(title: "Vel", value: "\(v) km/h")
                    }
                    if let soc = state.socPct {
                        MetricLabel(title: "SoC", value: "\(soc)%")
                    }
                    if let b = state.battery12v {
                        MetricLabel(title: "12V", value: String(format: "%.1fV", b))
                    }
                }
                Text(state.status).font(.caption2).foregroundStyle(.secondary)
            }
            Spacer()
        }
        .padding(.horizontal, 14).padding(.vertical, 10)
    }
}

@available(iOS 16.1, *)
private struct MetricLabel: View {
    let title: String
    let value: String
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(title).font(.system(size: 9, weight: .semibold))
                .foregroundStyle(.secondary)
            Text(value).font(.system(size: 14, weight: .semibold, design: .rounded))
                .monospacedDigit()
        }
    }
}