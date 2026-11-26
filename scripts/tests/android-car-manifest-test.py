"""Real injection tests using temporary native project fixtures, no device claims."""
import importlib.util
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET

PROJECT = Path(__file__).resolve().parents[2]
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("car_manifest", PROJECT / "scripts/android-car-manifest.py")
if spec is None or spec.loader is None:
    raise RuntimeError("Cannot load manifest helper")
car = importlib.util.module_from_spec(spec)
spec.loader.exec_module(car)

FIXTURE = '''<manifest xmlns:android="http://schemas.android.com/apk/res/android">
<uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>
<application android:label="@string/app_name">
<activity android:name=".MainActivity" android:exported="true"/>
<service android:name=".FirebaseMessagingService" android:exported="false"/>
<meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/ic_notification"/>
<service android:name="br.com.volticar.hub.car.VolticarCarAppService" android:exported="true">
<intent-filter><action android:name="androidx.car.app.CarAppService"/><category android:name="androidx.car.app.category.CHARGING"/></intent-filter>
</service></application></manifest>'''


class ManifestTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / "AndroidManifest.xml"
        self.path.write_text(FIXTURE)

    def test_migrates_existing_charging_service_to_poi(self):
        car.configure(self.path)
        root = ET.parse(self.path).getroot()
        categories = [c.get(car.attr("name")) for c in root.findall(".//category")]
        self.assertEqual(categories, ["androidx.car.app.category.POI"])
        self.assertEqual(len(root.findall(".//action")), 1)

    def test_declares_map_permission_and_rejects_missing_permission(self):
        car.configure(self.path)
        tree = ET.parse(self.path)
        root = tree.getroot()
        permissions = [p for p in root.findall("uses-permission") if p.get(car.attr("name")) == car.MAP_PERMISSION]
        self.assertEqual(len(permissions), 1)
        root.remove(permissions[0])
        tree.write(self.path)
        with self.assertRaisesRegex(ValueError, "Missing MAP_TEMPLATES"):
            car.verify(self.path)

    def test_preserves_phone_and_push_and_is_idempotent(self):
        car.configure(self.path)
        first = self.path.read_bytes()
        car.configure(self.path)
        self.assertEqual(first, self.path.read_bytes())
        root = ET.parse(self.path).getroot()
        self.assertTrue(any(p.get(car.attr("name")) == "android.permission.POST_NOTIFICATIONS" for p in root.findall("uses-permission")))
        self.assertEqual(root.find(".//activity").get(car.attr("name")), ".MainActivity")
        push = [s for s in root.findall(".//service") if s.get(car.attr("name")) == ".FirebaseMessagingService"]
        self.assertEqual(len(push), 1)
        self.assertEqual(push[0].get(car.attr("exported")), "false")
        self.assertTrue(any(m.get(car.attr("name")) == "com.google.firebase.messaging.default_notification_icon" for m in root.findall(".//meta-data")))

    def test_full_injection_and_release_manifest_verification(self):
        workspace = Path(self.tmp.name)
        shutil.copytree(PROJECT / "scripts", workspace / "scripts", ignore=shutil.ignore_patterns("__pycache__"))
        shutil.copytree(PROJECT / "android-car-scaffold", workspace / "android-car-scaffold")
        main = workspace / "android/app/src/main"
        main.mkdir(parents=True)
        shutil.copy(self.path, main / "AndroidManifest.xml")
        gradle = workspace / "android/app/build.gradle"
        gradle.write_text("plugins {}\ndependencies {\n}\n")
        for _ in range(2):
            subprocess.run(["bash", "scripts/inject-android-car.sh"], cwd=workspace, check=True, capture_output=True)
        self.assertEqual(gradle.read_text().count('implementation "androidx.car.app:app:1.4.0"'), 1)
        descriptor = ET.parse(main / "res/xml/automotive_app_desc.xml").getroot()
        self.assertEqual(descriptor.find("uses").get("name"), "template")
        self.assertTrue((main / "java/br/com/volticar/hub/car/VolticarCarAppService.java").is_file())
        build = workspace / "android/app/build"
        missing = subprocess.run(["python3", str(PROJECT / "scripts/android-car-manifest.py"), "verify-release", str(build)], capture_output=True)
        self.assertNotEqual(missing.returncode, 0)
        merged = build / "intermediates/merged_manifests/release/processReleaseManifest"
        merged.mkdir(parents=True)
        shutil.copy(main / "AndroidManifest.xml", merged / "AndroidManifest.xml")
        subprocess.run(["python3", str(PROJECT / "scripts/android-car-manifest.py"), "verify-release", str(build)], check=True, capture_output=True)

    def test_final_sync_precedes_car_injection_and_release_is_verified(self):
        workflow = (PROJECT / "codemagic.yaml").read_text().split("  ios-workflow:", 1)[0]
        injection = workflow.index("bash scripts/inject-android-car.sh")
        self.assertLess(workflow.rindex("bunx cap sync android"), injection)
        self.assertLess(workflow.index("./gradlew bundleRelease"), workflow.index("python3 scripts/android-car-manifest.py verify-release android/app/build"))


if __name__ == "__main__":
    unittest.main()