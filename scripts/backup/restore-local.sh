#!/usr/bin/env bash
# Restaure une sauvegarde chiffrée Dofight dans un cluster PostgreSQL local jetable.
# Sert aux exercices de restauration d'un jeu fictif ou d'une copie isolée, jamais à la production.
#
# Prérequis : binaires serveur PostgreSQL (initdb, pg_ctl, postgres) et client (psql, pg_restore,
# createdb) dans le PATH, plus age, jq, sha256sum, tar. Aucun accès à la production n'est utilisé.
# La clé privée age est lue depuis le fichier BACKUP_AGE_IDENTITY (jamais dans le dépôt).
#
# Usage : restore-local.sh [--date AAAA-MM-JJ] [--keep]
#   --date  journée à restaurer (par défaut : la plus récente sauvegarde quotidienne)
#   --keep  laisse le cluster jetable démarré et affiche son chemin (nettoyage manuel ensuite)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=scripts/backup/lib.sh
. "$SCRIPT_DIR/lib.sh"

DAY=""
KEEP=0
while [ "$#" -gt 0 ]; do
	case "$1" in
		--date)
			[ "$#" -ge 2 ] || die "Valeur manquante pour --date."
			DAY="$2"
			shift 2
			;;
		--keep)
			KEEP=1
			shift
			;;
		-h | --help)
			sed -n '2,13p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
			exit 0
			;;
		*) die "Option inconnue : $1" ;;
	esac
done

START_TS="$(date +%s)"
WORK=""
PG_STARTED=0
PORT=55432
SOCK=""

cleanup() {
	local status=$?
	if [ "$PG_STARTED" = "1" ] && [ "$KEEP" != "1" ] && [ -n "$WORK" ]; then
		pg_ctl -D "$WORK/data" -m fast stop >/dev/null 2>&1 || true
	fi
	if [ -n "$WORK" ] && [ -d "$WORK" ]; then
		if [ "$KEEP" = "1" ]; then
			printf '[restauration] Cluster conservé dans %s (socket %s, port %s, base dofight_restore).\n' "$WORK" "$SOCK" "$PORT" >&2
			printf '[restauration] Arrêt : pg_ctl -D %s/data -m fast stop ; suppression : rm -rf %s\n' "$WORK" "$WORK" >&2
		else
			rm -rf -- "$WORK"
		fi
	fi
	trap - EXIT
	exit "$status"
}
trap cleanup EXIT
trap 'log "Échec de la restauration (ligne $LINENO)."' ERR

