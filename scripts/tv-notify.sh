#!/usr/bin/env bash
# Show a pop-up notification on the TV (requires PiPup, see notifications.sh).
#
# Usage: scripts/tv-notify.sh <fire-tv-ip> <title> [message] [--id ID] [--duration S] [--position N] [--image URL]
#   --position: 0 top right (default), 1 top left, 2 bottom right, 3 bottom left, 4 center
#   --id:       a new notification with the same id replaces the previous one
set -euo pipefail

[[ $# -ge 2 ]] || { sed -n '4,6p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }
IP="${1%:*}"; TITLE="$2"; shift 2
MESSAGE=""; [[ $# -gt 0 && "$1" != --* ]] && { MESSAGE="$1"; shift; }
ID=""; DURATION=8; POSITION=0; IMAGE=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --id) ID="$2"; shift 2 ;;
    --duration) DURATION="$2"; shift 2 ;;
    --position) POSITION="$2"; shift 2 ;;
    --image) IMAGE="$2"; shift 2 ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
done

# Escape text for JSON.
json() { printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' | awk 'BEGIN{ORS="\\n"} {print}' | sed 's/\\n$//'; }

body="{\"duration\":$DURATION,\"position\":$POSITION,"
[[ -n "$ID" ]] && body+="\"id\":\"$(json "$ID")\","
body+="\"title\":\"$(json "$TITLE")\",\"titleSize\":18,\"titleColor\":\"#FFFFFF\","
body+="\"message\":\"$(json "$MESSAGE")\",\"messageSize\":14,\"messageColor\":\"#D0D4DA\","
body+="\"backgroundColor\":\"#E6141820\""
[[ -n "$IMAGE" ]] && body+=",\"media\":{\"image\":{\"uri\":\"$(json "$IMAGE")\",\"width\":320}}"
body+="}"

curl -fsS --max-time 5 -H 'Content-Type: application/json' -d "$body" "http://$IP:7979/notify" >/dev/null
