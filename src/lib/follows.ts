export const notificationChangeOrder = ['encounter', 'turns', 'duration', 'version', 'video', 'composition', 'achievements', 'screenshots'] as const;
export type NotificationChange = (typeof notificationChangeOrder)[number];

export const notificationChangeLabels: Record<NotificationChange, string> = {
	encounter: 'donjon',
	turns: 'tours',
	duration: 'durée',
	version: 'version du jeu',
	video: 'vidéo',
	composition: 'composition',
	achievements: 'succès',
	screenshots: 'captures'
};

const knownChanges = new Set<string>(notificationChangeOrder);

export function parseNotificationChanges(raw: unknown): NotificationChange[] {
	if (!Array.isArray(raw)) return [];
	const selected = new Set(raw.map(String).filter((value) => knownChanges.has(value)));
	return notificationChangeOrder.filter((value) => selected.has(value));
}

export function notificationSummary(type: string, changes: readonly string[]) {
	if (type === 'new_fight') return 'Nouveau combat publié';
	const labels = parseNotificationChanges(changes).map((change) => notificationChangeLabels[change]);
	return labels.length ? 'Données modifiées : ' + labels.join(', ') : 'Combat modifié';
}
