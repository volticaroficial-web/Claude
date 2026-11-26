import importlib.util
import os
from pathlib import Path
import plistlib
import subprocess
import tempfile
import textwrap
import unittest

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("disable_carplay", ROOT / "scripts/disable-ios-carplay.py")
if spec is None or spec.loader is None:
    raise RuntimeError("CarPlay cleanup module unavailable")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class NativePipelineTest(unittest.TestCase):
    def test_android_build_6_sets_version_code_206_above_published_142(self):
        yaml_text = (ROOT / "codemagic.yaml").read_text()
        block = yaml_text.split("      - name: Set version code\n        script: |\n", 1)[1].split("\n      - name:", 1)[0]
        with tempfile.TemporaryDirectory() as directory:
            app = Path(directory) / "android/app"
            app.mkdir(parents=True)
            gradle = app / "build.gradle"
            gradle.write_text("android {\n    defaultConfig {\n        versionCode 142\n    }\n}\n")
            result = subprocess.run(
                ["bash", "-ec", textwrap.dedent(block)], cwd=directory,
                env={**os.environ, "BUILD_NUMBER": "6"}, capture_output=True, text=True,
            )
            self.assertEqual(0, result.returncode, result.stderr)
            version = int(gradle.read_text().split("versionCode ", 1)[1].split()[0])
            self.assertEqual(206, version)
            self.assertGreater(version, 142)

    def test_ios_build_6_passes_206_to_agvtool(self):
        yaml_text = (ROOT / "codemagic.yaml").read_text()
        command = next(line.strip() for line in yaml_text.splitlines() if "agvtool new-version -all" in line)
        result = subprocess.run(
            ["bash", "-ec", 'agvtool() { printf "%s\\n" "$@"; }; ' + command],
            env={**os.environ, "BUILD_NUMBER": "6"}, capture_output=True, text=True,
        )
        self.assertEqual(0, result.returncode, result.stderr)
        self.assertEqual(["new-version", "-all", "206"], result.stdout.splitlines())

    def test_ios_pipeline_enables_carplay_after_firebase_and_validates_ipa(self):
        y = (ROOT / "codemagic.yaml").read_text()
        self.assertNotIn("disable-ios-carplay.py", y)
        self.assertLess(y.index("ruby scripts/inject-ios-firebase.rb"), y.index("ruby scripts/inject-ios-carplay.rb"))
        self.assertLess(y.index("ruby scripts/inject-ios-carplay.rb"), y.index("- name: Automatic code signing"))
        for check in ("aps-environment", "com.apple.developer.carplay-charging", "GoogleService-Info.plist",
                      "UIWindowSceneSessionRoleApplication", "CPTemplateApplicationSceneSessionRoleApplication",
                      "UIMainStoryboardFile", "UISceneStoryboardFile", "PhoneSceneDelegate", "CarPlaySceneDelegate",
                      "Authority=Apple Distribution"):
            self.assertIn(check, y.split("- name: Build IPA", 1)[1])

    def test_android_generates_separate_java_plugins_without_shell_content(self):
        yaml_text = (ROOT / "codemagic.yaml").read_text()
        block = yaml_text.split('          cat > "$PLUGIN_DIR/NativeFirebaseReadyPlugin.java"', 1)[1]
        block = '          cat > "$PLUGIN_DIR/NativeFirebaseReadyPlugin.java"' + block.split("          python3 << 'PYEOF'", 1)[0]
        with tempfile.TemporaryDirectory() as directory:
            result = subprocess.run(
                ["bash", "-c", 'set -e\nPLUGIN_DIR="$1"\n' + textwrap.dedent(block), "test", directory],
                capture_output=True, text=True,
            )
            self.assertEqual(0, result.returncode, result.stderr)
            for name in ("NativeFirebaseReadyPlugin", "RateAppPlugin"):
                source = (Path(directory) / f"{name}.java").read_text()
                self.assertEqual(1, source.count("package br.com.volticar.hub;"))
                self.assertIn(f"public class {name} extends Plugin", source)
                self.assertNotIn("JAVAEOF", source)
                self.assertNotIn('cat > "$PLUGIN_DIR', source)

    def test_disabling_carplay_restores_phone_without_scene_lifecycle(self):
        with tempfile.TemporaryDirectory() as directory:
            app = Path(directory)
            self.write(app / "Info.plist", {
                "CFBundleIdentifier": "br.com.volticar.hub",
                "UIApplicationSceneManifest": {
                    "UIApplicationSupportsMultipleScenes": True,
                    "UISceneConfigurations": {"CPTemplateApplicationSceneSessionRoleApplication": [{}]},
                },
            })
            self.write(app / "App.entitlements", {"aps-environment": "production", "com.apple.developer.carplay-charging": True})
            module.disable_carplay(app)
            module.disable_carplay(app)
            self.assertEqual({"CFBundleIdentifier": "br.com.volticar.hub"}, self.read(app / "Info.plist"))
            self.assertEqual({"aps-environment": "production"}, self.read(app / "App.entitlements"))

    def test_disabling_carplay_preserves_existing_phone_scene_and_push(self):
        with tempfile.TemporaryDirectory() as directory:
            app = Path(directory)
            phone = {"UIWindowSceneSessionRoleApplication": [{"UISceneDelegateClassName": "PhoneDelegate"}]}
            self.write(app / "Info.plist", {"UIApplicationSceneManifest": {"UISceneConfigurations": {
                **phone, "CPTemplateApplicationSceneSessionRoleApplication": [{}],
            }}})
            self.write(app / "App.entitlements", {"aps-environment": "production", "keychain-access-groups": ["existing.group"]})
            module.disable_carplay(app)
            self.assertEqual(phone, self.read(app / "Info.plist")["UIApplicationSceneManifest"]["UISceneConfigurations"])
            self.assertEqual({"aps-environment": "production", "keychain-access-groups": ["existing.group"]}, self.read(app / "App.entitlements"))

    @staticmethod
    def write(path, value):
        path.write_bytes(plistlib.dumps(value))

    @staticmethod
    def read(path):
        return plistlib.loads(path.read_bytes())


if __name__ == "__main__":
    unittest.main()