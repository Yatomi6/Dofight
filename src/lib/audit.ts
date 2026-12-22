const ACTION_LABELS: Record<string, string> = {
	INSERT: 'Création',
	UPDATE: 'Modification',
	DELETE: 'Suppression',
	MODERATE_WARNING: 'Avertissement de modération',
	MODERATE_SUSPEND: 'Suspension temporaire',
	BAN_USER: 'Bannissement définitif',
	MODERATE_LIFT: 'Levée de sanction',
	MODERATE_HIDE: 'Masquage de publication',
	MODERATE_RESTORE: 'Restauration de publication',
	MODERATE_CAPTURE: 'Retrait de capture',
	MODERATE_PROFILE: 'Modération de profil'
};

const TABLE_LABELS: Record<string, string> = {
	classes: 'Classes',
	encounters: 'Donjons',
	bosses: 'Boss',
	achievements: 'Succès',
	support_entries: 'Soutien',
	fights: 'Publications',
	fight_reports: 'Signalements',
	profiles: 'Profils',
	banned_users: 'Suspensions',
	admin_users: 'Administrateurs',
	moderator_users: 'Modérateurs',
	user_sanctions: 'Sanctions',
	removal_requests: 'Demandes de retrait',
	terms_acceptances: 'Acceptations des CGU',
	capture_moderation: 'Captures retirées',
	guide_entries: 'Contributions aux guides',
	fight_timestamps: 'Timecodes',
	saved_filters: 'Filtres enregistrés',
	site_settings: 'Réglages du site'
};

const FIELD_LABELS: Record<string, string> = {
	title: 'Titre',
	name: 'Nom',
	image: 'Image',
	image_url: 'Image',
	level: 'Niveau',
	kind: 'Type',
	encounter_id: 'Donjon',
	description: 'Description',
	active: 'Actif',
	sort_order: 'Ordre',
	url: 'URL',
	embed_url: 'Iframe',
	adsense_client: 'Éditeur AdSense',
	adsense_slot: 'Emplacement AdSense',
	published: 'Publié',
	status: 'Statut',
	reason: 'Motif',
	reasons: 'Motifs',
	message: 'Message',
	body: 'Texte',
	target_type: 'Type de page',
	target_id: 'Page cible',
	display_name: 'Pseudo',
	avatar_url: 'Avatar',
	bio: 'Bio',
	links: 'Liens',
	author_id: 'Auteur',
	turns: 'Tours',
	duration_seconds: 'Durée (secondes)',
	video_url: 'Vidéo',
	game_version: 'Version du jeu',
	reporter_id: 'Signalé par',
	fight_id: 'Combat',
	resolved_at: 'Résolu le',
	resolved_by: 'Résolu par',
	label: 'Libellé',
	seconds: 'Secondes',
	approved_at: 'Validé le',
	approved_by: 'Validé par',
	changes: 'Changements',
	read_at: 'Lu le',
	follower_id: 'Abonné',
	user_id: 'Compte',
	ban_reason: 'Motif de suspension',
	target_label: 'Libellé de la cible',
	target_url: 'Lien de la cible',
	requester_name: 'Demandeur',
	requester_email: 'E-mail du demandeur',
	handled_at: 'Traitée le',
	handled_by: 'Traitée par',
	handling_note: 'Note de traitement',
	expires_at: 'Expire le',
	issued_at: 'Émise le',
	issued_by: 'Émise par',
	lifted_at: 'Levée le',
	lifted_by: 'Levée par',
	lift_reason: 'Motif de levée',
	version: 'Version acceptée',
	accepted_at: 'Acceptée le',
	global_message: 'Message global',
	maintenance_mode: 'Mode de maintenance',
	suspend_signups: 'Inscriptions suspendues',
	suspend_publications: 'Publications suspendues',
	suspend_screenshots: 'Captures suspendues',
	suspend_ads: 'Annonces suspendues',
	updated_by: 'Modifié par'
};