require_cmd age jq sha256sum tar date initdb pg_ctl psql pg_restore createdb
require_env BACKUP_AGE_IDENTITY
[ -f "$BACKUP_AGE_IDENTITY" ] || die "Fichier de clé privée age introuvable (BACKUP_AGE_IDENTITY)."
PERMS="$(stat -c %a -- "$BACKUP_AGE_IDENTITY")"
if [ $((8#$PERMS & 077)) -ne 0 ]; then
	die "La clé privée age doit être lisible uniquement par son propriétaire (chmod 600)."
fi
detect_destination

WORK="$(mktemp -d "${TMPDIR:-/tmp}/dofight-restore.XXXXXX")"
mkdir -p "$WORK/enc" "$WORK/sock"

if [ -z "$DAY" ]; then
	mapfile -t DAYS < <(dest_list_prefixes "daily" '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
	[ "${#DAYS[@]}" -gt 0 ] || die "Aucune sauvegarde quotidienne trouvée dans la destination."
	DAY="${DAYS[$((${#DAYS[@]} - 1))]}"
fi
valid_day "$DAY" || die "Date invalide : $DAY (AAAA-MM-JJ attendu)."

log "Restauration locale de daily/$DAY dans un cluster PostgreSQL jetable."
dest_get "daily/$DAY/summary.json" "$WORK/enc/summary.json" || die "Résumé absent pour daily/$DAY."
jq -e '.version == 1 and .complete == true and (.files | type == "array" and length >= 4)' "$WORK/enc/summary.json" >/dev/null || die "Résumé incomplet ou invalide."

while IFS=$'\t' read -r rel size sha; do
	case "$rel" in
		"" | */* | *..*) die "Chemin de fichier invalide dans le résumé." ;;
	esac
	[[ "$size" =~ ^[0-9]+$ ]] || die "Taille invalide dans le résumé pour $rel."
	[[ "$sha" =~ ^[0-9a-f]{64}$ ]] || die "Empreinte invalide dans le résumé pour $rel."
	dest_get "daily/$DAY/$rel" "$WORK/enc/$rel" || die "Fichier absent du stockage : daily/$DAY/$rel."
	[ "$(file_size "$WORK/enc/$rel")" = "$size" ] || die "Taille incorrecte pour $rel."
	[ "$(sha256_file "$WORK/enc/$rel")" = "$sha" ] || die "Empreinte SHA-256 incorrecte pour $rel."
done < <(jq -r '.files[] | [.path, (.size | tostring), .sha256] | @tsv' "$WORK/enc/summary.json")

DECRYPT_START="$(date +%s)"
for name in database.dump storage.tar roles.sql inventory.json; do
	[ -f "$WORK/enc/$name.age" ] || die "Archive chiffrée absente : $name.age."
	age --decrypt --identity "$BACKUP_AGE_IDENTITY" --output "$WORK/$name" "$WORK/enc/$name.age"
done
DECRYPT_SECONDS=$(($(date +%s) - DECRYPT_START))

[ "$(sha256_file "$WORK/database.dump")" = "$(jq -r '.database.plain_sha256' "$WORK/inventory.json")" ] || die "Empreinte du dump déchiffré différente de l'inventaire."
[ "$(sha256_file "$WORK/roles.sql")" = "$(jq -r '.database.plain_roles_sha256' "$WORK/inventory.json")" ] || die "Empreinte des rôles déchiffrés différente de l'inventaire."

# Contrôle des fichiers Storage restaurés par rapport à l'inventaire déchiffré.
mkdir -p "$WORK/storage"
tar -xf "$WORK/storage.tar" -C "$WORK/storage"
EXPECTED_OBJECTS="$(jq -r '.storage.object_count' "$WORK/inventory.json")"
ACTUAL_OBJECTS="$(cd "$WORK/storage" && find . -type f | wc -l | tr -d ' ')"
[ "$ACTUAL_OBJECTS" = "$EXPECTED_OBJECTS" ] || die "Nombre de fichiers Storage restaurés ($ACTUAL_OBJECTS) différent de l'inventaire ($EXPECTED_OBJECTS)."
while IFS=$'\t' read -r rel size sha; do
	[ -f "$WORK/storage/$rel" ] || die "Fichier Storage absent de l'archive : $rel."
	[ "$(file_size "$WORK/storage/$rel")" = "$size" ] || die "Taille incorrecte pour le fichier Storage restauré : $rel."
	[ "$(sha256_file "$WORK/storage/$rel")" = "$sha" ] || die "Empreinte incorrecte pour le fichier Storage restauré : $rel."
done < <(jq -r '.storage.objects[] | [.path, (.size | tostring), .sha256] | @tsv' "$WORK/inventory.json")

# Cluster PostgreSQL 18/17 local jetable, sans écoute TCP.
CLUSTER_START="$(date +%s)"
initdb -D "$WORK/data" -U postgres --auth=trust --no-locale --encoding=UTF8 >/dev/null
pg_ctl -D "$WORK/data" -l "$WORK/postgres.log" -o "-k $WORK/sock -p $PORT -c listen_addresses='' -c fsync=off -c synchronous_commit=off -c full_page_writes=off" -w start >/dev/null
PG_STARTED=1
SOCK="$WORK/sock"
CLUSTER_SECONDS=$(($(date +%s) - CLUSTER_START))

psql -h "$SOCK" -p "$PORT" -U postgres -d postgres --no-psqlrc --quiet --set=ON_ERROR_STOP=1 -f "$WORK/roles.sql" >/dev/null
createdb -h "$SOCK" -p "$PORT" -U postgres dofight_restore

# Restauration SQL : --no-owner conserve les privilèges (GRANT) ; les extensions propres à
# Supabase absentes d'un PostgreSQL standard et l'attribut pg_attver sont écartés.
RESTORE_START="$(date +%s)"
pg_restore --list "$WORK/database.dump" >"$WORK/toc-full.txt"
grep -vE ' EXTENSION - (pg_cron|supabase_vault) | COMMENT - EXTENSION (pg_cron|supabase_vault) | (cron|vault) |EVENT TRIGGER - issue_pg_cron_access' "$WORK/toc-full.txt" >"$WORK/toc.txt" || true
[ -s "$WORK/toc.txt" ] || die "Liste de restauration vide."
pg_restore --no-owner --use-list="$WORK/toc.txt" --file="$WORK/restore-raw.sql" "$WORK/database.dump"
grep -vE '^ALTER TABLE ONLY .* ALTER COLUMN .* SET \(pg_attver=' "$WORK/restore-raw.sql" >"$WORK/restore.sql" || true
[ -s "$WORK/restore.sql" ] || die "Script SQL de restauration vide."
if ! psql -h "$SOCK" -p "$PORT" -U postgres -d dofight_restore --no-psqlrc --quiet --set=ON_ERROR_STOP=1 -f "$WORK/restore.sql" >"$WORK/psql-restore.out" 2>"$WORK/psql-restore.err"; then
	tail -20 "$WORK/psql-restore.err" >&2
	die "Restauration SQL échouée."
fi
RESTORE_SECONDS=$(($(date +%s) - RESTORE_START))

# Contrôles après restauration : compteurs, schéma, fonctions et garde d'audit.
RESTORED_JSON="$(psql -h "$SOCK" -p "$PORT" -U postgres -d dofight_restore --no-psqlrc --quiet --tuples-only --no-align --set=ON_ERROR_STOP=1 <<'SQL'
select json_build_object(
  'counts', json_build_object(
    'auth_users', (select count(*) from auth.users),
    'auth_identities', (select count(*) from auth.identities),
    'profiles', (select count(*) from public.profiles),
    'fights', (select count(*) from public.fights),
    'encounters', (select count(*) from public.encounters),
    'storage_objects', (select count(*) from storage.objects),
    'support_entries', (select count(*) from public.support_entries),
    'notifications', (select count(*) from public.user_notifications)
  ),
  'schema', json_build_object(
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
  )
);
SQL
)"
EXPECTED_COUNTS="$(jq -c '.database.counts' "$WORK/inventory.json")"
EXPECTED_SCHEMA="$(jq -c '.database.schema' "$WORK/inventory.json")"
ACTUAL_COUNTS="$(jq -c '.counts' <<<"$RESTORED_JSON")"
ACTUAL_SCHEMA="$(jq -c '.schema' <<<"$RESTORED_JSON")"
if ! jq -e -n --argjson expected "$EXPECTED_COUNTS" --argjson actual "$ACTUAL_COUNTS" '$expected == $actual' >/dev/null; then
	printf 'Attendu : %s\nRestauré : %s\n' "$(jq -S . <<<"$EXPECTED_COUNTS")" "$(jq -S . <<<"$ACTUAL_COUNTS")" >&2
	die "Compteurs restaurés différents de l'inventaire."
fi
if ! jq -e -n --argjson expected "$EXPECTED_SCHEMA" --argjson actual "$ACTUAL_SCHEMA" '$expected == $actual' >/dev/null; then
	printf 'Attendu : %s\nRestauré : %s\n' "$(jq -S . <<<"$EXPECTED_SCHEMA")" "$(jq -S . <<<"$ACTUAL_SCHEMA")" >&2
	die "Schéma restauré différent de l'inventaire (droits, politiques ou fonctions)."
fi

TOTAL_SECONDS=$(($(date +%s) - START_TS))
log "Restauration terminée en ${TOTAL_SECONDS}s (déchiffrement ${DECRYPT_SECONDS}s, cluster ${CLUSTER_SECONDS}s, SQL ${RESTORE_SECONDS}s)."
log "Compteurs : $(jq -r '.counts | to_entries | map("\(.key)=\(.value)") | join(", ")' <<<"$RESTORED_JSON")."
log "Schéma : $(jq -r '.schema | to_entries | map("\(.key)=\(.value)") | join(", ")' <<<"$RESTORED_JSON")."
log "Storage restauré : ${ACTUAL_OBJECTS} fichier(s), ${EXPECTED_OBJECTS} attendu(s), empreintes conformes."
