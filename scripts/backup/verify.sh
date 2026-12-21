#!/usr/bin/env bash
# Vérifie la dernière sauvegarde quotidienne : présence, fraîcheur (26 h maximum),
# résumé complet et empreintes SHA-256 des fichiers chiffrés.
# Utilise la même configuration de destination que backup.sh (BACKUP_LOCAL_DIR ou BACKUP_S3_*).

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=scripts/backup/lib.sh
. "$SCRIPT_DIR/lib.sh"

WORK=""
cleanup() {
	if [ -n "$WORK" ] && [ -d "$WORK" ]; then rm -rf -- "$WORK"; fi
}
trap cleanup EXIT
trap 'log "Échec de la vérification (ligne $LINENO)."' ERR

require_cmd jq sha256sum sha256sum date
detect_destination
MAX_AGE_HOURS="${BACKUP_MAX_AGE_HOURS:-26}"
[[ "$MAX_AGE_HOURS" =~ ^[0-9]+$ ]] && [ "$MAX_AGE_HOURS" -ge 1 ] || die "BACKUP_MAX_AGE_HOURS invalide."

mapfile -t DAYS < <(dest_list_prefixes "daily" '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
[ "${#DAYS[@]}" -gt 0 ] || die "Aucune sauvegarde quotidienne trouvée dans la destination."
LATEST="${DAYS[$((${#DAYS[@]} - 1))]}"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/dofight-verify.XXXXXX")"

log "Vérification de la dernière sauvegarde quotidienne : daily/$LATEST."
dest_get "daily/$LATEST/summary.json" "$WORK/summary.json" || die "Résumé absent ou illisible pour daily/$LATEST."
jq -e '.version == 1 and .complete == true and (.files | type == "array" and length >= 4)' "$WORK/summary.json" >/dev/null || die "Résumé incomplet ou invalide."

CREATED_AT="$(jq -r '.created_at // empty' "$WORK/summary.json")"
[[ -n "$CREATED_AT" ]] || die "Date created_at absente du résumé."
CREATED_EPOCH="$(date -u -d "$CREATED_AT" +%s 2>/dev/null)" || die "Date created_at invalide."
NOW_EPOCH="$(date -u +%s)"
AGE_SECONDS=$((NOW_EPOCH - CREATED_EPOCH))
MAX_SECONDS=$((MAX_AGE_HOURS * 3600))
if [ "$AGE_SECONDS" -gt "$MAX_SECONDS" ]; then
	die "Dernière sauvegarde trop ancienne : ${AGE_SECONDS}s (maximum ${MAX_SECONDS}s, soit ${MAX_AGE_HOURS} h)."
fi
if [ "$AGE_SECONDS" -lt -3600 ]; then
	die "Date de sauvegarde dans le futur : $CREATED_AT."
fi

REQUIRED_FILES=(database.dump.age storage.tar.age roles.sql.age inventory.json.age)
for required in "${REQUIRED_FILES[@]}"; do
	jq -e --arg file "$required" '.files | map(.path) | index($file) != null' "$WORK/summary.json" >/dev/null || die "Fichier manquant dans le résumé : $required."
done

FILE_COUNT=0
while IFS=$'\t' read -r rel size sha; do
	case "$rel" in
		"" | */* | *..*) die "Chemin de fichier invalide dans le résumé." ;;
	esac
	[[ "$size" =~ ^[0-9]+$ ]] || die "Taille invalide dans le résumé pour $rel."
	[[ "$sha" =~ ^[0-9a-f]{64}$ ]] || die "Empreinte invalide dans le résumé pour $rel."
	dest_get "daily/$LATEST/$rel" "$WORK/$rel" || die "Fichier absent du stockage : daily/$LATEST/$rel."
	actual_size="$(file_size "$WORK/$rel")"
	[ "$actual_size" = "$size" ] || die "Taille incorrecte pour $rel ($actual_size au lieu de $size)."
	actual_sha="$(sha256_file "$WORK/$rel")"
	[ "$actual_sha" = "$sha" ] || die "Empreinte SHA-256 incorrecte pour $rel."
	FILE_COUNT=$((FILE_COUNT + 1))
done < <(jq -r '.files[] | [.path, (.size | tostring), .sha256] | @tsv' "$WORK/summary.json")
[ "$FILE_COUNT" -ge "${#REQUIRED_FILES[@]}" ] || die "Résumé incomplet."

OBJECT_COUNT="$(jq -r '.storage_object_count // -1' "$WORK/summary.json")"
[[ "$OBJECT_COUNT" =~ ^[0-9]+$ ]] || die "Nombre d'objets Storage invalide dans le résumé."

HOURS=$((AGE_SECONDS / 3600))
MINUTES=$(((AGE_SECONDS % 3600) / 60))
log "Sauvegarde daily/$LATEST valide : créée il y a ${HOURS}h${MINUTES}m, ${FILE_COUNT} fichier(s) vérifié(s), ${OBJECT_COUNT} objet(s) Storage."
