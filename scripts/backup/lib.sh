#!/usr/bin/env bash
# Fonctions communes aux scripts de sauvegarde Dofight.
# Ce fichier ne contient aucun secret et ne doit jamais en contenir.

set -Eeuo pipefail
umask 077

log() {
	printf '[%s] %s\n' "$(date -u +%H:%M:%SZ)" "$*" >&2
}

die() {
	printf '[%s] ERREUR : %s\n' "$(date -u +%H:%M:%SZ)" "$*" >&2
	exit 1
}

require_cmd() {
	local name
	for name in "$@"; do
		command -v "$name" >/dev/null 2>&1 || die "Commande requise absente : $name"
	done
}

require_env() {
	local name
	for name in "$@"; do
		[ -n "${!name:-}" ] || die "Variable requise absente : $name"
	done
}

trim_slashes() {
	local value="$1"
	while [ "${value%/}" != "$value" ]; do value="${value%/}"; done
	printf '%s' "$value"
}

file_size() {
	stat -c %s -- "$1"
}

sha256_file() {
	sha256sum -- "$1" | awk '{ print $1 }'
}

# Configure la destination : répertoire local (tests uniquement) ou stockage S3-compatible.
detect_destination() {
	if [ -n "${BACKUP_LOCAL_DIR:-}" ] && [ -n "${BACKUP_S3_URI:-}" ]; then
		die "Choisir BACKUP_LOCAL_DIR (test local) ou BACKUP_S3_URI (stockage indépendant), pas les deux."
	fi
	if [ -n "${BACKUP_LOCAL_DIR:-}" ]; then
		BACKUP_LOCAL_DIR="$(trim_slashes "$BACKUP_LOCAL_DIR")"
		[ -n "$BACKUP_LOCAL_DIR" ] || die "BACKUP_LOCAL_DIR invalide."
		DEST_MODE="local"
	elif [ -n "${BACKUP_S3_URI:-}" ]; then
		require_env BACKUP_S3_ENDPOINT BACKUP_S3_ACCESS_KEY_ID BACKUP_S3_SECRET_ACCESS_KEY
		require_cmd aws jq
		BACKUP_S3_URI="$(trim_slashes "$BACKUP_S3_URI")"
		case "$BACKUP_S3_URI" in
			s3://?*) ;;
			*) die "BACKUP_S3_URI doit commencer par s3://" ;;
		esac
		DEST_BUCKET="${BACKUP_S3_URI#s3://}"
		DEST_BUCKET="${DEST_BUCKET%%/*}"
		[ -n "$DEST_BUCKET" ] || die "Bucket absent de BACKUP_S3_URI."
		DEST_PREFIX="${BACKUP_S3_URI#s3://$DEST_BUCKET}"
		DEST_PREFIX="${DEST_PREFIX#/}"
		DEST_PREFIX="$(trim_slashes "$DEST_PREFIX")"
		DEST_REGION="${BACKUP_S3_REGION:-auto}"
		DEST_MODE="s3"
	else
		die "Destination absente : définir BACKUP_LOCAL_DIR (test local) ou BACKUP_S3_URI (stockage indépendant)."
	fi
}

dest_aws() {
	AWS_ACCESS_KEY_ID="$BACKUP_S3_ACCESS_KEY_ID" \
		AWS_SECRET_ACCESS_KEY="$BACKUP_S3_SECRET_ACCESS_KEY" \
		AWS_DEFAULT_REGION="$DEST_REGION" \
		AWS_REGION="$DEST_REGION" \
		AWS_S3_ADDRESSING_STYLE=path \
		AWS_REQUEST_CHECKSUM_CALCULATION=when_required \
		AWS_RESPONSE_CHECKSUM_VALIDATION=when_required \
		AWS_PAGER="" \
		aws --endpoint-url "$BACKUP_S3_ENDPOINT" --no-cli-pager "$@"
}

