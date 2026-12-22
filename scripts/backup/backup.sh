#!/usr/bin/env bash
# Sauvegarde quotidienne chiffrée Dofight : base PostgreSQL complète, fichiers Storage
# du bucket fight-screenshots, rôles et inventaire. Aucun secret n'est écrit dans le dépôt.
#
# Variables principales (voir docs/SAUVEGARDES.md) :
#   BACKUP_DATABASE_URL, BACKUP_AGE_RECIPIENT, BACKUP_S3_URI, BACKUP_S3_ENDPOINT,
#   BACKUP_S3_REGION, BACKUP_S3_ACCESS_KEY_ID, BACKUP_S3_SECRET_ACCESS_KEY,
#   SUPABASE_STORAGE_S3_ENDPOINT, SUPABASE_STORAGE_S3_REGION, SUPABASE_STORAGE_BUCKET,
#   SUPABASE_STORAGE_S3_ACCESS_KEY_ID, SUPABASE_STORAGE_S3_SECRET_ACCESS_KEY, BACKUP_LABEL.
# Mode test local uniquement : BACKUP_LOCAL_DIR (et éventuellement BACKUP_STORAGE_TEST_DIR,
#   BACKUP_DATE, BACKUP_FORCE_WEEKLY=1, BACKUP_DAILY_KEEP, BACKUP_WEEKLY_KEEP).

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=scripts/backup/lib.sh
. "$SCRIPT_DIR/lib.sh"

START_TS="$(date +%s)"
WORK=""
PG_STARTED=0

cleanup() {
	if [ -n "$WORK" ] && [ -d "$WORK" ]; then rm -rf -- "$WORK"; fi
}
on_error() {
	log "Échec de la sauvegarde (ligne $1)."
}
trap cleanup EXIT
trap 'on_error $LINENO' ERR

require_cmd pg_dump psql age jq sha256sum tar date
require_env BACKUP_DATABASE_URL BACKUP_AGE_RECIPIENT
[[ "$BACKUP_AGE_RECIPIENT" == age1* ]] || die "BACKUP_AGE_RECIPIENT doit être une clé publique age (age1…)."
detect_destination

if [ "$DEST_MODE" = "local" ]; then
	mkdir -p -- "$BACKUP_LOCAL_DIR"
fi

BUCKET="${SUPABASE_STORAGE_BUCKET:-fight-screenshots}"
STORAGE_MODE="supabase-s3"
if [ -n "${BACKUP_STORAGE_TEST_DIR:-}" ]; then
	[ "$DEST_MODE" = "local" ] || die "BACKUP_STORAGE_TEST_DIR n'est autorisé qu'avec BACKUP_LOCAL_DIR (test local)."
	[ -d "$BACKUP_STORAGE_TEST_DIR" ] || die "BACKUP_STORAGE_TEST_DIR introuvable."
	STORAGE_MODE="test-dir"
else
	require_env SUPABASE_STORAGE_S3_ENDPOINT SUPABASE_STORAGE_S3_ACCESS_KEY_ID SUPABASE_STORAGE_S3_SECRET_ACCESS_KEY
	require_cmd aws
fi

TODAY_UTC="$(date -u +%Y-%m-%d)"
if [ -n "${BACKUP_DATE:-}" ]; then
	[ "$DEST_MODE" = "local" ] || die "BACKUP_DATE n'est autorisé qu'en mode test local (BACKUP_LOCAL_DIR)."
	valid_day "$BACKUP_DATE" || die "BACKUP_DATE invalide (AAAA-MM-JJ attendu)."
	DAY="$BACKUP_DATE"
else
	DAY="$TODAY_UTC"
fi
if [ "${BACKUP_FORCE_WEEKLY:-0}" = "1" ]; then
	[ "$DEST_MODE" = "local" ] || die "BACKUP_FORCE_WEEKLY n'est autorisé qu'en mode test local (BACKUP_LOCAL_DIR)."
