#!/bin/sh
set -e
cd "$(dirname "$0")/.."

APP="build/Rein.app"
RES="$APP/Contents/Resources"
BUNDLE_ID="com.sushanshakya.rein.mac"
# swiftc otherwise targets the macOS of the Mac doing the build, and the binaries refuse to launch on older ones
TARGET="arm64-apple-macos14.0"

rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$RES"

pnpm --filter app build:pwa
pnpm --filter server bundle

swiftc -O -target "$TARGET" -parse-as-library mac/App.swift -o "$APP/Contents/MacOS/Rein"
swiftc -O -target "$TARGET" helper/input.swift -o "$RES/input"
swiftc -O -target "$TARGET" helper/pty.swift -o "$RES/pty"
swiftc -O -target "$TARGET" helper/screen.swift -o "$RES/screen"
swiftc -O -target "$TARGET" -parse-as-library helper/ai.swift -o "$RES/ai"
cp mac/Info.plist "$APP/Contents/Info.plist"
cp build/server.mjs "$RES/server.mjs"
cp -R app/dist-pwa "$RES/pwa"
cp brand/export/macos/AppIcon.icns "$RES/AppIcon.icns"
cp brand/export/menubar/*.png "$RES/"
# bundle node and mkcert so the app needs neither nvm nor Homebrew on the Mac it's installed on
cp "$(command -v node)" "$RES/node"
cp "$(command -v mkcert)" "$RES/mkcert"

# TCC pins the Accessibility grant to the app's designated requirement. An ad-hoc signature's default
# requirement is its content hash, which changes every build, so pin it to the bundle id instead.
IDENTITY=$(security find-identity -v -p codesigning | grep -o '"Apple Development[^"]*"' | head -1 | tr -d '"')
codesign --force --sign "${IDENTITY:--}" "$RES/node" "$RES/mkcert" "$RES/input" "$RES/pty" "$RES/screen" "$RES/ai"
if [ -n "$IDENTITY" ]; then
  codesign --force --sign "$IDENTITY" "$APP"
else
  codesign --force --sign - -r="designated => identifier \"$BUNDLE_ID\"" "$APP"
fi

if [ -n "$DMG" ]; then
  STAGE="build/dmg"
  rm -rf "$STAGE" build/Rein.dmg
  mkdir -p "$STAGE"
  ditto "$APP" "$STAGE/Rein.app"
  ln -s /Applications "$STAGE/Applications"
  hdiutil create -volname Rein -srcfolder "$STAGE" -ov -format UDZO build/Rein.dmg >/dev/null
  rm -rf "$STAGE"
  echo "Built build/Rein.dmg"
  exit 0
fi

pkill -x Rein 2>/dev/null || true
pkill -x PhoneMouse 2>/dev/null || true
rm -rf "/Applications/Phone Mouse.app" "/Applications/Rein.app"
ditto "$APP" "/Applications/Rein.app"
echo "Installed /Applications/Rein.app"
open /Applications/Rein.app
