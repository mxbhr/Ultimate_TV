#!/usr/bin/env bash
# Install Projectivy Launcher on a Fire TV and redirect the Home button to it.
# No root. Amazon's launcher stays installed (it also hosts Settings).
#
# Usage: scripts/launcher.sh <fire-tv-ip>          install and configure
#        scripts/launcher.sh <fire-tv-ip> --undo   back to Amazon's home screen
#        scripts/launcher.sh <fire-tv-ip> --check  show the current state
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ADB="${ADB:-adb}"
VERSION="${PROJECTIVY_VERSION:-4.71}"
APK_URL="${PROJECTIVY_URL:-https://github.com/spocky/miproja1/releases/download/$VERSION/ProjectivyLauncher-$VERSION-c95-xda-release.apk}"
PKG="com.spocky.projengmenu"
SERVICE="$PKG/$PKG.services.ProjectivyAccessibilityService"

[[ $# -ge 1 ]] || { sed -n '5,7p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }
HOST="$1"; [[ "$HOST" == *:* ]] || HOST="$HOST:5555"
MODE="${2:-install}"

command -v "$ADB" >/dev/null || { echo "adb not found. Install Android platform-tools first." >&2; exit 1; }
sh_tv() { "$ADB" -s "$HOST" shell "$@" 2>&1 | tr -d '\r'; }

"$ADB" connect "$HOST" >/dev/null
"$ADB" -s "$HOST" wait-for-device

current_services() {
  local s; s="$(sh_tv settings get secure enabled_accessibility_services)"
  [[ "$s" == "null" ]] && s=""
  echo "$s"
}

check() {
  if sh_tv pm list packages "$PKG" | grep -q "$PKG"; then
    echo "Projectivy:        installed ($(sh_tv dumpsys package "$PKG" | grep -m1 versionName | sed 's/.*=//'))"
  else
    echo "Projectivy:        not installed"
  fi
  if [[ "$(current_services)" == *"$SERVICE"* ]]; then
    echo "Home button hook:  on"
  else
    echo "Home button hook:  off"
  fi
}

case "$MODE" in
  --check)
    check ;;

  --undo)
    # Remove only our service, keep any other accessibility service.
    rest="$(current_services | tr ':' '\n' | grep -vx "$SERVICE" | paste -sd: - || true)"
    if [[ -n "$rest" ]]; then
      sh_tv settings put secure enabled_accessibility_services "$rest" >/dev/null
    else
      sh_tv settings delete secure enabled_accessibility_services >/dev/null
    fi
    sh_tv am start -n com.amazon.tv.launcher/.ui.HomeActivity_vNext >/dev/null || true
    echo "Home button back to Amazon. Projectivy stays installed (uninstall: adb -s $HOST uninstall $PKG)."
    ;;

  install)
    APK="$ROOT/downloads/ProjectivyLauncher-$VERSION.apk"
    if [[ ! -f "$APK" ]]; then
      echo "Downloading Projectivy $VERSION..."
      mkdir -p "$ROOT/downloads"
      curl -fL --progress-bar -o "$APK.part" "$APK_URL"
      mv "$APK.part" "$APK"
    fi

    echo "Installing on the stick..."
    "$ADB" -s "$HOST" install -r "$APK" | tr -d '\r' | tail -1

    echo "Granting permissions..."
    sh_tv appops set "$PKG" SYSTEM_ALERT_WINDOW allow >/dev/null
    sh_tv dumpsys deviceidle whitelist +"$PKG" >/dev/null

    services="$(current_services)"
    if [[ "$services" != *"$SERVICE"* ]]; then
      services="${services:+$services:}$SERVICE"
      sh_tv settings put secure enabled_accessibility_services "$services" >/dev/null
    fi
    sh_tv settings put secure accessibility_enabled 1 >/dev/null

    sh_tv monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null || true
    echo
    check
    cat <<EOF

Last step on the TV (it cannot be scripted):
  Projectivy is open. Long-press OK > Settings > General > turn on "Override current launcher".

Then test: press Home. To survive reboots, unplug the stick 30 s, plug it back,
and check that Projectivy comes back.
Stuck? Long-press Home on the remote, or run: scripts/launcher.sh ${HOST%:5555} --undo
EOF
    ;;

  *) echo "Unknown option: $MODE" >&2; exit 1 ;;
esac
