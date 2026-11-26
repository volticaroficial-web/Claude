#!/usr/bin/env python3
"""Remove injected CarPlay configuration while preserving phone and Push data."""
import plistlib
from pathlib import Path
import sys


def disable_carplay(app_dir: Path) -> None:
    info_path = app_dir / "Info.plist"
    with info_path.open("rb") as file:
        info = plistlib.load(file)
    manifest = info.get("UIApplicationSceneManifest")
    if isinstance(manifest, dict):
        configurations = manifest.get("UISceneConfigurations")
        if isinstance(configurations, dict):
            configurations.pop("CPTemplateApplicationSceneSessionRoleApplication", None)
            if not configurations:
                manifest.pop("UISceneConfigurations", None)
                manifest.pop("UIApplicationSupportsMultipleScenes", None)
        if not manifest:
            info.pop("UIApplicationSceneManifest", None)
    with info_path.open("wb") as file:
        plistlib.dump(info, file)

    entitlements_path = app_dir / "App.entitlements"
    if entitlements_path.exists():
        with entitlements_path.open("rb") as file:
            entitlements = plistlib.load(file)
        entitlements.pop("com.apple.developer.carplay-charging", None)
        with entitlements_path.open("wb") as file:
            plistlib.dump(entitlements, file)


if __name__ == "__main__":
    disable_carplay(Path(sys.argv[1]) if len(sys.argv) > 1 else Path("ios/App/App"))
    print("OK: CarPlay temporariamente desativado; configurações do celular e Push preservadas")