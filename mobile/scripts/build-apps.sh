#!/usr/bin/env bash
set -euo pipefail

APP_TARGET="${1:-}"
APP_VERSION="${2:-1.0.0}"
APP_VERSION_CODE="${3:-1}"

if [[ "$APP_TARGET" != "owner" && "$APP_TARGET" != "staff" ]]; then
  echo "Usage: $0 <owner|staff> [version] [versionCode]"
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MOBILE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
APP_DIR="$MOBILE_DIR/apps/$APP_TARGET"
ROOT_DIR="$(cd "$MOBILE_DIR/.." && pwd)"
export CI=1

# Auto-detect Temurin JDK 17 & Android SDK on macOS
if [[ -z "${JAVA_HOME:-}" ]]; then
  FOUND_JDK=$(ls -d "$HOME/.local/jdks"/jdk-17*/Contents/Home 2>/dev/null | head -n 1 || true)
  if [[ -n "$FOUND_JDK" ]]; then
    export JAVA_HOME="$FOUND_JDK"
    export PATH="$JAVA_HOME/bin:$PATH"
  fi
fi

if [[ -z "${ANDROID_HOME:-}" && -d "$HOME/Library/Android/sdk" ]]; then
  export ANDROID_HOME="$HOME/Library/Android/sdk"
  export ANDROID_SDK_ROOT="$ANDROID_HOME"
  export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
fi

echo "[Dinely Android] Building bundled frontend for target: $APP_TARGET (v$APP_VERSION)..."
cd "$ROOT_DIR/frontend"
VITE_MOBILE_APP_TARGET="$APP_TARGET" \
VITE_MOBILE_APP_VERSION="$APP_VERSION" \
VITE_MOBILE_APP_VERSION_CODE="$APP_VERSION_CODE" \
VITE_API_BASE_URL="${VITE_API_BASE_URL:-https://dinely.food/api/v1}" \
VITE_WS_URL="${VITE_WS_URL:-wss://dinely.food/api/v1/ws}" \
npm run build

