#!/usr/bin/env bash
# Copie sur un poste Linux indépendant. Installer une copie relue hors du dépôt.
set -euo pipefail
umask 077
cd "$HOME/.local/share/dofight-backup"
export PATH="$PWD/tools/node_modules/.bin:$PWD/aws:$PWD/bin:$HOME/go/bin:/usr/bin"
exec 9>.lock
flock -n 9 || exit 1
export TMPDIR
TMPDIR=$(mktemp -d)
server=""
cleanup() {
	if [ -n "$server" ]; then kill "$server" 2>/dev/null || true; wait "$server" || true; fi
	rm -rf -- "$TMPDIR"
}
trap cleanup EXIT
unset AWS_SESSION_TOKEN AWS_PROFILE BACKUP_LOCAL_DIR BACKUP_STORAGE_TEST_DIR
export AWS_CONFIG_FILE="$TMPDIR/config" AWS_SHARED_CREDENTIALS_FILE=/dev/null
printf '[default]\ns3 =\n  addressing_style = path\n' >"$AWS_CONFIG_FILE"
export BACKUP_AGE_RECIPIENT
BACKUP_AGE_RECIPIENT=$(cat recipient)
[[ "$BACKUP_AGE_RECIPIENT" == age1* ]]
[ -d store/dofight ] && [ -O store/dofight ] || exit 1
if [ "$(df -Pk store | awk 'END {print $4}')" -lt 3145728 ]; then
	echo 'Sauvegarde suspendue, moins de 3 Gio libres.' >&2
	exit 1
fi

# Clés locales éphémères, aucune écoute sur le réseau extérieur.
port=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])')
export BACKUP_S3_ACCESS_KEY_ID BACKUP_S3_SECRET_ACCESS_KEY
BACKUP_S3_ACCESS_KEY_ID=$(openssl rand -hex 12)
BACKUP_S3_SECRET_ACCESS_KEY=$(openssl rand -hex 24)
export BACKUP_S3_REGION=us-east-1 BACKUP_S3_ENDPOINT="http://127.0.0.1:$port"
RCLONE_AUTH_KEY="\"$BACKUP_S3_ACCESS_KEY_ID,$BACKUP_S3_SECRET_ACCESS_KEY\"" \
	rclone serve s3 "$PWD/store" --config /dev/null --addr "127.0.0.1:$port" >"$TMPDIR/server.log" 2>&1 &
server=$!
for i in {1..50}; do
	kill -0 "$server"
	status=$(curl --noproxy '*' -s -o /dev/null -w '%{http_code}' "$BACKUP_S3_ENDPOINT/" || true)
	[[ "$status" == 403 || "$status" == 401 ]] && break
	sleep 0.1
done
[[ "$status" == 403 || "$status" == 401 ]] || { echo 'Accès anonyme non refusé ou serveur indisponible.' >&2; exit 1; }
kill -0 "$server"

case "${1:-}" in
	--exercice)
		# Jeu déjà chiffré issu du staging, isolé du préfixe de production.
		export BACKUP_S3_URI=s3://dofight/exercice
		source ./lib.sh
		detect_destination
		for file in "${2:?Répertoire de copie attendu}"/daily/*/{*.age,summary.json}; do
			dest_put "$file" "daily/$(basename "$(dirname "$file")")/$(basename "$file")"
		done
		bash verify.sh
		BACKUP_AGE_IDENTITY="$HOME/dofight-backup-identity.txt" bash restore-local.sh
		;;
	--production)
		export BACKUP_S3_URI=s3://dofight/production BACKUP_LABEL=production
		# Extraire uniquement les paramètres nécessaires, sans les écrire ni les journaliser.
		mapfile -t settings < <(vercel env run -e production -- node -e '
			const ref = "kxjwnauxlysevrqeozfv";
			const db = new URL(process.env.POSTGRES_URL_NON_POOLING);
			const key = process.env.SUPABASE_ANON_KEY;
			if (db.username !== "postgres."+ref || !db.hostname.endsWith(".pooler.supabase.com") ||
				db.port !== "5432" || db.pathname !== "/postgres" || !db.password ||
				process.env.SUPABASE_URL !== "https://"+ref+".supabase.co" || !key?.startsWith("eyJ")) process.exit(1);
			console.log(db.hostname, decodeURIComponent(db.password), key);
		')
		[[ ${#settings[@]} == 1 ]] || { echo 'Configuration de production indisponible.' >&2; exit 1; }
		read -r PGHOST PGPASSWORD anon <<<"${settings[0]}"
		unset settings
		[[ "$PGHOST" == *.pooler.supabase.com && "$anon" == eyJ* ]]
		ref=kxjwnauxlysevrqeozfv
		export PGHOST PGPASSWORD PGPORT=5432 PGUSER="postgres.$ref" PGSSLMODE=require
		export PGOPTIONS='-c default_transaction_read_only=on' BACKUP_DATABASE_URL=postgres
		export SUPABASE_STORAGE_S3_ACCESS_KEY_ID="$ref" SUPABASE_STORAGE_S3_SECRET_ACCESS_KEY="$anon"
		# La CLI opérateur ne sera utilisée que par storage_aws sur ce poste.
		export BACKUP_STORAGE_OPERATOR_REF="$ref" SUPABASE_STORAGE_S3_REGION=eu-west-3
		export SUPABASE_STORAGE_S3_ENDPOINT="https://$ref.storage.supabase.co/storage/v1/s3"
		bash backup.sh
		unset PGPASSWORD
		bash verify.sh
		;;
	*) echo 'Utiliser --exercice <répertoire> ou --production.' >&2; exit 1 ;;
esac
