import { describe, expect, it, vi } from 'vitest';
import { createSearchCache } from '../../src/lib/searchCache';

describe('createSearchCache', () => {
	it('réaffiche une entrée et la rafraîchit dans l’ordre LRU', () => {
		const cache = createSearchCache<number>(2);
		cache.set('a', 1);
		cache.set('b', 2);
		expect(cache.get('a')).toBe(1);
		cache.set('c', 3);
		expect(cache.get('a')).toBe(1);
		expect(cache.get('b')).toBeUndefined();
		expect(cache.get('c')).toBe(3);
	});

	it('remplace une clé existante et se vide sur demande', () => {
		const cache = createSearchCache<string>(2);
		cache.set('a', 'premier');
		cache.set('a', 'second');
		expect(cache.get('a')).toBe('second');
		cache.clear();
		expect(cache.get('a')).toBeUndefined();
	});

	it('expire les entrées après leur durée de vie', () => {
		vi.useFakeTimers();
		try {
			const cache = createSearchCache<string>(2, 1000);
			cache.set('a', 'valeur');
			vi.advanceTimersByTime(999);
			expect(cache.get('a')).toBe('valeur');
			vi.advanceTimersByTime(1);
			expect(cache.get('a')).toBeUndefined();
		} finally {
			vi.useRealTimers();
		}
	});
});