const HIDDEN_FIELDS = new Set(['id', 'created_at', 'updated_at']);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AuditChange = {
	field: string;
	label: string;
	before: string;
	after: string;
	text: string;
};

function asRecord(value: unknown): Record<string, unknown> | null {
	return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function truncateText(value: string, max = 180) {
	return value.length > max ? value.slice(0, max - 1).trimEnd() + '…' : value;
}

export function auditActionLabel(action: string): string {
	return ACTION_LABELS[action.trim().toUpperCase()] ?? (action.trim() || 'Action');
}

export function auditTableLabel(table: string): string {
	return TABLE_LABELS[table] ?? (table.trim().replace(/_/g, ' ') || 'Table');
}

export function auditFieldLabel(field: string): string {
	if (FIELD_LABELS[field]) return FIELD_LABELS[field];
	const text = field.replace(/_/g, ' ');
	return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatAuditReference(rowId: string): string {
	const trimmed = rowId.trim();
	if (!trimmed) return '';
	if (UUID_PATTERN.test(trimmed)) return 'Réf. ' + trimmed.slice(0, 8);
	return truncateText(trimmed, 48);
}

export function formatAuditValue(value: unknown): string {
	if (value === null || value === undefined) return '—';
	if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
	if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '—';
	if (typeof value === 'string') {
		const trimmed = value.trim();
		if (!trimmed) return '—';
		if (UUID_PATTERN.test(trimmed)) return formatAuditReference(trimmed);
		return truncateText(trimmed);
	}
	try {
		const serialized = JSON.stringify(value);
		return serialized && serialized !== 'null' && serialized !== '[]' && serialized !== '{}' ? truncateText(serialized) : '—';
	} catch {
		return '—';
	}
}

export type AuditLookups = {
	users: Map<string, string>;
	publications: Map<string, string>;
	references: Map<string, Map<string, string>>;
};

export function auditRowLabel(tableName: string, rowId: string, lookups: AuditLookups): string {
	if (!rowId) return '';
	if (tableName === 'profiles' || tableName === 'banned_users' || tableName === 'admin_users' || tableName === 'moderator_users' || tableName === 'user_sanctions') return lookups.users.get(rowId) ?? formatAuditReference(rowId);
	if (tableName === 'fights') return lookups.publications.get(rowId) ?? formatAuditReference(rowId);
	return lookups.references.get(tableName)?.get(rowId) ?? formatAuditReference(rowId);
}

export function auditChanges(details: unknown): AuditChange[] {
	const container = asRecord(details);
	if (!container) return [];
	const oldRecord = asRecord(container.old);
	const newRecord = asRecord(container.new);
	if (!oldRecord && !newRecord) return [];
	const beforeRecord = oldRecord ?? {};
	const afterRecord = newRecord ?? {};
	const mode = newRecord && !oldRecord ? 'insert' : oldRecord && !newRecord ? 'delete' : 'update';
	const keys = [...new Set([...Object.keys(beforeRecord), ...Object.keys(afterRecord)])];
	const changes: AuditChange[] = [];
	for (const field of keys) {
		if (HIDDEN_FIELDS.has(field)) continue;
		const beforeRaw = beforeRecord[field];
		const afterRaw = afterRecord[field];
		if (mode === 'update' && JSON.stringify(beforeRaw) === JSON.stringify(afterRaw)) continue;
		const before = formatAuditValue(beforeRaw);
		const after = formatAuditValue(afterRaw);
		if (mode === 'insert' && after === '—') continue;
		if (mode === 'delete' && before === '—') continue;
		if (mode === 'update' && (before === after || (before === '—' && after === '—'))) continue;
		const text = mode === 'insert' ? after : mode === 'delete' ? before : `${before} → ${after}`;
		changes.push({ field, label: auditFieldLabel(field), before, after, text });
	}
	return changes;
}

export function auditChangeSummary(changes: AuditChange[]): string {
	if (!changes.length) return 'Aucun détail';
	return `${changes.length} champ${changes.length === 1 ? '' : 's'} ${changes.length === 1 ? 'concerné' : 'concernés'}`;
}
