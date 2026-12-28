#!/bin/bash
# Checks a running server with artist names that are easy to get wrong.
# Usage: API_KEY=... tests/smoke.sh [base-url]
set -u
: "${API_KEY:?Set API_KEY first}"
base_url="${1:-http://localhost:8788}"

artists=(
  "30 Seconds To Mars"
  "The All-American Rejects"
  "Florence + The Machine"
  "Frankie Goes To Hollywood"
  "Bruce Hornsby & The Range"
  "Mumford & Sons"
  "Peter Bjorn and John"
  "Foo Fighters"
  "Guns N' Roses"
  "Orchestral Manoeuvres in the Dark"
)

failed=0

# Without a key, the API must refuse.
status=$(curl -s --max-time 15 -o /dev/null -w '%{http_code}' \
  "$base_url/api/album-cover?artist=adele")
if [ "$status" = 401 ]; then
  echo "[+] refused without a key"
else
  echo "[-] expected 401 without a key, got HTTP $status"
  failed=1
fi

for artist in "${artists[@]}"; do
  # The key goes through stdin so that it doesn't show up in the process list.
  status=$(printf 'header = "x-api-key: %s"\n' "$API_KEY" |
    curl -s --max-time 15 --config - -G --data-urlencode "artist=$artist" \
      -o /dev/null -w '%{http_code}' "$base_url/api/album-cover")

  if [ "$status" = 200 ]; then
    echo "[+] $artist"
  else
    echo "[-] $artist (HTTP $status)"
    failed=1
  fi
done
exit $failed
