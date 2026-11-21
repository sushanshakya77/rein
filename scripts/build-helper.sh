#!/bin/sh
set -e
cd "$(dirname "$0")/.."
# swiftc otherwise targets the macOS of the Mac doing the build, and the binaries refuse to launch on older ones
TARGET="arm64-apple-macos14.0"
mkdir -p helper/bin
for name in input pty screen ai; do
  if [ ! -f "helper/bin/$name" ] || [ "helper/$name.swift" -nt "helper/bin/$name" ]; then
    # ai starts from an @main type; the other helpers are top-level scripts
    FLAGS=""
    [ "$name" = ai ] && FLAGS="-parse-as-library"
    swiftc -O -target "$TARGET" $FLAGS "helper/$name.swift" -o "helper/bin/$name"
  fi
done
