# Dinely Mobile Distribution (Android APK & iOS PWA)

Dinely distributes two dedicated mobile experiences powered by the shared Dinely backend:
- **Android**: Native signed release APKs (`com.dinely.owner` and `com.dinely.staff`) built with Capacitor 6 + bundled frontend assets.
- **iOS (iPhone)**: Installable Progressive Web Apps (`manifest-owner.webmanifest` and `manifest-staff.webmanifest`) via Safari **Add to Home Screen**.

## Android Build & Signing

Release APKs are signed with a local keystore stored outside Git (`~/.dinely/signing/dinely-release.keystore` by default, override with `DINELY_KEYSTORE_PATH` / `DINELY_KEYSTORE_PASS` / `DINELY_KEY_ALIAS`).

```bash
cd mobile
npm install

# Build signed release APK for Dinely Owner (v1.0.0, versionCode 1)
bash scripts/build-apps.sh owner 1.0.0 1

# Build signed release APK for Dinely Staff (v1.0.0, versionCode 1)
bash scripts/build-apps.sh staff 1.0.0 1
```

Outputs:
- `mobile/dist/dinely-owner.apk` & `frontend/public/downloads/dinely-owner.apk`
- `mobile/dist/dinely-staff.apk` & `frontend/public/downloads/dinely-staff.apk`
- `frontend/public/downloads/mobile-versions.json` (used by the in-app HTTPS update checker)

## Updating the Android Apps
1. Increment version and versionCode: `bash scripts/build-apps.sh owner 1.0.1 2`
2. Rebuild `frontend` and deploy `frontend/dist`.
3. Installed Android apps check `https://dinely.food/downloads/mobile-versions.json` and prompt users to download the newer signed APK.