fi
DAILY_KEEP="${BACKUP_DAILY_KEEP:-30}"
WEEKLY_KEEP="${BACKUP_WEEKLY_KEEP:-14}"
[[ "$DAILY_KEEP" =~ ^[0-9]+$ ]] && [ "$DAILY_KEEP" -ge 1 ] || die "BACKUP_DAILY_KEEP doit être un entier positif."
[[ "$WEEKLY_KEEP" =~ ^[0-9]+$ ]] && [ "$WEEKLY_KEEP" -ge 1 ] || die "BACKUP_WEEKLY_KEEP doit être un entier positif."
LABEL="${BACKUP_LABEL:-dofight}"
[[ "$LABEL" =~ ^[A-Za-z0-9._-]{1,40}$ ]] || die "BACKUP_LABEL invalide."

CREATED_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/dofight-backup.XXXXXX")"

export PGCONNECT_TIMEOUT=30
export PGAPPNAME=dofight-backup

log "Début de la sauvegarde ($LABEL, journée $DAY, destination $DEST_MODE, stockage $STORAGE_MODE)."

# 1. Dump PostgreSQL complet (schémas public, auth, storage, migrations, données et ACL).
DB_START="$(date +%s)"
pg_dump --format=custom --dbname="$BACKUP_DATABASE_URL" --file="$WORK/database.dump"
DB_DUMP_SECONDS=$(($(date +%s) - DB_START))
PLAIN_DB_SIZE="$(file_size "$WORK/database.dump")"
PLAIN_DB_SHA="$(sha256_file "$WORK/database.dump")"
log "Dump PostgreSQL terminé en ${DB_DUMP_SECONDS}s (${PLAIN_DB_SIZE} octets avant chiffrement)."

# 2. Métadonnées de contrôle : versions, compteurs, schéma, rôles, objets Storage déclarés.
SERVER_VERSION="$(psql --dbname="$BACKUP_DATABASE_URL" --no-psqlrc --quiet --tuples-only --no-align --set=ON_ERROR_STOP=1 --command="show server_version")"
psql --dbname="$BACKUP_DATABASE_URL" --no-psqlrc --quiet --tuples-only --no-align --set=ON_ERROR_STOP=1 >"$WORK/roles.sql" <<'SQL'
select format(
  'do $dofight$ begin if not exists (select 1 from pg_roles where rolname = %L) then create role %I nologin noinherit; end if; end $dofight$;',
  rolname, rolname
)
from pg_roles
where rolname not like 'pg\_%' and rolname <> 'postgres'
order by rolname;
SQL
PLAIN_ROLES_SHA="$(sha256_file "$WORK/roles.sql")"

COUNTS_JSON="$(psql --dbname="$BACKUP_DATABASE_URL" --no-psqlrc --quiet --tuples-only --no-align --set=ON_ERROR_STOP=1 <<'SQL'
select json_build_object(
  'auth_users', (select count(*) from auth.users),
  'auth_identities', (select count(*) from auth.identities),
  'profiles', (select count(*) from public.profiles),
  'fights', (select count(*) from public.fights),
  'encounters', (select count(*) from public.encounters),
  'storage_objects', (select count(*) from storage.objects),
  'support_entries', (select count(*) from public.support_entries),
  'notifications', (select count(*) from public.user_notifications)
);
SQL
)"

SCHEMA_JSON="$(psql --dbname="$BACKUP_DATABASE_URL" --no-psqlrc --quiet --tuples-only --no-align --set=ON_ERROR_STOP=1 <<'SQL'
select json_build_object(
  'public_tables', (
    select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
  ),
  'public_rls_tables', (
    select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
  ),
  'public_policies', (select count(*) from pg_policies where schemaname = 'public'),
  'storage_buckets', (select count(*) from storage.buckets),
  'delete_own_account_present', exists(
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'delete_own_account'
  ),
  'audit_guard_present', coalesce((
    select position('dofight.account_deletion' in pg_get_functiondef(p.oid)) > 0
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'delete_own_account'
  ), false)
);
SQL
)"
jq -e . >/dev/null <<<"$COUNTS_JSON" || die "Compteurs de base illisibles."
jq -e . >/dev/null <<<"$SCHEMA_JSON" || die "Contrôles de schéma illisibles."