rm -rf "$APP_DIR/www"
cp -R "$ROOT_DIR/frontend/dist" "$APP_DIR/www"
rm -f "$APP_DIR/www/downloads"/*.apk

cd "$APP_DIR"
if [[ ! -d "$MOBILE_DIR/node_modules" ]]; then
  (cd "$MOBILE_DIR" && npm install)
fi

if [[ ! -d "$APP_DIR/android" ]]; then
  npx cap add android
fi
npx cap sync android
bash "$SCRIPT_DIR/setup-icons.sh" "$APP_DIR"

# Harden AndroidManifest.xml (HTTPS only, no backup, dinely:// deep link)
MANIFEST="$APP_DIR/android/app/src/main/AndroidManifest.xml"
if [[ -f "$MANIFEST" ]]; then
  python3 -c '
import sys, re
p = sys.argv[1]
s = open(p).read()
if "android:allowBackup" not in s:
    s = s.replace("<application", "<application\n        android:allowBackup=\"false\"\n        android:usesCleartextTraffic=\"false\"")
else:
    s = re.sub(r"android:allowBackup=\"[^\"]*\"", "android:allowBackup=\"false\"", s)
if "android:scheme=\"dinely\"" not in s:
    deeplink = """            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="dinely" />
            </intent-filter>"""
    s = s.replace("</activity>", deeplink + "\n        </activity>", 1)
open(p, "w").write(s)
' "$MANIFEST"
fi

if [[ -z "${ANDROID_HOME:-}" || -z "${JAVA_HOME:-}" ]]; then
  echo "[Dinely Android] ERROR: JAVA_HOME or ANDROID_HOME missing."
  exit 1
fi

echo "[Dinely Android] Compiling release APK for $APP_TARGET..."
(cd "$APP_DIR/android" && ./gradlew assembleRelease)

BUILD_TOOLS_DIR=$(ls -d "$ANDROID_HOME/build-tools"/* | sort -V | tail -n 1)
ZIPALIGN="$BUILD_TOOLS_DIR/zipalign"
APKSIGNER="$BUILD_TOOLS_DIR/apksigner"

# Secure release keystore stored outside the Git repository
SIGN_DIR="${DINELY_SIGNING_DIR:-$HOME/.dinely/signing}"
KEYSTORE="${DINELY_KEYSTORE_PATH:-$SIGN_DIR/dinely-release.keystore}"
KEY_ALIAS="${DINELY_KEY_ALIAS:-dinely-release}"
KEY_PASS_FILE="$SIGN_DIR/keystore.pass"

mkdir -p "$SIGN_DIR"
chmod 700 "$SIGN_DIR"

if [[ ! -f "$KEYSTORE" ]]; then
  echo "[Dinely Android] Generating new release signing keystore in $SIGN_DIR (outside Git)..."
  GEN_PASS=$(openssl rand -hex 24)
  printf "%s" "$GEN_PASS" > "$KEY_PASS_FILE"
  chmod 600 "$KEY_PASS_FILE"
  "$JAVA_HOME/bin/keytool" -genkeypair -v \
    -keystore "$KEYSTORE" \
    -alias "$KEY_ALIAS" \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$GEN_PASS" -keypass "$GEN_PASS" \
    -dname "CN=Dinely, OU=Mobile, O=Dinely, L=Bengaluru, S=KA, C=IN"
fi

KEYSTORE_PASS="${DINELY_KEYSTORE_PASS:-$(cat "$KEY_PASS_FILE")}"

UNSIGNED_APK="$APP_DIR/android/app/build/outputs/apk/release/app-release-unsigned.apk"
ALIGNED_APK="$APP_DIR/android/app/build/outputs/apk/release/app-release-aligned.apk"
mkdir -p "$MOBILE_DIR/dist" "$ROOT_DIR/frontend/public/downloads"
SIGNED_DIST_APK="$MOBILE_DIR/dist/dinely-${APP_TARGET}.apk"
PUBLIC_APK="$ROOT_DIR/frontend/public/downloads/dinely-${APP_TARGET}.apk"

rm -f "$ALIGNED_APK" "$SIGNED_DIST_APK" "$PUBLIC_APK"
"$ZIPALIGN" -p -f 4 "$UNSIGNED_APK" "$ALIGNED_APK"
"$APKSIGNER" sign \
  --ks "$KEYSTORE" \
  --ks-key-alias "$KEY_ALIAS" \
  --ks-pass "pass:$KEYSTORE_PASS" \
  --key-pass "pass:$KEYSTORE_PASS" \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --out "$SIGNED_DIST_APK" \
  "$ALIGNED_APK"

"$APKSIGNER" verify --verbose "$SIGNED_DIST_APK"
cp "$SIGNED_DIST_APK" "$PUBLIC_APK"

# Update mobile-versions.json for secure in-app update checks
SHA256=$(shasum -a 256 "$PUBLIC_APK" | awk '{print $1}')
VERSIONS_JSON="$ROOT_DIR/frontend/public/downloads/mobile-versions.json"
python3 -c '
import json, os, sys
path, target, ver, code, sha = sys.argv[1:6]
data = {}
if os.path.exists(path):
    try:
        data = json.load(open(path))
    except Exception:
        data = {}
data[target] = {
    "version": ver,
    "versionCode": int(code),
    "apkUrl": f"https://dinely.food/downloads/dinely-{target}.apk",
    "sha256": sha,
}
with open(path, "w") as f:
    json.dump(data, f, indent=2)
' "$VERSIONS_JSON" "$APP_TARGET" "$APP_VERSION" "$APP_VERSION_CODE" "$SHA256"

echo "[Dinely Android] Signed release APK ready: $PUBLIC_APK (sha256=$SHA256)"
