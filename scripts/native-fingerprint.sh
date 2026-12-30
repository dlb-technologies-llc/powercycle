#!/usr/bin/env bash
# Prints a hash of everything compiled into the APK: native libraries, app.json, icons.
set -euo pipefail
cd "$(dirname "$0")/.."
bunx @expo/fingerprint fingerprint:generate --platform android | bun -e 'console.log(JSON.parse(await Bun.stdin.text()).hash)'
