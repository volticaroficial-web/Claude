import CarPlay
import CoreLocation
import MapKit
import UIKit

/// VoltiCar no CarPlay (categoria EV Charging). Templates permitidos pela Apple
/// para EV Charging: TabBar, PointOfInterest, List, Information. O template de busca
/// é exclusivo de apps de navegação e derruba o app — por isso não é usado.
final class CarPlaySceneDelegate: UIResponder, CPTemplateApplicationSceneDelegate, CLLocationManagerDelegate {
    private var interfaceController: CPInterfaceController?
    private weak var carScene: CPTemplateApplicationScene?
    private let location = CLLocationManager()
    private let base = "https://hub.volticar.com.br"
    private let favoritesKey = "vc_carplay_favorites"
    private let fastKw = 50.0

    struct Place: Codable, Equatable {
        let id: Int?
        let name: String; let subtitle: String; let lat: Double; let lng: Double
        // Optional: absent/null = not informed; never invented.
        let address: String?; let distanceKm: Double?; let powerKw: Double?; let connectors: [String]?
        static func == (a: Place, b: Place) -> Bool {
            if let x = a.id, let y = b.id { return x == y }
            return a.lat == b.lat && a.lng == b.lng && a.name == b.name
        }
    }
    struct StationsResponse: Decodable { let stations: [Place] }
    struct TripStop: Decodable { let title: String; let name: String; let lat: Double; let lng: Double }
    struct TripDest: Decodable { let name: String; let lat: Double; let lng: Double }
    struct Trip: Decodable { let name: String; let stops: [TripStop]; let dest: TripDest }
    struct TripResponse: Decodable { let trip: Trip? }
    struct Vehicle: Decodable { let id: Int; let title: String; let detail: String; let isDefault: Bool }
    struct VehiclesResponse: Decodable { let vehicles: [Vehicle] }

    private let nearby = CPPointOfInterestTemplate(title: "Postos perto", pointsOfInterest: [], selectedIndex: NSNotFound)
    private let favorites = CPListTemplate(title: "Favoritos", sections: [])
    private let fast = CPListTemplate(title: "Carga rápida", sections: [])
    private let mine = CPListTemplate(title: "Meu carro e viagem", sections: [])
    private var lastNearby: [Place] = []

    func templateApplicationScene(_ scene: CPTemplateApplicationScene, didConnect controller: CPInterfaceController) {
        interfaceController = controller
        carScene = scene
        nearby.tabTitle = "Perto"; nearby.tabImage = UIImage(systemName: "bolt.car")
        favorites.tabTitle = "Favoritos"; favorites.tabImage = UIImage(systemName: "star.fill")
        favorites.emptyViewSubtitleVariants = ["Abra um posto e toque em Favoritar"]
        fast.tabTitle = "Rápidos"; fast.tabImage = UIImage(systemName: "bolt.fill")
        fast.emptyViewSubtitleVariants = ["Nenhum posto rápido (DC ≥ 50 kW) por perto"]
        mine.tabTitle = "Meu carro"; mine.tabImage = UIImage(systemName: "car.fill")
        mine.emptyViewSubtitleVariants = ["Entre na VoltiCar no celular para ver seu veículo e viagem"]
        var tabs: [CPTemplate] = [nearby, favorites, fast, mine]
        if tabs.count > CPTabBarTemplate.maximumTabCount { tabs = Array(tabs.prefix(CPTabBarTemplate.maximumTabCount)) }
        controller.setRootTemplate(CPTabBarTemplate(templates: tabs), animated: false, completion: nil)
        reloadFavorites()
        reloadMine()
        location.delegate = self
        if location.authorizationStatus == .notDetermined { location.requestWhenInUseAuthorization() }
        location.requestLocation()
    }

    func templateApplicationScene(_ scene: CPTemplateApplicationScene, didDisconnectInterfaceController controller: CPInterfaceController) {
        interfaceController = nil
        carScene = nil
    }

