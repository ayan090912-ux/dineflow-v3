#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${1:-}"
SRC_ICON="${2:-/Users/ayaan/v3/frontend/public/favicon.png}"

if [[ -z "$APP_DIR" || ! -f "$SRC_ICON" ]]; then
  echo "Usage: $0 <app_dir> [source_icon_png]"
  exit 1
fi

ANDROID_RES="$APP_DIR/android/app/src/main/res"
if [[ -d "$ANDROID_RES" ]]; then
  declare -a DENSITIES=("mipmap-mdpi:48" "mipmap-hdpi:72" "mipmap-xhdpi:96" "mipmap-xxhdpi:144" "mipmap-xxxhdpi:192")
  for entry in "${DENSITIES[@]}"; do
    folder="${entry%%:*}"
    size="${entry##*:}"
    mkdir -p "$ANDROID_RES/$folder"
    sips -z "$size" "$size" "$SRC_ICON" --out "$ANDROID_RES/$folder/ic_launcher.png" >/dev/null
    sips -z "$size" "$size" "$SRC_ICON" --out "$ANDROID_RES/$folder/ic_launcher_round.png" >/dev/null
    sips -z "$size" "$size" "$SRC_ICON" --out "$ANDROID_RES/$folder/ic_launcher_foreground.png" >/dev/null
  done

  mkdir -p "$ANDROID_RES/drawable"
  sips -z 512 512 "$SRC_ICON" --out "$ANDROID_RES/drawable/splash.png" >/dev/null
  echo "[Icons] Generated Android launcher & splash icons in $ANDROID_RES"
fi
