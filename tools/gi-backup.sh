#!/bin/bash
# Tägliche Sicherung der GI-Datenbank (Container gi-postgres, DB gi).
# Muster wie erp-hirn/backup/backup.sh: pg_dump -Fc, gpg AES256, SHA256SUMS,
# Aufbewahrung täglich/wöchentlich/monatlich, LETZTE_SICHERUNG.txt.
# Dump, Prüfung und Verschlüsselung laufen IM Container (der Mac hat kein gpg);
# auf dem Mac landet nur die verschlüsselte Datei.
# Passwort: dasselbe BACKUP_PASSPHRASE wie erp-hirn (aus erp-hirn/.env), damit
# alle Sicherungen mit einem Passwort wiederherstellbar sind.
# Aufruf: gi-backup.sh now   (sofort)  |  gi-backup.sh check  (nur wenn heute noch keine)
# Gestartet stündlich per ~/Library/LaunchAgents/de.bowlsrolls.gi-sicherung.plist (check),
# Log: ~/Library/Logs/gi-sicherung.log. Ziele brauchen die Markierungsdatei .gi-backup-ziel.
set -uo pipefail
umask 077

ERP_ENV=${ERP_ENV:-$HOME/Projects/erp-hirn/.env}
TARGETS=("$HOME/ERP-Sicherungen/gi" "$HOME/Dropbox/Projekte/WWS/Datensicherung gi")
KEEP_DAILY=14 KEEP_WEEKLY=8 KEEP_MONTHLY=24
export PATH="$HOME/.docker/bin:/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin"

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') gi-backup: $*"; }

# Wert wie docker compose ihn liest: letzte Zeile gewinnt, umschließende Quotes weg
BACKUP_PASSPHRASE=$(sed -n 's/^BACKUP_PASSPHRASE=//p' "$ERP_ENV" 2>/dev/null | tail -1 | sed -e 's/^"\(.*\)"$/\1/' -e "s/^'\(.*\)'$/\1/")
export BACKUP_PASSPHRASE

prune() {  # prune <ordner> <anzahl>: behält die neuesten <anzahl> Sicherungssätze
  local dir=$1 keep=$2
  ls -1 "$dir" 2>/dev/null | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{4}' | sort -u -r | tail -n +$((keep + 1)) |
    while read -r stamp; do rm -f "$dir"/*"$stamp"*; log "entfernt (Aufbewahrung): $(basename "$dir")/$stamp"; done
}

# Läuft im Container: Dump nach /tmp, Schema-Plausibilität, verschlüsselt nach stdout, Klartext weg.
IN_CONTAINER='set -o pipefail; d=$(mktemp /tmp/gi.XXXXXX) || exit 1; trap "rm -f $d" EXIT
pg_dump -Fc -U gi -d gi -f "$d" &&
pg_restore --list "$d" | grep -q "TABLE public workspace_configs" &&
export GNUPGHOME=$(mktemp -d) &&
gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 --symmetric --cipher-algo AES256 -o - "$d" 3<<<"$BACKUP_PASSPHRASE"'

run_backup() {  # run_backup <ziel>
  local TARGET=$1 stamp tmp week month
  stamp=$(date +%Y-%m-%d_%H%M)
  tmp="$TARGET/.tmp_$stamp"
  mkdir -p "$tmp" "$TARGET/daily" "$TARGET/weekly" "$TARGET/monthly" || return 1
  if ! docker exec -i -e BACKUP_PASSPHRASE gi-postgres bash -c "$IN_CONTAINER" > "$tmp/gi_$stamp.dump.gpg" ||
     [ ! -s "$tmp/gi_$stamp.dump.gpg" ]; then
    log "FEHLER: Sicherung in $TARGET fehlgeschlagen – nichts übernommen"; rm -rf "$tmp"; return 1
  fi
  (cd "$tmp" && shasum -a 256 ./*_"$stamp".*.gpg > "SHA256SUMS_$stamp")
  mv "$tmp"/* "$TARGET/daily/" && rmdir "$tmp"

  week=$(date +%G-W%V); month=$(date +%Y-%m)
  if ! grep -qs "^$week$" "$TARGET/weekly/.perioden"; then
    cp "$TARGET/daily/"*"$stamp"* "$TARGET/weekly/" && echo "$week" >> "$TARGET/weekly/.perioden"; fi
  if ! grep -qs "^$month$" "$TARGET/monthly/.perioden"; then
    cp "$TARGET/daily/"*"$stamp"* "$TARGET/monthly/" && echo "$month" >> "$TARGET/monthly/.perioden"; fi

  prune "$TARGET/daily" "$KEEP_DAILY"; prune "$TARGET/weekly" "$KEEP_WEEKLY"; prune "$TARGET/monthly" "$KEEP_MONTHLY"
  echo "$(date '+%Y-%m-%dT%H:%M:%S%z') OK $stamp $(du -sh "$TARGET" | cut -f1)" > "$TARGET/LETZTE_SICHERUNG.txt"
  log "OK: Sicherung $stamp in $TARGET ($(du -h "$TARGET/daily/gi_$stamp.dump.gpg" | cut -f1), verschlüsselt)"
}

target_ok() {  # Schutz vor Schreiben ins Leere: Markierungsdatei muss da sein
  [ -f "$1/.gi-backup-ziel" ] || { log "Ziel $1 nicht verfügbar ($1/.gi-backup-ziel fehlt) – übersprungen"; return 1; }
}

if [ -z "$BACKUP_PASSPHRASE" ]; then
  log "FEHLER: BACKUP_PASSPHRASE nicht in $ERP_ENV – keine Sicherung, unverschlüsselt wird nicht gesichert"; exit 1
fi
case "${1:-check}" in
  now)   for t in "${TARGETS[@]}"; do target_ok "$t" && run_backup "$t"; done ;;
  check) for t in "${TARGETS[@]}"; do
           if target_ok "$t" && ! ls "$t/daily/gi_$(date +%Y-%m-%d)_"*.dump.gpg > /dev/null 2>&1; then run_backup "$t"; fi
         done ;;
  *) echo "Aufruf: $0 now|check" >&2; exit 2 ;;
esac
