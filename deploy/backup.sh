#!/usr/bin/env bash
set -euo pipefail
umask 077
dir="$HOME/eyocode"
db="$dir/shared/data/studio.sqlite"
test -f "$db"
mkdir -p "$dir/backups"
dest="$dir/backups/studio-$(date -u +%Y%m%dT%H%M%SZ).sqlite"
sqlite3 "$db" ".backup '$dest'"
test "$(sqlite3 "$dest" 'PRAGMA integrity_check')" = ok
echo "Verified $dest"