psql --dbname="$BACKUP_DATABASE_URL" --no-psqlrc --quiet --tuples-only --no-align --set=ON_ERROR_STOP=1 --set=bucket="$BUCKET" >"$WORK/db-storage.json" <<'SQL'
select coalesce(
  json_agg(json_build_object('path', name, 'size', coalesce((metadata->>'size')::bigint, 0)) order by name),
  '[]'::json
)
from storage.objects
where bucket_id = :'bucket';
SQL
jq -e 'type == "array"' "$WORK/db-storage.json" >/dev/null || die "Liste storage.objects illisible."

# 3. Copie des fichiers du bucket Storage.
mkdir -p -- "$WORK/storage"
storage_aws() {
	local session="${SUPABASE_STORAGE_S3_SESSION_TOKEN:-}"
	if [[ -n "${BACKUP_STORAGE_OPERATOR_REF:-}" ]]; then
		local ref="$BACKUP_STORAGE_OPERATOR_REF"
		[[ "$ref" =~ ^[a-z0-9]{20}$ && "$SUPABASE_STORAGE_S3_ENDPOINT" == "https://$ref.storage.supabase.co/storage/v1/s3" ]] || die 'Destination Storage incohérente.'
		session=$(supabase projects api-keys --remote="$ref" -o json 2>/dev/null | jq -er '.[]|select(.name=="service_role")|.api_key') || die 'Session de sauvegarde indisponible.'
		[[ "$session" == eyJ* ]] || die 'Session Storage invalide.'
	fi
	AWS_ACCESS_KEY_ID="$SUPABASE_STORAGE_S3_ACCESS_KEY_ID" \
		AWS_SECRET_ACCESS_KEY="$SUPABASE_STORAGE_S3_SECRET_ACCESS_KEY" \
		AWS_SESSION_TOKEN="$session" \
		AWS_DEFAULT_REGION="${SUPABASE_STORAGE_S3_REGION:-eu-west-3}" \
		AWS_REGION="${SUPABASE_STORAGE_S3_REGION:-eu-west-3}" \
		AWS_S3_ADDRESSING_STYLE=path \
		AWS_REQUEST_CHECKSUM_CALCULATION=when_required \
		AWS_RESPONSE_CHECKSUM_VALIDATION=when_required \
		AWS_PAGER="" \
		aws --endpoint-url "$SUPABASE_STORAGE_S3_ENDPOINT" --no-cli-pager "$@"
}
CONSISTENCY_CHECKED=false
if [ "$STORAGE_MODE" = "test-dir" ]; then
	cp -a -- "$BACKUP_STORAGE_TEST_DIR/." "$WORK/storage/"
else
	log "Copie du bucket Storage $BUCKET via S3."
	storage_aws s3 sync --only-show-errors --no-progress "s3://$BUCKET" "$WORK/storage"
	CONSISTENCY_CHECKED=true
fi

(cd "$WORK/storage" && find . -type f -printf '%P\n') | LC_ALL=C sort >"$WORK/storage-files.txt"
: >"$WORK/storage-meta.tsv"
STORAGE_TOTAL_BYTES=0
while IFS= read -r rel; do
	[ -n "$rel" ] || continue
	abs="$WORK/storage/$rel"
	size="$(file_size "$abs")"
	hash="$(sha256_file "$abs")"
	STORAGE_TOTAL_BYTES=$((STORAGE_TOTAL_BYTES + size))
	printf '%s\t%s\t%s\n' "$rel" "$size" "$hash" >>"$WORK/storage-meta.tsv"
done <"$WORK/storage-files.txt"
OBJECT_COUNT="$(wc -l <"$WORK/storage-files.txt" | tr -d ' ')"
jq -R -s 'split("\n") | map(select(length > 0) | split("\t") | { path: .[0], size: (.[1] | tonumber), sha256: .[2] })' "$WORK/storage-meta.tsv" >"$WORK/storage-objects.json"

