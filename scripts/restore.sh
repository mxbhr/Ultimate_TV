#!/usr/bin/env bash
# Re-enable packages disabled by debloat.sh.
#
# Usage: scripts/restore.sh <fire-tv-ip> <file ...>
#   <file> is either a backup log (backups/<date>/disabled-by-firetv-kit.txt)
#   or a list from lists/ to re-enable everything in it.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ADB="${ADB:-adb}"

[[ $# -ge 2 ]] || { sed -n '4,7p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }
HOST="$1"; shift
[[ "$HOST" == *:* ]] || HOST="$HOST:5555"

"$ADB" connect "$HOST" >/dev/null
"$ADB" -s "$HOST" wait-for-device

n=0
for file in "$@"; do
  [[ -f "$file" ]] || file="$ROOT/lists/$file"
  [[ -f "$file" ]] || { echo "Not found: $file" >&2; exit 1; }
  while IFS= read -r line; do
    pkg="${line%%#*}"; pkg="${pkg//[[:space:]]/}"
    [[ -n "$pkg" ]] || continue
    out="$("$ADB" -s "$HOST" shell pm enable --user 0 "$pkg" 2>&1 | tr -d '\r')"
    if [[ "$out" == *"new state: enabled"* ]]; then
      printf '  %-8s %s\n' "enabled" "$pkg"; n=$((n+1))
    else
      printf '  %-8s %s\n' "skipped" "$pkg"
    fi
  done < "$file"
done

echo "$n package(s) re-enabled. Reboot to finish: adb -s $HOST reboot"
