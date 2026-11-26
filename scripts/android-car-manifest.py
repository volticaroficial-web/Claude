"""Configure/verify Android Auto declarations without touching phone capabilities."""
import argparse
from pathlib import Path
import xml.etree.ElementTree as ET

ANDROID = "http://schemas.android.com/apk/res/android"
ET.register_namespace("android", ANDROID)
SERVICE = "br.com.volticar.hub.car.VolticarCarAppService"
POI = "androidx.car.app.category.POI"
MAP_PERMISSION = "androidx.car.app.MAP_TEMPLATES"


def attr(name):
    return "{" + ANDROID + "}" + name


def configure(path):
    tree = ET.parse(path)
    root = tree.getroot()
    app = root.find("application")
    if app is None:
        raise ValueError("Manifest has no application")
    permissions = root.findall("uses-permission")
    if not any(p.get(attr("name")) == MAP_PERMISSION for p in permissions):
        root.insert(0, ET.Element("uses-permission", {attr("name"): MAP_PERMISSION}))
    services = [s for s in app.findall("service") if s.get(attr("name")) == SERVICE]
    service = services[0] if services else ET.SubElement(app, "service")
    for duplicate in services[1:]:
        app.remove(duplicate)
    service.set(attr("name"), SERVICE)
    service.set(attr("exported"), "true")
    service.set(attr("label"), "@string/app_name")
    service.set(attr("icon"), "@mipmap/ic_launcher")
    # This service only supports the POI car category; leave other services intact.
    for old in service.findall("intent-filter"):
        service.remove(old)
    intent = ET.SubElement(service, "intent-filter")
    ET.SubElement(intent, "action", {attr("name"): "androidx.car.app.CarAppService"})
    ET.SubElement(intent, "category", {attr("name"): POI})
    for name, key, value in [
        ("com.google.android.gms.car.application", "resource", "@xml/automotive_app_desc"),
        ("androidx.car.app.minCarApiLevel", "value", "1"),
    ]:
        matches = [m for m in app.findall("meta-data") if m.get(attr("name")) == name]
        meta = matches[0] if matches else ET.SubElement(app, "meta-data")
        for duplicate in matches[1:]:
            app.remove(duplicate)
        meta.attrib.clear()
        meta.set(attr("name"), name)
        meta.set(attr(key), value)
    ET.indent(tree, space="    ")
    tree.write(path, encoding="utf-8", xml_declaration=True)
    verify(path)


def verify(path):
    root = ET.parse(path).getroot()
    app = root.find("application")
    if app is None:
        raise ValueError("Manifest has no application")
    if not any(p.get(attr("name")) == MAP_PERMISSION for p in root.findall("uses-permission")):
        raise ValueError("Missing MAP_TEMPLATES permission")
    services = [s for s in app.findall("service") if s.get(attr("name")) == SERVICE]
    if len(services) != 1:
        raise ValueError("Expected exactly one Android Auto service")
    service = services[0]
    if service.get(attr("exported")) != "true":
        raise ValueError("Car service must be discoverable")
    if not service.get(attr("label")) or not service.get(attr("icon")):
        raise ValueError("Missing car name or icon")
    if not any(
        any(a.get(attr("name")) == "androidx.car.app.CarAppService" for a in f.findall("action"))
        and any(c.get(attr("name")) == POI for c in f.findall("category"))
        for f in service.findall("intent-filter")
    ):
        raise ValueError("Missing POI discovery filter")
    for f in service.findall("intent-filter"):
        if [c.get(attr("name")) for c in f.findall("category")] != [POI]:
            raise ValueError("Car service must declare only the POI category")
    for name, key, value in [
        ("com.google.android.gms.car.application", "resource", "@xml/automotive_app_desc"),
        ("androidx.car.app.minCarApiLevel", "value", "1"),
    ]:
        matches = [m for m in app.findall("meta-data") if m.get(attr("name")) == name]
        if len(matches) != 1 or matches[0].get(attr(key)) != value:
            raise ValueError("Invalid Android Auto metadata: " + name)
    print("Android Auto manifest verified:", path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["configure", "verify-release"])
    parser.add_argument("path", type=Path)
    args = parser.parse_args()
    if args.command == "configure":
        configure(args.path)
    else:
        files = sorted(set(args.path.glob("**/merged_manifests/release/**/AndroidManifest.xml"))
                       | set(args.path.glob("**/merged_manifest/release/**/AndroidManifest.xml")))
        if not files:
            raise SystemExit("Release merged manifest not found; cannot verify Android Auto")
        for manifest in files:
            verify(manifest)