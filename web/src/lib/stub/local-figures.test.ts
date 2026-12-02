// MA-378 AC4: the owner's own figures load under `pnpm dev:local` alone (web/local-figures.ts). Each case runs the plugin
// as Vite would, against a throwaway canary file of made-up figures, never the owner's.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ResolvedConfig } from 'vite';
import { afterAll, describe, expect, it } from 'vitest';
import { LOCAL_FIGURES_ID, localFigures } from '../../../local-figures.ts';

const dir = mkdtempSync(join(tmpdir(), 'mypaisa-local-figures-'));
afterAll(() => {
	rmSync(dir, { recursive: true, force: true });
});

const marker = `canary-${String(Math.random()).slice(2)}`;
const canary = join(dir, 'household-local.json');
writeFileSync(canary, JSON.stringify({ schema: 'household-v5', about: marker }));
const wrong = join(dir, 'household-v4.json');
writeFileSync(wrong, JSON.stringify({ about: marker, members: [] }));
const notJson = join(dir, 'broken.json');
writeFileSync(notJson, '{ not json');

type Hook = (this: unknown, ...args: unknown[]) => unknown;

/** Runs the plugin's hooks as Vite does: the resolved config, then the module's id, then its load. */
function load(
	command: 'serve' | 'build',
	mode: string,
	opts: { path?: string; env?: NodeJS.ProcessEnv }
): { code: unknown; warnings: string[] } {
	const plugin = localFigures(opts);
	const warnings: string[] = [];
	const context = {
		warn: (message: string) => warnings.push(message),
		error: (message: string): never => {
			throw new Error(message);
		}
	};
	(plugin.configResolved as Hook).call(plugin, { command, mode, root: dir } as unknown as ResolvedConfig);
	const id = (plugin.resolveId as Hook).call(context, LOCAL_FIGURES_ID);
	expect((plugin.resolveId as Hook).call(context, 'some-other-module')).toBeNull();
	expect((plugin.load as Hook).call(context, 'some-other-module')).toBeNull();
	return { code: (plugin.load as Hook).call(context, id), warnings };
}

const flag = (path: string): NodeJS.ProcessEnv => ({ MYPAISA_FIGURES: 'local', MYPAISA_LOCAL_FIGURES: path });
const NONE = 'export default null;';

describe('MA-378: the local figures are dev-only', () => {
	it('MA-378 AC4: vite dev in development with the flag loads the file', () => {
		const { code, warnings } = load('serve', 'development', { env: flag(canary) });
		expect(code).toBe(`export default ${JSON.stringify({ schema: 'household-v5', about: marker })};`);
		expect(warnings).toEqual([]);
		// a path given to the plugin wins over the environment's; a relative one is read from Vite's root
		expect(load('serve', 'development', { path: 'household-local.json', env: flag(wrong) }).code).toContain(marker);
	});

	it('MA-378 AC4: a build with the flag set gives null and never reads the path', () => {
		// The path is a folder: reading it throws, so a build that tried would fail here.
		for (const mode of ['production', 'development']) {
			const { code, warnings } = load('build', mode, { env: flag(dir) });
			expect(code).toBe(NONE);
			expect(warnings).toEqual([]);
		}
		// and the check above bites: the same folder, read under dev:local, throws
		expect(() => load('serve', 'development', { env: flag(dir) })).toThrow();
	});

	it('MA-378 AC4: vitest (mode test) and vite preview (mode production) give null', () => {
		expect(load('serve', 'test', { env: flag(canary) }).code).toBe(NONE);
		expect(load('serve', 'production', { env: flag(canary) }).code).toBe(NONE);
	});

	it('MA-378 AC4: plain vite dev, with no flag or another value, gives null', () => {
		expect(load('serve', 'development', { env: { MYPAISA_LOCAL_FIGURES: canary } }).code).toBe(NONE);
		expect(
			load('serve', 'development', { env: { MYPAISA_FIGURES: 'LOCAL', MYPAISA_LOCAL_FIGURES: canary } }).code
		).toBe(NONE);
	});

	it('MA-378 AC4: dev:local with no file gives null and warns', () => {
		const missing = join(dir, 'nothing-here.json');
		const { code, warnings } = load('serve', 'development', { env: flag(missing) });
		expect(code).toBe(NONE);
		expect(warnings).toHaveLength(1);
		expect(warnings[0]).toContain('no file at');
		expect(warnings[0]).toContain('household-v4');
	});

	it('MA-378 AC4: dev:local refuses a file that is not a household-v5 set', () => {
		expect(() => load('serve', 'development', { env: flag(wrong) })).toThrow('is not a household-v5 figure set');
		expect(() => load('serve', 'development', { env: flag(notJson) })).toThrow('is not JSON');
	});
});
