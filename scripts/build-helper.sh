#!/bin/sh
set -e
cd "$(dirname "$0")/.."
mkdir -p helper/bin
for name in input pty screen; do
  if [ ! -f "helper/bin/$name" ] || [ "helper/$name.swift" -nt "helper/bin/$name" ]; then
    swiftc -O "helper/$name.swift" -o "helper/bin/$name"
  fi
done
