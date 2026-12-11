import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sourceMode } from './source-mode.ts';

describe('which source the wealth reads come from', () => {
	it('MA-411 AC1: the dev server reads the finished screens from the api by default', () => {
		expect(sourceMode({ DEV: true })).toBe('api');
		expect(sourceMode({ DEV: true, VITE_WEALTH_SOURCE: '' })).toBe('api');
	});

	it('MA-411 AC1: the stub only on request (pnpm dev:stub, pnpm dev:local)', () => {
		expect(sourceMode({ DEV: true, VITE_WEALTH_SOURCE: 'stub' })).toBe('stub');
	});

	it('MA-411 AC2: a build reads the stub unless api is asked for, which the build guard refuses', () => {
		expect(sourceMode({ DEV: false })).toBe('stub');
		expect(sourceMode({ DEV: false, VITE_WEALTH_SOURCE: 'stub' })).toBe('stub');
		expect(sourceMode({ DEV: false, VITE_WEALTH_SOURCE: 'api' })).toBe('api');
	});

	it('MA-411: the shell writes the same rule inline, so a build drops the api path and the local sign-in', () => {
		const shell = readFileSync(new URL('../components/shell/AppShell.svelte', import.meta.url), 'utf8');
		const rule =
			"import.meta.env.VITE_WEALTH_SOURCE === 'api' ||\n\t\t(import.meta.env.DEV && import.meta.env.VITE_WEALTH_SOURCE !== 'stub')";
		expect(shell).toContain(rule);
		const inline = (env: { DEV: boolean; VITE_WEALTH_SOURCE?: string | undefined }) =>
			env.VITE_WEALTH_SOURCE === 'api' || (env.DEV && env.VITE_WEALTH_SOURCE !== 'stub') ? 'api' : 'stub';
		for (const DEV of [true, false])
			for (const VITE_WEALTH_SOURCE of [undefined, '', 'stub', 'api'])
				expect(inline({ DEV, VITE_WEALTH_SOURCE }), `${String(DEV)} ${String(VITE_WEALTH_SOURCE)}`).toBe(
					sourceMode({ DEV, VITE_WEALTH_SOURCE })
				);
	});
});
