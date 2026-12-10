#!/usr/bin/env bash
# Prints --dart-define flags for release builds. Secrets are optional.
set -euo pipefail
out="--dart-define=MERCURY_APPCAST_URL=${APPCAST_URL:-}"
# FIREBASE_DART_DEFINES: space-separated KEY=VALUE pairs, e.g.
# "FIREBASE_API_KEY=... FIREBASE_PROJECT_ID=... FIREBASE_SENDER_ID=... FIREBASE_ANDROID_APP_ID=... FIREBASE_IOS_APP_ID=..."
for kv in ${FIREBASE_DEFINES:-}; do
  out="$out --dart-define=$kv"
done
echo "$out"
