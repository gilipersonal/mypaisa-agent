import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { localFigures } from './local-figures.ts';

/** MA-388: Home reads the api only on the laptop (`pnpm dev:api`), signed in by the local stack's stub sign-in. A build
 * that would ship api mode is refused until MA-75's sign-in (H4); the dev server, vitest and stub builds pass. */
export function wealthSourceGuard(): Plugin {
	return {
		name: 'mypaisa:wealth-source',
		configResolved(config) {
			if (config.command === 'build' && config.env.VITE_WEALTH_SOURCE === 'api')
				throw new Error(
					'VITE_WEALTH_SOURCE=api is for the laptop (pnpm dev:api): a build reads the stub until MA-75 signs members in.'
				);
		}
	};
}

export default defineConfig({
	plugins: [
		// MA-378: the owner's own figures under `pnpm dev:local` alone; null in every build, preview and test.
		localFigures(),
		wealthSourceGuard(),
		tailwindcss(),
		// SvelteKit 3 takes its configuration here. The web app is a single-page app on S3 and CloudFront
		// (ARCHITECTURE §8.4, MA-73): adapter-static with an index.html fallback, every page rendered in the browser.
		// The CSP is SvelteKit's, with the hashes of its own inline scripts; the api host joins connect-src with MA-266.
		sveltekit({
			adapter: adapter({ fallback: 'index.html', strict: true }),
			serviceWorker: { register: true },
			csp: {
				mode: 'hash',
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					// The fonts are served from the app's own origin (MA-340): no font or stylesheet host but self.
					'style-src': ['self', 'unsafe-inline'],
					'font-src': ['self'],
					'img-src': ['self', 'data:', 'blob:'],
					'connect-src': ['self'],
					'manifest-src': ['self'],
					'worker-src': ['self'],
					'base-uri': ['self'],
					'form-action': ['self'],
					'object-src': ['none']
				}
			}
		})
	],
	server: {
		// Development only: /v1 goes to the local stack (scripts/local/run.py, MA-198), or to MYPAISA_API_PROXY. In dev
		// and prod the app calls the environment's api host, set with MA-266 (ARCHITECTURE §17.2).
		proxy: { '/v1': process.env.MYPAISA_API_PROXY ?? 'http://127.0.0.1:8787' },
		// Test and build output never reloads the page.
		watch: { ignored: ['**/coverage/**', '**/build/**'] }
	},
	test: {
		include: ['src/**/*.test.ts'],
		environment: 'node',
		coverage: {
			provider: 'v8',
			include: ['src/lib/**/*.ts'],
			exclude: ['src/lib/**/*.test.ts', 'src/lib/api-types.d.ts', 'src/lib/components/ui/**'],
			thresholds: { lines: 90, branches: 90, functions: 90, statements: 90 }
		}
	}
});
