import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { createDb, type Database } from './index';

/**
 * Lightweight in-memory Cloudflare D1 shim backed by Node 24's built-in `node:sqlite`.
 * Runs the real Drizzle SQL migrations in `drizzle/*.sql` so unit/integration tests
 * exercise actual SQLite queries, indexes, and foreign-key constraints.
 */
export function createTestD1(): { d1: D1Database; db: Database; close: () => void } {
	const sqlite = new DatabaseSync(':memory:');
	sqlite.exec('PRAGMA foreign_keys = ON;');

	const migrationsDir = path.resolve(process.cwd(), 'drizzle');
	const sqlFiles = readdirSync(migrationsDir)
		.filter((f) => /^\d+.*\.sql$/.test(f))
		.sort();

	for (const file of sqlFiles) {
		const raw = readFileSync(path.join(migrationsDir, file), 'utf8');
		const statements = raw
			.split('--> statement-breakpoint')
			.map((s) => s.trim())
			.filter(Boolean);
		for (const stmt of statements) {
			sqlite.exec(stmt);
		}
	}

	function makeStatement(query: string, bound: unknown[] = []) {
		const runAll = () => sqlite.prepare(query).all(...(bound as never[]));
		const runGet = () => sqlite.prepare(query).get(...(bound as never[]));
		const runExec = () => sqlite.prepare(query).run(...(bound as never[]));

		return {
			bind(...values: unknown[]) {
				return makeStatement(query, values);
			},
			async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
				const row = runGet() as Record<string, unknown> | undefined;
				if (!row) return null;
				if (colName) return (row[colName] as T) ?? null;
				return row as T;
			},
			async all<T = Record<string, unknown>>() {
				const results = runAll() as T[];
				return { results, success: true, meta: { changes: 0 } };
			},
			async raw<T = unknown[]>() {
				const stmt = sqlite.prepare(query);
				const rows = stmt.all(...(bound as never[])) as Record<string, unknown>[];
				return rows.map((r) => Object.values(r)) as T[];
			},
			async run() {
				const info = runExec();
				return {
					results: [],
					success: true,
					meta: {
						changes: Number(info.changes ?? 0),
						last_row_id: Number(info.lastInsertRowid ?? 0)
					}
				};
			}
		};
	}

	const d1 = {
		prepare(query: string) {
			return makeStatement(query);
		},
		async batch(statements: Array<{ run: () => Promise<unknown> }>) {
			const results = [];
			for (const stmt of statements) {
				results.push(await stmt.run());
			}
			return results;
		},
		async exec(query: string) {
			sqlite.exec(query);
			return { count: 1, duration: 0 };
		}
	} as unknown as D1Database;

	return {
		d1,
		db: createDb(d1),
		close: () => sqlite.close()
	};
}