    // MARK: Ícone de eletroposto (não alfinete)
    private lazy var stationPin: UIImage? = {
        let cfg = UIImage.SymbolConfiguration(pointSize: 22, weight: .bold)
        let symbol = UIImage(systemName: "ev.charger.fill", withConfiguration: cfg) ?? UIImage(systemName: "bolt.fill", withConfiguration: cfg)
        return symbol?.withTintColor(UIColor(red: 0.0, green: 0.72, blue: 0.42, alpha: 1), renderingMode: .alwaysOriginal)
    }()

    // MARK: Perto de mim
    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if manager.authorizationStatus == .authorizedWhenInUse || manager.authorizationStatus == .authorizedAlways { manager.requestLocation() }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let c = locations.last?.coordinate else { return }
        fetch("/api/car/stations?lat=\(c.latitude)&lng=\(c.longitude)", auth: false) { (r: StationsResponse?) in
            let places = r?.stations ?? []
            self.lastNearby = places
            let pois = places.map { p -> CPPointOfInterest in
                let item = MKMapItem(placemark: MKPlacemark(coordinate: CLLocationCoordinate2D(latitude: p.lat, longitude: p.lng)))
                item.name = p.name
                let poi = CPPointOfInterest(location: item, title: p.name, subtitle: p.subtitle, summary: nil,
                                            detailTitle: p.name, detailSubtitle: p.subtitle, detailSummary: nil, pinImage: self.stationPin)
                poi.primaryButton = CPTextButton(title: "Navegar", textStyle: .confirm) { _ in self.navigate(p.lat, p.lng, p.name) }
                poi.secondaryButton = CPTextButton(title: "Detalhes", textStyle: .normal) { _ in self.showDetails(p) }
                return poi
            }
            self.nearby.setPointsOfInterest(pois, selectedIndex: NSNotFound)
            self.reloadFast()
        }
    }
    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) { }

    private func placeItem(_ p: Place) -> CPListItem {
        let i = CPListItem(text: p.name, detailText: p.subtitle, image: stationPin)
        i.handler = { _, done in self.showDetails(p); done() }
        return i
    }

    // MARK: Rápidos (substitui a busca: só potência informada ≥ 50 kW)
    private func reloadFast() {
        let list = lastNearby.filter { ($0.powerKw ?? 0) >= fastKw }
        fast.updateSections(list.isEmpty ? [] : [CPListSection(items: list.map(placeItem))])
    }

    // MARK: Favoritos (salvos neste iPhone)
    private func loadFavorites() -> [Place] {
        guard let d = UserDefaults.standard.data(forKey: favoritesKey) else { return [] }
        return (try? JSONDecoder().decode([Place].self, from: d)) ?? []
    }
    private func saveFavorites(_ list: [Place]) {
        if let d = try? JSONEncoder().encode(Array(list.prefix(20))) { UserDefaults.standard.set(d, forKey: favoritesKey) }
        reloadFavorites()
    }
    private func reloadFavorites() {
        let list = loadFavorites()
        favorites.updateSections(list.isEmpty ? [] : [CPListSection(items: list.map(placeItem))])
    }

    // MARK: Meu carro + viagem
    private func reloadMine() {
        var vehicleSection: CPListSection?
        var tripSection: CPListSection?
        let group = DispatchGroup()
        group.enter()
        fetch("/api/car/vehicles", auth: true) { (r: VehiclesResponse?) in
            let items = (r?.vehicles ?? []).map { v -> CPListItem in
                CPListItem(text: v.isDefault ? "\(v.title) (padrão)" : v.title, detailText: v.detail, image: UIImage(systemName: "car.fill"))
            }
            if !items.isEmpty { vehicleSection = CPListSection(items: items, header: "Meus veículos", sectionIndexTitle: nil) }
            group.leave()
        }
        group.enter()
        fetch("/api/car/trip", auth: true) { (r: TripResponse?) in
            if let trip = r?.trip {
                var items = trip.stops.map { s -> CPListItem in
                    let i = CPListItem(text: s.title, detailText: s.name, image: self.stationPin)
                    i.handler = { _, done in self.navigate(s.lat, s.lng, s.name); done() }
                    return i
                }
                let d = CPListItem(text: "Destino", detailText: trip.dest.name, image: UIImage(systemName: "flag.checkered"))
                d.handler = { _, done in self.navigate(trip.dest.lat, trip.dest.lng, trip.dest.name); done() }
                items.append(d)
                tripSection = CPListSection(items: items, header: "Viagem: \(trip.name)", sectionIndexTitle: nil)
            }
            group.leave()
        }
        group.notify(queue: .main) {
            self.mine.updateSections([vehicleSection, tripSection].compactMap { $0 })
        }
    }

    // MARK: Detalhes — rota só no botão "Navegar"
    private func showDetails(_ p: Place) {
        let br = Locale(identifier: "pt_BR")
        let items = [
            CPInformationItem(title: "Endereço", detail: (p.address?.isEmpty == false) ? p.address! : "Endereço não informado"),
            CPInformationItem(title: "Distância", detail: p.distanceKm.map { String(format: "%.1f km", locale: br, $0) } ?? "Distância indisponível"),
            CPInformationItem(title: "Potência", detail: p.powerKw.map { String(format: "%.0f kW", locale: br, $0) } ?? "Potência não informada"),
            CPInformationItem(title: "Conectores", detail: (p.connectors ?? []).isEmpty ? "Conector não informado" : p.connectors!.joined(separator: ", "))
        ]
        let isFav = loadFavorites().contains(p)
        let go = CPTextButton(title: "Navegar", textStyle: .confirm) { _ in self.navigate(p.lat, p.lng, p.name) }
        let fav = CPTextButton(title: isFav ? "Remover favorito" : "Favoritar", textStyle: isFav ? .cancel : .normal) { _ in
            var list = self.loadFavorites()
            if isFav { list.removeAll { $0 == p } } else { list.insert(p, at: 0) }
            self.saveFavorites(list)
            self.interfaceController?.popTemplate(animated: true, completion: nil)
        }
        let t = CPInformationTemplate(title: p.name, layout: .leading, items: items, actions: [go, fav])
        interfaceController?.pushTemplate(t, animated: true, completion: nil)
    }

    // MARK: Navegação — abre o Apple Maps na tela do carro pela própria cena CarPlay
    private func navigate(_ lat: Double, _ lng: Double, _ name: String) {
        let q = name.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
        guard let url = URL(string: "maps://?daddr=\(lat),\(lng)&dirflg=d&q=\(q)") else { return }
        if let scene = carScene {
            scene.open(url, options: nil) { ok in
                if !ok { self.openInMapsFallback(lat, lng, name) }
            }
        } else {
            openInMapsFallback(lat, lng, name)
        }
    }
    private func openInMapsFallback(_ lat: Double, _ lng: Double, _ name: String) {
        let item = MKMapItem(placemark: MKPlacemark(coordinate: CLLocationCoordinate2D(latitude: lat, longitude: lng)))
        item.name = name
        item.openInMaps(launchOptions: [MKLaunchOptionsDirectionsModeKey: MKLaunchOptionsDirectionsModeDriving])
    }

    func fetch<T: Decodable>(_ path: String, auth: Bool, done: @escaping (T?) -> Void) {
        guard let url = URL(string: base + path) else { return done(nil) }
        var req = URLRequest(url: url, timeoutInterval: 8)
        if auth {
            guard let token = UserDefaults.standard.string(forKey: "CapacitorStorage.vc_car_token") else { return done(nil) }
            req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        URLSession.shared.dataTask(with: req) { data, resp, _ in
            let ok = (resp as? HTTPURLResponse)?.statusCode == 200
            let value = ok ? data.flatMap { try? JSONDecoder().decode(T.self, from: $0) } : nil
            DispatchQueue.main.async { done(value) }
        }.resume()
    }
}