if [ "$CONSISTENCY_CHECKED" = "true" ]; then
	jq -r '.[].path' "$WORK/db-storage.json" | LC_ALL=C sort >"$WORK/db-storage-paths.txt"
	DB_OBJECT_COUNT="$(wc -l <"$WORK/db-storage-paths.txt" | tr -d ' ')"
	if ! cmp -s "$WORK/db-storage-paths.txt" "$WORK/storage-files.txt"; then
		die "Incohérence entre storage.objects ($DB_OBJECT_COUNT chemins) et les fichiers copiés ($OBJECT_COUNT) : sauvegarde refusée."
	fi
	jq -R -s 'split("\n") | map(select(length > 0) | split("\t") | { key: .[0], value: (.[1] | tonumber) }) | from_entries' "$WORK/storage-meta.tsv" >"$WORK/storage-size-map.json"
	SIZE_MISMATCH="$(jq --slurpfile sizes "$WORK/storage-size-map.json" '[.[] | select(.size > 0 and .size != ($sizes[0][.path] // -1))] | length' "$WORK/db-storage.json")"
	[ "$SIZE_MISMATCH" = "0" ] || die "Tailles incohérentes entre storage.objects et les fichiers copiés ($SIZE_MISMATCH objet(s))."
fi

tar --sort=name --mtime='1970-01-01 00:00:00 UTC' --owner=0 --group=0 --numeric-owner -C "$WORK/storage" -cf "$WORK/storage.tar" .
rm -rf -- "$WORK/storage"
log "Storage copié : ${OBJECT_COUNT} objet(s), ${STORAGE_TOTAL_BYTES} octets."

# 4. Chiffrement age des fichiers sensibles.
encrypt_plain() {
	local name="$1"
	age --encrypt --recipient "$BACKUP_AGE_RECIPIENT" --output "$WORK/$name.age" "$WORK/$name"
}
encrypt_plain database.dump
encrypt_plain storage.tar
encrypt_plain roles.sql

file_meta() {
	local name="$1"
	jq -n --arg path "$name" --argjson size "$(file_size "$WORK/$name")" --arg sha256 "$(sha256_file "$WORK/$name")" '{ path: $path, size: $size, sha256: $sha256 }'
}
FILE_DB="$(file_meta database.dump.age)"
FILE_STORAGE="$(file_meta storage.tar.age)"
FILE_ROLES="$(file_meta roles.sql.age)"

# 5. Inventaire chiffré (chemins, tailles, empreintes, contrôles) puis résumé public non sensible.
jq -n \
	--arg created_at "$CREATED_AT" \
	--arg date "$DAY" \
	--arg label "$LABEL" \
	--arg server_version "$SERVER_VERSION" \
	--arg storage_mode "$STORAGE_MODE" \
	--arg bucket "$BUCKET" \
	--argjson consistency_checked "$CONSISTENCY_CHECKED" \
	--argjson dump_seconds "$DB_DUMP_SECONDS" \
	--argjson plain_size "$PLAIN_DB_SIZE" \
	--arg plain_sha256 "$PLAIN_DB_SHA" \
	--arg plain_roles_sha256 "$PLAIN_ROLES_SHA" \
	--argjson counts "$COUNTS_JSON" \
	--argjson schema "$SCHEMA_JSON" \
	--argjson object_count "$OBJECT_COUNT" \
	--argjson total_size "$STORAGE_TOTAL_BYTES" \
	--slurpfile objects "$WORK/storage-objects.json" \
	--argjson file_db "$FILE_DB" \
	--argjson file_storage "$FILE_STORAGE" \
	--argjson file_roles "$FILE_ROLES" \
	'{
		version: 1,
		created_at: $created_at,
		date: $date,
		label: $label,
		source: {
			server_version: $server_version,
			storage_mode: $storage_mode,
			storage_bucket: $bucket,
			consistency_checked: $consistency_checked
		},
		database: {
			archive: "database.dump.age",
			plain_size: $plain_size,
			plain_sha256: $plain_sha256,
			dump_seconds: $dump_seconds,
			counts: $counts,
			schema: $schema,
			roles_archive: "roles.sql.age",
			plain_roles_sha256: $plain_roles_sha256
		},
		storage: {
			archive: "storage.tar.age",
			object_count: $object_count,
			total_size: $total_size,
			objects: $objects[0]
		},
		files: [$file_db, $file_storage, $file_roles]
	}' >"$WORK/inventory.json"
