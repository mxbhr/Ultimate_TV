#!/usr/bin/env bash
# Disable Amazon telemetry, ads and bloat on a Fire TV over ADB.
# Packages are disabled for user 0, never uninstalled: scripts/restore.sh undoes everything.
#
# Usage: scripts/debloat.sh <fire-tv-ip> [--apply] [list ...]
#   Without --apply, nothing changes on the device: it only shows what would happen.
#   Default list: lists/telemetry-ads.txt
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ADB="${ADB:-adb}"

usage() { sed -n '5,8p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }

[[ $# -ge 1 ]] || usage
HOST="$1"; shift
[[ "$HOST" == *:* ]] || HOST="$HOST:5555"

APPLY=0
LISTS=()
for arg in "$@"; do
  case "$arg" in
    --apply) APPLY=1 ;;
    -h|--help) usage ;;
    *) LISTS+=("$arg") ;;
  esac
done
[[ ${#LISTS[@]} -gt 0 ]] || LISTS=("$ROOT/lists/telemetry-ads.txt")

command -v "$ADB" >/dev/null || { echo "adb not found. Install Android platform-tools first." >&2; exit 1; }

sh_tv() { "$ADB" -s "$HOST" shell "$@" 2>&1 | tr -d '\r'; }

echo "Connecting to $HOST (accept the prompt on the TV the first time)..."
"$ADB" connect "$HOST" >/dev/null
"$ADB" -s "$HOST" wait-for-device

MODEL="$(sh_tv getprop ro.product.model)"
OS="$(sh_tv getprop ro.build.version.name)"
echo "Device: ${MODEL:-unknown} | ${OS:-unknown OS}"
echo

# Back up the current state before touching anything.
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP="$ROOT/backups/$STAMP"
mkdir -p "$BACKUP"
sh_tv pm list packages --user 0 | sed 's/^package://' | sort > "$BACKUP/installed.txt"
sh_tv pm list packages -d --user 0 | sed 's/^package://' | sort > "$BACKUP/disabled-before.txt"

ok=0; would=0; skip=0; prot=0; fail=0
DONE_LOG="$BACKUP/disabled-by-firetv-kit.txt"
: > "$DONE_LOG"

for list in "${LISTS[@]}"; do
  [[ -f "$list" ]] || list="$ROOT/lists/$list"
  [[ -f "$list" ]] || { echo "List not found: $list" >&2; exit 1; }
  echo "== $(basename "$list")"
  while IFS= read -r line; do
    pkg="${line%%#*}"; pkg="${pkg//[[:space:]]/}"
    [[ -n "$pkg" ]] || continue
    if ! grep -qx "$pkg" "$BACKUP/installed.txt"; then
      printf '  %-9s %s\n' "absent" "$pkg"; skip=$((skip+1)); continue
    fi
    if grep -qx "$pkg" "$BACKUP/disabled-before.txt"; then
      printf '  %-9s %s\n' "already" "$pkg"; skip=$((skip+1)); continue
    fi
    if [[ $APPLY -eq 0 ]]; then
      printf '  %-9s %s\n' "would" "$pkg"; would=$((would+1)); continue
    fi
    out="$(sh_tv pm disable-user --user 0 "$pkg")"
    if [[ "$out" == *"new state: disabled-user"* ]]; then
      printf '  %-9s %s\n' "OK" "$pkg"; echo "$pkg" >> "$DONE_LOG"; ok=$((ok+1))
    elif [[ "$out" == *SecurityException* || "$out" == *protected* ]]; then
      printf '  %-9s %s\n' "protected" "$pkg"; prot=$((prot+1))
    else
      printf '  %-9s %s  (%s)\n' "FAIL" "$pkg" "$out"; fail=$((fail+1))
    fi
  done < "$list"
  echo
done

if [[ $APPLY -eq 0 ]]; then
  echo "Dry run: $would to disable, $skip skipped. Nothing was changed."
  echo "Run again with --apply to disable them."
  rm -rf "$BACKUP"
else
  echo "Done: $ok disabled, $prot protected by Fire OS, $fail failed, $skip skipped."
  echo "Backup and undo log: backups/$STAMP/"
  echo "Undo with: scripts/restore.sh ${HOST%:5555} backups/$STAMP/disabled-by-firetv-kit.txt"
  if [[ $ok -gt 0 ]]; then echo "Reboot the stick to apply everything: adb -s $HOST reboot"; fi
fi
