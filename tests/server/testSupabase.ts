import { vi } from 'vitest';

export type FakeResult = { data?: unknown; error?: unknown; count?: number | null };

export type FakeQuery = {
	table: string;
	eqs: [string, unknown][];
	ins: [string, unknown[]][];
	contains: [string, unknown][];
	orders: [string, { ascending?: boolean } | undefined][];
	filters: [string, string, string][];
	isFilters: [string, unknown][];
	range?: [number, number];
	limit?: number;
	selectArgs: unknown[];
	inserted: unknown[];
	deleted: boolean;
};

export type FakeSupabaseConfig = {
	table?: (table: string, query: FakeQuery) => FakeResult | Promise<FakeResult>;
	rpc?: (name: string, args?: Record<string, unknown>, range?: [number, number]) => FakeResult | Promise<FakeResult>;
	storage?: {
		getPublicUrl?: (bucket: string, path: string) => string;
		upload?: (bucket: string, path: string, body: unknown, options: unknown) => FakeResult | Promise<FakeResult>;
		remove?: (bucket: string, paths: string[]) => FakeResult | Promise<FakeResult>;
	};
};

export function createSupabaseMock(config: FakeSupabaseConfig = {}) {
	const queries: FakeQuery[] = [];
	const rpcCalls: { name: string; args: Record<string, unknown> | undefined }[] = [];
	const uploads: { bucket: string; path: string; body: unknown; options: unknown }[] = [];
	const removes: { bucket: string; paths: string[] }[] = [];

	const from = vi.fn((table: string) => {
		const query: FakeQuery = {
			table,
			eqs: [],
			ins: [],
			contains: [],
			orders: [],
			filters: [],
			isFilters: [],
			selectArgs: [],
			inserted: [],
			deleted: false
		};
		queries.push(query);
		const resolve = async () => (config.table ? config.table(table, query) : { data: [], error: null });
		const builder = {
			select: vi.fn((...args: unknown[]) => {
				query.selectArgs.push(args);
				return builder;
			}),
			eq: vi.fn((column: string, value: unknown) => {
				query.eqs.push([column, value]);
				return builder;
			}),
			in: vi.fn((column: string, values: unknown[]) => {
				query.ins.push([column, values]);
				return builder;
			}),
			contains: vi.fn((column: string, value: unknown) => {
				query.contains.push([column, value]);
				return builder;
			}),
			order: vi.fn((column: string, options?: { ascending?: boolean }) => {
				query.orders.push([column, options]);
				return builder;
			}),
			filter: vi.fn((column: string, operator: string, value: string) => {
				query.filters.push([column, operator, value]);
				return builder;
			}),
			is: vi.fn((column: string, value: unknown) => {
				query.isFilters.push([column, value]);
				return builder;
			}),
			limit: vi.fn((limit: number) => {
				query.limit = limit;
				return builder;
			}),
			range: vi.fn((start: number, end: number) => {
				query.range = [start, end];
				return builder;
			}),
			insert: vi.fn((values: unknown) => {
				query.inserted.push(values);
				return builder;
			}),
			delete: vi.fn(() => {
				query.deleted = true;
				return builder;
			}),
			maybeSingle: vi.fn(async () => resolve()),
			then: (onFulfilled?: (value: FakeResult) => unknown, onRejected?: (reason: unknown) => unknown) => resolve().then(onFulfilled, onRejected)
		};
		return builder;
	});

	const rpc = vi.fn((name: string, args?: Record<string, unknown>) => {
		rpcCalls.push({ name, args });
		let range: [number, number] | undefined;
		const resolve = async () => (config.rpc ? config.rpc(name, args, range) : { data: null, error: null });
		const builder = {
			range: vi.fn((start: number, end: number) => {
				range = [start, end];
				return builder;
			}),
			then: (onFulfilled?: (value: FakeResult) => unknown, onRejected?: (reason: unknown) => unknown) => resolve().then(onFulfilled, onRejected)
		};
		return builder;
	});

	const storageFrom = vi.fn((bucket: string) => ({
		getPublicUrl: vi.fn((path: string) => ({
			data: { publicUrl: config.storage?.getPublicUrl ? config.storage.getPublicUrl(bucket, path) : `https://storage.example.test/${bucket}/${path}` }
		})),
		upload: vi.fn((path: string, body: unknown, options: unknown) => {
			uploads.push({ bucket, path, body, options });
			return Promise.resolve(config.storage?.upload ? config.storage.upload(bucket, path, body, options) : { data: { path }, error: null });
		}),
		remove: vi.fn((paths: string[]) => {
			removes.push({ bucket, paths });
			return Promise.resolve(config.storage?.remove ? config.storage.remove(bucket, paths) : { data: paths.map((name) => ({ name })), error: null });
		})
	}));

	return {
		supabase: { from, rpc, storage: { from: storageFrom } } as never,
		queries,
		rpcCalls,
		uploads,
		removes,
		from,
		rpc
	};
}

export const PNG_BYTES = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'));
