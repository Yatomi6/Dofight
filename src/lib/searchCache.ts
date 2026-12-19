export type SearchCache<T> = {
	get: (key: string) => T | undefined;
	set: (key: string, value: T) => void;
	clear: () => void;
};

// Petit cache LRU en mémoire pour réafficher instantanément les recherches récentes.
export function createSearchCache<T>(maxEntries = 48): SearchCache<T> {
	const entries = new Map<string, T>();
	return {
		get(key) {
			if (!entries.has(key)) return undefined;
			const value = entries.get(key) as T;
			entries.delete(key);
			entries.set(key, value);
			return value;
		},
		set(key, value) {
			if (entries.has(key)) entries.delete(key);
			entries.set(key, value);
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
