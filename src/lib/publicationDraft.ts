import { initialGameVersion, isValidParticipantLevel, PARTICIPANT_LEVEL_MAX } from './catalogue.js';

export type DraftSlot = { classId: string; level: string; stuff: string };

export type StoredPublicationDraft = {
	description: string;
	turns: number;
	hours: number;
	minutes: number;
	seconds: number;
	videoUrl: string;
	gameVersion: string;
	slots: DraftSlot[];
	encounterId: string;
	title: string;
	achievements: string[];
};

// Valide le brouillon localStorage (dofight-draft) sans jamais faire confiance à son contenu.
export function parseStoredDraft(raw: string | null, classes: readonly { id: string }[]): StoredPublicationDraft | null {
	if (!raw) return null;
	let draft: Record<string, unknown>;
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
		draft = parsed as Record<string, unknown>;
	} catch {
		return null;
	}
	const description = typeof draft.description === 'string' ? draft.description.slice(0, 10000) : '';
	const turns = Number.isInteger(draft.turns) && Number(draft.turns) >= 1 && Number(draft.turns) <= 1000 ? Number(draft.turns) : 8;
	let hours = Number.isInteger(draft.hours) && Number(draft.hours) >= 0 && Number(draft.hours) <= 23 ? Number(draft.hours) : 0;
	let minutes = Number.isInteger(draft.minutes) && Number(draft.minutes) >= 0 && Number(draft.minutes) <= 59 ? Number(draft.minutes) : 5;
	let seconds = Number.isInteger(draft.seconds) && Number(draft.seconds) >= 0 && Number(draft.seconds) <= 59 ? Number(draft.seconds) : 0;
	if (Number.isInteger(draft.durationMinutes) && Number(draft.durationMinutes) >= 1 && Number(draft.durationMinutes) <= 600) {
		hours = Math.floor(Number(draft.durationMinutes) / 60);
		minutes = Number(draft.durationMinutes) % 60;
		seconds = 0;
	}
	const videoUrl = typeof draft.videoUrl === 'string' ? draft.videoUrl.slice(0, 500) : '';
	const gameVersion = typeof draft.gameVersion === 'string' ? initialGameVersion(draft.gameVersion) : initialGameVersion(null);
	const known = new Set(classes.map((item) => item.id));
	const slots: DraftSlot[] = [];
	const addRestored = (classId: unknown, level: unknown, stuff: unknown) => {
		if (typeof classId !== 'string' || !known.has(classId) || slots.length >= 8) return;
		const parsedLevel = Number(level);
		slots.push({
			classId,
			level: isValidParticipantLevel(parsedLevel) ? String(parsedLevel) : String(PARTICIPANT_LEVEL_MAX),
			stuff: typeof stuff === 'string' ? stuff.slice(0, 2000) : ''
		});
	};
	if (Array.isArray(draft.slots)) {
		for (const slot of draft.slots) {
			const entry = slot && typeof slot === 'object' ? (slot as Record<string, unknown>) : {};
			addRestored(entry.classId, entry.level, entry.stuff);
		}
	} else if (Array.isArray(draft.team)) {
		const levels = draft.levels && typeof draft.levels === 'object' ? (draft.levels as Record<string, unknown>) : {};
		const stuffs = draft.stuffs && typeof draft.stuffs === 'object' ? (draft.stuffs as Record<string, unknown>) : {};
		for (const id of draft.team) addRestored(id, typeof id === 'string' ? levels[id] : undefined, typeof id === 'string' ? stuffs[id] : undefined);
	}
	return {
		description,
		turns,
		hours,
		minutes,
		seconds,
		videoUrl,
		gameVersion,
		slots,
		encounterId: typeof draft.encounterId === 'string' ? draft.encounterId : '',
		title: typeof draft.title === 'string' ? draft.title : '',
		achievements: Array.isArray(draft.achievements) ? draft.achievements.filter((id: unknown): id is string => typeof id === 'string') : []
	};
}

export function serializeDraft(state: { encounterId: string; description: string; turns: number; hours: number; minutes: number; seconds: number; videoUrl: string; gameVersion: string; slots: { classId: string; level: string; stuff: string }[]; achievements: string[] }): string {
	return JSON.stringify({
		encounterId: state.encounterId,
		description: state.description,
		turns: state.turns,
		hours: state.hours,
		minutes: state.minutes,
		seconds: state.seconds,
		videoUrl: state.videoUrl,
		gameVersion: state.gameVersion,
		slots: state.slots.map((slot) => ({ classId: slot.classId, level: slot.level, stuff: slot.stuff })),
		achievements: state.achievements
	});
}

const draftPrefix = 'dofight-draft:v2:';
export const draftKey = (owner: string) => draftPrefix + owner;
export const draftSession = 'dofight-active-owner';
export function readOwnedDraft(storage: Storage, owner: string) {
	const key = draftKey(owner);
	const raw = storage.getItem(key);
	if (!raw) return null;
	try {
		const value = JSON.parse(raw);
		if (typeof value?.expires === 'number' && value.expires > Date.now() && typeof value.payload === 'string') return value.payload;
	} catch {
		/* Brouillon illisible. */
	}
	storage.removeItem(key);
	return null;
}
export function syncDraftOwner(storage: Storage, owner: string) {
	storage.setItem(draftSession, owner);
	for (let i = storage.length - 1; i >= 0; i--) {
		const key = storage.key(i);
		if (key?.startsWith('dofight-draft') && (!owner || key !== draftKey(owner))) storage.removeItem(key);
	}
	if (owner) readOwnedDraft(storage, owner);
}
