export type SearchCache<T> = {
	get: (key: string) => T | undefined;
	set: (key: string, value: T) => void;
	clear: () => void;
};

type CacheEntry<T> = { value: T; expiresAt: number };

// Petit cache LRU en mémoire avec durée de vie pour réafficher instantanément les recherches récentes.
export function createSearchCache<T>(maxEntries = 48, ttlMs = 30_000): SearchCache<T> {
	const entries = new Map<string, CacheEntry<T>>();
	return {
		get(key) {
			const entry = entries.get(key);
			if (!entry) return undefined;
			if (entry.expiresAt <= Date.now()) {
				entries.delete(key);
				return undefined;
			}
			entries.delete(key);
			entries.set(key, entry);
			return entry.value;
		},
		set(key, value) {
			if (entries.has(key)) entries.delete(key);
			entries.set(key, { value, expiresAt: Date.now() + ttlMs });
			if (entries.size > maxEntries) {
				const oldest = entries.keys().next().value;
				if (oldest !== undefined) entries.delete(oldest);
			}
		},
		clear() {
			entries.clear();
		}
	};
}
