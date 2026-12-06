#!/usr/bin/env bash
# Reproduce CI shell behavior with stub commands; no network or credentials.
set -euo pipefail
for base in 0 1; do
  for detail in 0 2; do
    actual=0
    output=$(bash -e -o pipefail -c '
      base() { printf "BASE\\n"; return "$1"; }
      enrich() { printf "ENRICH\\n"; return "$1"; }
      status=0
      base "$1" || status=$?
      enrich "$2"
      exit "$status"
    ' _ "$base" "$detail") || actual=$?
    expected=$base
    if [ "$detail" != 0 ]; then expected=$detail; fi
    if [[ "$actual" != "$expected" || "$output" != "$(printf '%s\n' BASE ENRICH)" ]]; then
      printf 'history pipeline base=%s detail=%s: expected status %s, got %s; output=%q\n' \
        "$base" "$detail" "$expected" "$actual" "$output" >&2
      exit 1
    fi
  done
done
printf 'Four history pipeline exit-status cases passed.\n'
