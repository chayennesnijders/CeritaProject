#!/usr/bin/env bash
# Builds the iPhone app from apple/ and, with an App Store Connect API key, signs it (Xcode cloud
# signing) and uploads it to App Store Connect / TestFlight. Used by codemagic.yaml and
# .github/workflows/ios.yml. Env: APPLE_TEAM_ID, APPSTORE_ISSUER_ID, APPSTORE_KEY_ID, APPSTORE_KEY_P8,
# BUILD_NUMBER (optional), APP_VERSION (optional).
set -euo pipefail
cd "$(dirname "$0")"
BUNDLE_ID=com.ceritaproject.mijnapp
VERSION="${APP_VERSION:-1.0.0}"
BUILD="${BUILD_NUMBER:-1}"
TMP="${TMPDIR:-/tmp}"

npm install --no-audit --no-fund
rm -rf ios
npx cap add ios --packagemanager SPM

ICONSET=ios/App/App/Assets.xcassets/AppIcon.appiconset
for f in "$ICONSET"/*.png; do cp icon-1024.png "$f"; done
PLIST=ios/App/App/Info.plist
/usr/libexec/PlistBuddy -c "Set :CFBundleDisplayName CeritaProject" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :ITSAppUsesNonExemptEncryption bool false" "$PLIST" || true
# Purpose strings (without them iOS ends the app as soon as a voice memo, call or photo asks for access)
# and the scene lifecycle: apps built with the iOS 27 SDK that do not use scenes are ended at launch.
python3 - "$PLIST" <<'EOF'
import plistlib, sys
p = sys.argv[1]
with open(p, "rb") as f:
    d = plistlib.load(f)
# iPhone only (TARGETED_DEVICE_FAMILY=1 below): no iPad orientations, so App Store Connect asks no iPad screenshots.
d.pop("UISupportedInterfaceOrientations~ipad", None)
d.update({
    "NSMicrophoneUsageDescription": "Voor spraakberichten en bellen in de chat. Er wordt alleen opgenomen als jij dat start.",
    "NSCameraUsageDescription": "Om een foto te maken voor je profiel of een bericht, en voor videobellen.",
    "NSPhotoLibraryUsageDescription": "Om een foto uit je foto\u2019s te kiezen voor je profiel of een bericht.",
    "NSPhotoLibraryAddUsageDescription": "Om een afbeelding uit de app in je foto\u2019s te bewaren.",
    "UIApplicationSceneManifest": {
        "UIApplicationSupportsMultipleScenes": False,
        "UISceneConfigurations": {
            "UIWindowSceneSessionRoleApplication": [{
                "UISceneConfigurationName": "Default Configuration",
                "UISceneDelegateClassName": "$(PRODUCT_MODULE_NAME).SceneDelegate",
                "UISceneStoryboardFile": "Main",
            }],
        },
    },
})
with open(p, "wb") as f:
    plistlib.dump(d, f)
EOF
/usr/libexec/PlistBuddy -c "Delete :UISupportedInterfaceOrientations" "$PLIST" || true
/usr/libexec/PlistBuddy -c "Add :UISupportedInterfaceOrientations array" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :UISupportedInterfaceOrientations:0 string UIInterfaceOrientationPortrait" "$PLIST"

# Push notifications: the entitlement, and hand Apple's device token to the Capacitor plugin.
cat > ios/App/App/App.entitlements <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>aps-environment</key><string>development</string></dict></plist>
EOF
python3 - <<'EOF'
p = "ios/App/App/AppDelegate.swift"
s = open(p).read()
if "capacitorDidRegisterForRemoteNotifications" not in s:
    add = """
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
    }
"""
    i = s.rstrip().rfind("}")
    s = s[:i] + add + s[i:]
# The sign-up chime for pushes: iOS only plays custom sounds from Library/Sounds or the bundle root,
# and www/ lands in the bundle as public/, so copy it over at launch.
if "aanmelding" not in s:
    s = s.replace(
        "        // Override point for customization after application launch.\n",
        """        // Override point for customization after application launch.
        if let src = Bundle.main.url(forResource: "aanmelding", withExtension: "wav", subdirectory: "public"),
           let lib = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask).first {
            let dir = lib.appendingPathComponent("Sounds", isDirectory: true)
            let dst = dir.appendingPathComponent("aanmelding.wav")
            try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            try? FileManager.default.removeItem(at: dst)
            try? FileManager.default.copyItem(at: src, to: dst)
        }
""",
        1,
    )
# The window lives in a scene (Info.plist above); links that open the app still reach Capacitor.
if "class SceneDelegate" not in s:
    s = s.rstrip() + """

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    // A link that starts the app from closed arrives here, not in openURLContexts.
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        for context in connectionOptions.urlContexts {
            _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: context.url, options: [:])
        }
        for activity in connectionOptions.userActivities {
            _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, continue: activity, restorationHandler: { _ in })
        }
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
"""
open(p, "w").write(s)
EOF

if [ -z "${APPSTORE_KEY_P8:-}" ] || [ -z "${APPLE_TEAM_ID:-}" ]; then
  xcodebuild build -project ios/App/App.xcodeproj -scheme App -configuration Release \
    -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO PRODUCT_BUNDLE_IDENTIFIER="$BUNDLE_ID" | tail -20
  echo "Testbouw gelukt. Zet de vier Apple-geheimen erin voor een echte bouw naar TestFlight."
  exit 0
fi

KEY="$TMP/AuthKey_$APPSTORE_KEY_ID.p8"
printf '%s\n' "$APPSTORE_KEY_P8" > "$KEY"
trap 'rm -f "$KEY"' EXIT
AUTH=(-allowProvisioningUpdates -authenticationKeyPath "$KEY" -authenticationKeyID "$APPSTORE_KEY_ID" -authenticationKeyIssuerID "$APPSTORE_ISSUER_ID")
# Every build runs on a fresh Mac without the private key of an earlier development certificate, so
# revoke the old ones first and let Xcode make a new one. Only build Macs use these certificates.
command -v app-store-connect >/dev/null || pip3 install --quiet codemagic-cli-tools
export APP_STORE_CONNECT_ISSUER_ID="$APPSTORE_ISSUER_ID" APP_STORE_CONNECT_KEY_IDENTIFIER="$APPSTORE_KEY_ID" APP_STORE_CONNECT_PRIVATE_KEY="$APPSTORE_KEY_P8"
for id in $(app-store-connect certificates list --type DEVELOPMENT IOS_DEVELOPMENT --json 2>/dev/null \
  | python3 -c 'import json,sys; print(" ".join(c["id"] for c in json.load(sys.stdin)))' 2>/dev/null); do
  app-store-connect certificates delete "$id" --ignore-not-found || true
done
# Automatic signing also turns on Push Notifications for the app ID (from App.entitlements). The export
# below signs for the App Store with Apple's cloud-managed distribution certificate.
xcodebuild archive -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$TMP/App.xcarchive" "${AUTH[@]}" \
  DEVELOPMENT_TEAM="$APPLE_TEAM_ID" CODE_SIGN_STYLE=Automatic PRODUCT_BUNDLE_IDENTIFIER="$BUNDLE_ID" \
  CODE_SIGN_ENTITLEMENTS=App/App.entitlements \
  IPHONEOS_DEPLOYMENT_TARGET=15.0 TARGETED_DEVICE_FAMILY=1 MARKETING_VERSION="$VERSION" CURRENT_PROJECT_VERSION="$BUILD" | tail -30
cat > "$TMP/ExportOptions.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>$APPLE_TEAM_ID</string>
  <key>signingStyle</key><string>automatic</string>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
EOF
xcodebuild -exportArchive -archivePath "$TMP/App.xcarchive" -exportOptionsPlist "$TMP/ExportOptions.plist" \
  -exportPath "$TMP/export" "${AUTH[@]}"
echo "Build $BUILD (versie $VERSION) staat in App Store Connect. Na ongeveer 15 minuten verschijnt hij in TestFlight."
