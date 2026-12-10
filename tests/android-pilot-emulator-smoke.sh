#!/usr/bin/env bash
set -euo pipefail

APK="android-pilot/app/build/outputs/apk/debug/app-debug.apk"
PACKAGE="ir.sahmino.app.pilot2"
ACTIVITY="ir.sahamban.pilot.MainActivity"
MARKER='PWA_DOM_ACCEPTANCE passed=true'

test -s "$APK"
mkdir -p test-artifacts
adb wait-for-device
{
  echo "net.dns1=$(adb shell getprop net.dns1 | tr -d '\r')"
  echo "net.dns2=$(adb shell getprop net.dns2 | tr -d '\r')"
  echo "--- DNS lookup for published PWA ---"
  adb shell ping -c 1 -W 3 raminhashemi1.github.io 2>&1 || true
} > test-artifacts/sahmino-android-emulator-network.txt
adb shell settings put global private_dns_mode off || true
adb install -r "$APK"
adb logcat -c
adb shell am start -n "$PACKAGE/$ACTIVITY"

ready=0
for attempt in $(seq 1 60); do
  if adb logcat -d -s SahminoPilot:I | grep -Fq "$MARKER"; then
    ready=1
    break
  fi
  if adb logcat -d -s SahminoPilot:E | grep -Fq 'PWA_MAIN_FRAME_ERROR_FINAL'; then
    adb logcat -d -v time > test-artifacts/sahmino-android-emulator-logcat.txt
    echo "The live PWA hostname could not be resolved after bounded WebView retries." >&2
    exit 1
  fi
  if adb logcat -d -s AndroidRuntime:E | grep -Fq 'FATAL EXCEPTION'; then
    adb logcat -d -v time > test-artifacts/sahmino-android-emulator-logcat.txt
    echo "Android WebView app crashed during launch." >&2
    exit 1
  fi
  sleep 2
done

adb logcat -d -v time > test-artifacts/sahmino-android-emulator-logcat.txt
adb shell dumpsys activity activities > test-artifacts/sahmino-android-emulator-activities.txt
adb shell uiautomator dump /sdcard/sahmino-window.xml >/dev/null
adb pull /sdcard/sahmino-window.xml test-artifacts/sahmino-android-emulator-window.xml >/dev/null
adb exec-out screencap -p > test-artifacts/sahmino-android-emulator-screen.png

if [[ "$ready" -ne 1 ]]; then
  echo "Timed out waiting for the live PWA title, RTL and visible portfolio-sync button." >&2
  grep -E 'SahminoPilot|chromium|WebView|AndroidRuntime' test-artifacts/sahmino-android-emulator-logcat.txt | tail -100 || true
  exit 1
fi

if grep -Fq 'PWA_MAIN_FRAME_ERROR_FINAL' test-artifacts/sahmino-android-emulator-logcat.txt; then
  echo "Main-frame navigation failed after bounded DNS/network retries." >&2
  exit 1
fi
if grep -Fq 'FATAL EXCEPTION' test-artifacts/sahmino-android-emulator-logcat.txt; then
  echo "Fatal Android exception detected." >&2
  exit 1
fi
adb shell pm path "$PACKAGE" >/dev/null
grep -F "$ACTIVITY" test-artifacts/sahmino-android-emulator-activities.txt >/dev/null
echo "PASS Android emulator: package installed, app launched, live PWA loaded, Persian RTL and portfolio-sync button visible."
