# SignalWatch

SignalWatch is a privacy-audit companion for devices you own or are authorised to administer. It helps people review permissions, remote access, and network exposure without collecting or uploading device data.

## Supported targets

- **Android:** Run with Expo Go during development, or make a production Android build with EAS Build.
- **Windows and Debian:** Export the responsive web application and host it locally, or wrap the exported `dist/` folder in a desktop shell such as Electron or Tauri.

## Run locally

```bash
npm install
npm run android
npm run web
```

## Create distributable builds

```bash
# Static desktop/web files for Windows and Debian packaging
npx expo export --platform web

# Android release build (requires an Expo account and EAS setup)
npx eas-cli build --platform android
```

The web export is written to `dist/`. It can be served locally on either desktop platform. A desktop wrapper should retain the local-only policy and request only the operating-system permissions that its audit collectors require.

## Important limits

No app can conclusively determine who is spying on a device. SignalWatch is intentionally a review tool: it highlights categories worth checking and links people to the appropriate system controls. Android package inspection, Windows startup inspection, and Debian process/network inspection require platform-native collectors and explicit user consent. Do not use the app to inspect devices you do not own or administer.
