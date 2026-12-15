#!/usr/bin/env bash
# Install the Ultimate TV dashboard on a Fire TV and manage its settings, photos and screensaver.
#
# Usage: scripts/dashboard.sh <fire-tv-ip>                      install or update the app
#        scripts/dashboard.sh <fire-tv-ip> --config <file.json> send the settings
#        scripts/dashboard.sh <fire-tv-ip> --photos <folder>    send photos (jpg, png, webp)
#        scripts/dashboard.sh <fire-tv-ip> --screensaver        use the dashboard as screensaver
#        scripts/dashboard.sh <fire-tv-ip> --restore-screensaver
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ADB="${ADB:-adb}"
PKG="fr.mxbhr.ultimatetv"
DREAM="$PKG/.DashboardDream"
APK_URL="${DASHBOARD_APK_URL:-https://github.com/mxbhr/Ultimate_TV/releases/download/dashboard-latest/UltimateTV-dashboard.apk}"
FILES="/sdcard/Android/data/$PKG/files"
SAVED="$ROOT/backups/screensaver-before.txt"

[[ $# -ge 1 ]] || { sed -n '5,9p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }
HOST="$1"; [[ "$HOST" == *:* ]] || HOST="$HOST:5555"
MODE="${2:-install}"

command -v "$ADB" >/dev/null || { echo "adb not found. Install Android platform-tools first." >&2; exit 1; }
"$ADB" connect "$HOST" >/dev/null
"$ADB" -s "$HOST" wait-for-device
sh_tv() { "$ADB" -s "$HOST" shell "$@" 2>&1 | tr -d '\r'; }
installed() { sh_tv pm list packages "$PKG" | grep -q "package:$PKG"; }
need_app() { installed || { echo "Install the app first: scripts/dashboard.sh ${HOST%:5555}" >&2; exit 1; }; }
launch() { sh_tv monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null || true; }

case "$MODE" in
  install)
    APK="$ROOT/downloads/UltimateTV-dashboard.apk"
    mkdir -p "$ROOT/downloads"
    echo "Downloading the latest build..."
    curl -fL --progress-bar -o "$APK.part" "$APK_URL"
    mv "$APK.part" "$APK"
    echo "Installing on the stick..."
    "$ADB" -s "$HOST" install -r "$APK" | tr -d '\r' | tail -1
    launch
    echo "Ultimate TV is open on the TV (demo mode until you send a config)."
    echo "Next: scripts/dashboard.sh ${HOST%:5555} --config dashboard/config.json"
    ;;

  --config)
    need_app
    file="${3:-}"; [[ -f "$file" ]] || { echo "Config file not found: $file" >&2; exit 1; }
    python3 -m json.tool "$file" >/dev/null 2>&1 || { echo "$file is not valid JSON." >&2; exit 1; }
    launch; sleep 2
    sh_tv mkdir -p "$FILES" >/dev/null
    "$ADB" -s "$HOST" push "$file" "$FILES/config.json" | tr -d '\r' | tail -1
    sh_tv am force-stop "$PKG" >/dev/null; launch
    echo "Settings sent, the dashboard restarted."
    ;;

  --photos)
    need_app
    dir="${3:-}"; [[ -d "$dir" ]] || { echo "Folder not found: $dir" >&2; exit 1; }
    launch; sleep 2
    sh_tv mkdir -p "$FILES/photos" >/dev/null
    n=0
    while IFS= read -r -d '' f; do
      "$ADB" -s "$HOST" push "$f" "$FILES/photos/" >/dev/null && n=$((n+1))
      printf '\r  %d photo(s) sent' "$n"
    done < <(find "$dir" -maxdepth 1 -type f \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' -o -iname '*.webp' \) -print0)
    echo
    sh_tv am force-stop "$PKG" >/dev/null; launch
    echo "Done. Tip: resize photos to 1920 px wide first, the stick loads them faster."
    ;;

  --screensaver)
    need_app
    mkdir -p "$(dirname "$SAVED")"
    [[ -f "$SAVED" ]] || sh_tv settings get secure screensaver_components > "$SAVED"
    sh_tv settings put secure screensaver_components "$DREAM" >/dev/null
    sh_tv settings put secure screensaver_enabled 1 >/dev/null
    echo "Screensaver set to Ultimate TV (previous one saved in backups/)."
    echo "It starts after the idle delay set in Settings > Display & Sounds > Screensaver."
    echo "To test it, set that delay to 1 minute and leave the remote alone."
    ;;

  --restore-screensaver)
    if [[ -f "$SAVED" && "$(cat "$SAVED")" != "null" && -n "$(cat "$SAVED")" ]]; then
      sh_tv settings put secure screensaver_components "$(cat "$SAVED")" >/dev/null
    else
      sh_tv settings delete secure screensaver_components >/dev/null
    fi
    rm -f "$SAVED"
    echo "Previous screensaver restored."
    ;;

  *) echo "Unknown option: $MODE" >&2; exit 1 ;;
esac
