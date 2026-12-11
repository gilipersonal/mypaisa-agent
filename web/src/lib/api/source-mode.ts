/** Which source the web app's wealth reads come from (MA-411).
 *
 * The owner, 11 Dec 2026: "in future everything should load from DB for the screens completed". So the dev server reads every
 * screen whose backend is built (Home since MA-388, Assets and one asset since MA-217) from the local stack's api by
 * default, and the stub only when asked: `VITE_WEALTH_SOURCE=stub` (`pnpm dev:stub`, and `pnpm dev:local`, which loads
 * the owner's own figures into the stub). A build is never in api mode until MA-75 signs members in: an explicit `api`
 * is refused by `wealthSourceGuard` in vite.config.ts, and without it a build (DEV false) reads the stub. */
export type SourceMode = 'api' | 'stub';

export interface SourceEnv {
	readonly DEV: boolean;
	readonly VITE_WEALTH_SOURCE?: string | undefined;
}

export function sourceMode(env: SourceEnv): SourceMode {
	if (env.VITE_WEALTH_SOURCE === 'stub') return 'stub';
	if (env.VITE_WEALTH_SOURCE === 'api') return 'api';
	return env.DEV ? 'api' : 'stub';
}
