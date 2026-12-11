// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {
		interface Error {
			message: string;
			code?: string;
		}
	}

	interface ImportMetaEnv {
		/** MA-388: `api` reads Home from the local stack's api (`pnpm dev:api`); unset or `stub`, the stub. A build refuses
		 * `api` until MA-75 (vite.config.ts). */
		readonly VITE_WEALTH_SOURCE?: 'api' | 'stub';
	}
}

export {};
