#!/bin/sh
# Copie à chaud de la base SQLite du jeu dans ./backups (14 dernières gardées, ~quelques centaines de Ko chacune).
#   docker/backup-db.sh                  à la main
#   17 4 * * * /srv/uta/docker/backup-db.sh   dans la crontab
set -eu
cd "$(dirname "$0")/.."
DIR="${BACKUP_DIR:-backups}"
KEEP="${KEEP:-14}"
mkdir -p "$DIR"
NAME="uta-$(date +%Y-%m-%d_%H%M%S).db"
# La copie est faite par SQLite lui-même (cohérente même si quelqu'un joue), dans /tmp du conteneur.
docker compose exec -T app node -e "
const D = require('better-sqlite3');
new D('/data/uta.db', { readonly: true }).backup('/tmp/$NAME').then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
"
# `docker cp` ne voit pas le /tmp du conteneur (tmpfs en mémoire) : on lit le fichier par exec.
docker compose exec -T app cat "/tmp/$NAME" > "$DIR/$NAME"
docker compose exec -T app rm -f "/tmp/$NAME"
gzip -9 "$DIR/$NAME"
ls -1t "$DIR"/uta-*.db.gz | tail -n +"$((KEEP + 1))" | xargs -r rm -f
echo "Sauvegarde : $DIR/$NAME.gz"