# Envoie un fichier local vers une clé relative de la destination.
dest_put() {
	local file="$1"
	local key="$2"
	if [ "$DEST_MODE" = "local" ]; then
		local target="$BACKUP_LOCAL_DIR/$key"
		mkdir -p -- "$(dirname -- "$target")"
		cp -- "$file" "$target.tmp.$$"
		mv -- "$target.tmp.$$" "$target"
	else
		dest_aws s3 cp --only-show-errors --no-progress -- "$file" "$BACKUP_S3_URI/$key" >/dev/null
	fi
}

# Récupère une clé relative de la destination vers un fichier local.
dest_get() {
	local key="$1"
	local file="$2"
	if [ "$DEST_MODE" = "local" ]; then
		[ -f "$BACKUP_LOCAL_DIR/$key" ] || return 1
		cp -- "$BACKUP_LOCAL_DIR/$key" "$file"
	else
		dest_aws s3 cp --only-show-errors --no-progress -- "$BACKUP_S3_URI/$key" "$file" >/dev/null
	fi
}

# Liste les clés relatives sous un préfixe (triées).
dest_list_keys() {
	local prefix="${1:-}"
	if [ "$DEST_MODE" = "local" ]; then
		[ -d "$BACKUP_LOCAL_DIR" ] || return 0
		(cd "$BACKUP_LOCAL_DIR" && find . -type f -printf '%P\n') | LC_ALL=C sort | while IFS= read -r key; do
			[ -n "$key" ] || continue
			case "$key" in
				"$prefix"*) printf '%s\n' "$key" ;;
			esac
		done
		return 0
	fi
	local full_prefix="${DEST_PREFIX:+$DEST_PREFIX/}${prefix}"
	dest_aws s3api list-objects-v2 --bucket "$DEST_BUCKET" --prefix "$full_prefix" --output json |
		jq -r '(.Contents // [])[].Key' |
		while IFS= read -r full_key; do
			[ -n "$full_key" ] || continue
			if [ -n "$DEST_PREFIX" ]; then
				case "$full_key" in
					"$DEST_PREFIX"/*) printf '%s\n' "${full_key#"$DEST_PREFIX"/}" ;;
				esac
			else
				printf '%s\n' "$full_key"
			fi
		done |
		LC_ALL=C sort
}

# Liste les sous-préfixes datés d'un parent (daily/ ou weekly/), sans le parent ni la clé.
dest_list_prefixes() {
	local parent="$1"
	local regex="$2"
	dest_list_keys "$parent/" | awk -F/ 'NF >= 3 && $2 != "" { print $2 }' | { grep -E "$regex" || true; } | LC_ALL=C sort -u
}

# Supprime un préfixe daté (daily/AAAA-MM-JJ/ ou weekly/AAAA-Sxx/).
dest_delete_prefix() {
	local prefix="$1"
	case "$prefix" in
		daily/* | weekly/*) ;;
		*) die "Préfixe de suppression refusé : $prefix" ;;
	esac
	case "$prefix" in
		*..* | *'*'* | *'?'* | *'\'*) die "Préfixe de suppression invalide : $prefix" ;;
	esac
	if [ "$DEST_MODE" = "local" ]; then
		local target="$BACKUP_LOCAL_DIR/$prefix"
		case "$target" in
			"$BACKUP_LOCAL_DIR"/daily/?* | "$BACKUP_LOCAL_DIR"/weekly/?*) ;;
			*) die "Chemin de suppression refusé." ;;
		esac
		rm -rf -- "$target"
	else
		dest_aws s3 rm --recursive --only-show-errors -- "$BACKUP_S3_URI/$prefix" >/dev/null
	fi
}

# Date UTC au format AAAA-MM-JJ à partir d'une date ISO 8601.
utc_date_from_iso() {
	date -u -d "$1" +%Y-%m-%d
}

# Vérifie le format d'une date AAAA-MM-JJ.
valid_day() {
	[[ "${1:-}" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] && [ "$(date -u -d "$1" +%Y-%m-%d 2>/dev/null || true)" = "$1" ]
}