encrypt_plain inventory.json
FILE_INVENTORY="$(file_meta inventory.json.age)"

# Retire les fichiers en clair du répertoire temporaire dès que possible.
rm -f -- "$WORK/database.dump" "$WORK/storage.tar" "$WORK/roles.sql" "$WORK/inventory.json" "$WORK/storage-meta.tsv" "$WORK/storage-objects.json" "$WORK/storage-size-map.json" "$WORK/storage-files.txt" "$WORK/db-storage.json" "$WORK/db-storage-paths.txt"

jq -n \
	--arg created_at "$CREATED_AT" \
	--arg date "$DAY" \
	--arg label "$LABEL" \
	--argjson file_db "$FILE_DB" \
	--argjson file_storage "$FILE_STORAGE" \
	--argjson file_roles "$FILE_ROLES" \
	--argjson file_inventory "$FILE_INVENTORY" \
	--argjson object_count "$OBJECT_COUNT" \
	--argjson total_size "$STORAGE_TOTAL_BYTES" \
	--argjson counts "$COUNTS_JSON" \
	--argjson consistency_checked "$CONSISTENCY_CHECKED" \
	--arg json_daily_keep "$DAILY_KEEP" \
	--argjson json_weekly_keep "$WEEKLY_KEEP" \
	'{
		version: 1,
		complete: true,
		created_at: $created_at,
		date: $date,
		label: $label,
		files: [$file_db, $file_storage, $file_roles, $file_inventory],
		storage_object_count: $object_count,
		storage_total_bytes: $total_size,
		database_counts: $counts,
		consistency_checked: $consistency_checked,
		retention: {
			daily_copies: ($json_daily_keep | tonumber),
			weekly_copies: $json_weekly_keep,
			daily_max_age_hours: 26
		}
	}' >"$WORK/summary.json"

# 6. Envoi vers la destination : fichiers chiffrés d'abord, résumé en dernier.
send_prefix() {
	local prefix="$1"
	local name
	for name in database.dump.age storage.tar.age roles.sql.age inventory.json.age; do
		dest_put "$WORK/$name" "$prefix/$name"
	done
	dest_put "$WORK/summary.json" "$prefix/summary.json"
}
send_prefix "daily/$DAY"

WEEKLY_COPIED=false
if [ "$(date -u -d "$DAY" +%u)" = "7" ] || [ "${BACKUP_FORCE_WEEKLY:-0}" = "1" ]; then
	WEEKLY_KEY="$(date -u -d "$DAY" +%G-S%V)"
	[[ "$WEEKLY_KEY" =~ ^[0-9]{4}-S[0-9]{2}$ ]] || die "Clé hebdomadaire invalide."
	send_prefix "weekly/$WEEKLY_KEY"
	WEEKLY_COPIED=true
fi

# 7. Rétention : 30 copies quotidiennes et 14 copies hebdomadaires (environ 3 mois).
prune_parent() {
	local parent="$1"
	local regex="$2"
	local keep="$3"
	local protected="$4"
	local prefixes=()
	mapfile -t prefixes < <(dest_list_prefixes "$parent" "$regex")
	local count="${#prefixes[@]}"
	[ "$count" -gt "$keep" ] || return 0
	local old
	for old in "${prefixes[@]:0:$((count - keep))}"; do
		[ "$old" != "$protected" ] || continue
		log "Rétention : suppression de $parent/$old"
		dest_delete_prefix "$parent/$old/"
	done
}
prune_parent "daily" '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' "$DAILY_KEEP" "$DAY"
if [ "$WEEKLY_COPIED" = "true" ]; then
	prune_parent "weekly" '^[0-9]{4}-S[0-9]{2}$' "$WEEKLY_KEEP" "$WEEKLY_KEY"
fi

TOTAL_SECONDS=$(($(date +%s) - START_TS))
log "Sauvegarde terminée en ${TOTAL_SECONDS}s : daily/$DAY ($OBJECT_COUNT objet(s) Storage, ${STORAGE_TOTAL_BYTES} octets)."
if [ "$WEEKLY_COPIED" = "true" ]; then
	log "Copie hebdomadaire écrite : weekly/$WEEKLY_KEY."
fi
