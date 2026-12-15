#!/usr/bin/env bash
# Install PiPup on a Fire TV so the TV can show pop-up notifications sent over Wi-Fi
# (from iPhone Shortcuts, a script, Home Assistant...).
#
# Usage: scripts/notifications.sh <fire-tv-ip>          install, grant permissions, send a test
#        scripts/notifications.sh <fire-tv-ip> --test   send a test notification only
#        scripts/notifications.sh <fire-tv-ip> --undo   uninstall PiPup
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ADB="${ADB:-adb}"
REPO="${PIPUP_REPO:-mhoogenbosch/PiPup}"
PKG="nl.rogro82.pipup"
PORT=7979

[[ $# -ge 1 ]] || { sed -n '5,7p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }
IP="${1%:*}"; HOST="$IP:5555"
MODE="${2:-install}"

test_notification() {
  echo "Sending a test notification to the TV..."
  if "$ROOT/scripts/tv-notify.sh" "$IP" "Ultimate TV" "Les notifications fonctionnent." --id test --duration 10; then
    echo "Check the top-right corner of the TV."
  else
    echo "No answer on $IP:$PORT. Open PiPup once on the TV, then retry with --test." >&2
    return 1
  fi
}

case "$MODE" in
  --test) test_notification; exit ;;
  --undo)
    "$ADB" connect "$HOST" >/dev/null; "$ADB" -s "$HOST" wait-for-device
    "$ADB" -s "$HOST" uninstall "$PKG"; exit ;;
  install) ;;
  *) echo "Unknown option: $MODE" >&2; exit 1 ;;
esac

command -v "$ADB" >/dev/null || { echo "adb not found. Install Android platform-tools first." >&2; exit 1; }
"$ADB" connect "$HOST" >/dev/null
"$ADB" -s "$HOST" wait-for-device
sh_tv() { "$ADB" -s "$HOST" shell "$@" 2>&1 | tr -d '\r'; }

APK="$ROOT/downloads/PiPup.apk"
if [[ ! -f "$APK" ]]; then
  echo "Downloading the latest PiPup release from github.com/$REPO..."
  mkdir -p "$ROOT/downloads"
  url="$(curl -fsSL "https://api.github.com/repos/$REPO/releases/latest" \
        | grep -o '"browser_download_url": *"[^"]*\.apk"' | head -1 | cut -d'"' -f4)"
  [[ -n "$url" ]] || { echo "No APK found in the latest release of $REPO." >&2; exit 1; }
  curl -fL --progress-bar -o "$APK.part" "$url"
  mv "$APK.part" "$APK"
fi

echo "Installing on the stick..."
"$ADB" -s "$HOST" install -r "$APK" | tr -d '\r' | tail -1

# A reinstall resets app-ops, so always grant after installing.
echo "Granting permissions..."
sh_tv appops set "$PKG" SYSTEM_ALERT_WINDOW allow >/dev/null
sh_tv dumpsys deviceidle whitelist +"$PKG" >/dev/null

echo "Starting PiPup..."
sh_tv monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null || true

for _ in $(seq 1 15); do
  curl -fsS --max-time 2 "http://$IP:$PORT/state" >/dev/null 2>&1 && break
  sleep 1
done
sh_tv input keyevent KEYCODE_HOME >/dev/null || true

echo
test_notification
cat <<EOF

The TV now accepts notifications at http://$IP:$PORT/notify
Next: set up the iPhone automations (docs/iphone.md).
Tip: reserve $IP for the stick in your router, so the address never changes.
EOF
