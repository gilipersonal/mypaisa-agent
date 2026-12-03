/** The owner's own figures, on his laptop alone (MA-378). `pnpm dev:local` (`MYPAISA_FIGURES=local vite dev`) loads the
 * household-v5 overlay he made from his own file, `../.local/household-local.json` (git-ignored; MYPAISA_LOCAL_FIGURES
 * names another path), as the module `virtual:mypaisa/local-figures`, and the stub lays its records over household-v5
 * (`#lib/stub/household.ts`). Everywhere else (a build, a preview, vitest, CI, plain `pnpm dev`) the module is
 * `export default null;`, made without touching the filesystem, so no build can carry the owner's figures;
 * `scripts/web_gates.sh` builds with the flag set and a canary file, and fails if the canary reaches the build. No agent
 * runs `dev:local` or reads `.local/`. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

export const LOCAL_FIGURES_ID = 'virtual:mypaisa/local-figures';
const RESOLVED_ID = `\0${LOCAL_FIGURES_ID}`;
/** The overlay's default path, from web/. */
export const LOCAL_FIGURES_PATH = '../.local/household-local.json';
const NONE = 'export default null;';

const isMissing = (e: unknown) => typeof e === 'object' && e !== null && 'code' in e && e.code === 'ENOENT';

export function localFigures(opts: { path?: string; env?: NodeJS.ProcessEnv } = {}): Plugin {
	const env = opts.env ?? process.env;
	let active = false;
	let root = process.cwd();
	return {
		name: 'mypaisa:local-figures',
		configResolved(config) {
			// Only Vite's dev server, in development mode, with the flag: `vite build` is 'build', `vite preview` is
			// 'production' and vitest is 'test'.
			active = config.command === 'serve' && config.mode === 'development' && env.MYPAISA_FIGURES === 'local';
			root = config.root;
		},
		resolveId(id) {
			return id === LOCAL_FIGURES_ID ? RESOLVED_ID : null;
		},
		load(id) {
			if (id !== RESOLVED_ID) return null;
			if (!active) return NONE;
			const file = resolve(root, opts.path ?? env.MYPAISA_LOCAL_FIGURES ?? LOCAL_FIGURES_PATH);
			let text: string;
			try {
				text = readFileSync(file, 'utf8');
			} catch (e) {
				if (!isMissing(e)) throw e;
				this.warn(`MYPAISA_FIGURES=local: no file at ${file}; the stub keeps household-v5.`);
				return NONE;
			}
			let figures: unknown;
			try {
				figures = JSON.parse(text);
			} catch {
				this.error(`MYPAISA_FIGURES=local: ${file} is not JSON.`);
			}
			const schema =
				typeof figures === 'object' && figures !== null && 'schema' in figures ? figures.schema : undefined;
			if (schema !== 'household-v5') this.error(`MYPAISA_FIGURES=local: ${file} is not a household-v5 figure set.`);
			return `export default ${JSON.stringify(figures)};`;
		}
	};
}
