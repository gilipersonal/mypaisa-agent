import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { localFigures } from './local-figures.ts';

/** The documents bucket's host in each place a kept file is opened from (MA-148, the pick A): the viewer shows the photo
 * with an <img> and pdf.js fetches the PDF, from the five-minute link the api answers, so `img-src` and `connect-src`
 * name these and nothing else; nothing is framed. On AWS the backend's S3 client signs links on the bucket's global
 * virtual-hosted host (`<bucket>.s3.amazonaws.com`); on the laptop the loopback file store (versitygw) answers. One build serves every place: CI builds the web app once and the release
 * publishes that same build to dev and then prod, and `pnpm preview` serves a build on the laptop for e2e and QA, so the
 * build cannot know which host it is for, and names the three, each exact (no wildcard, no other bucket). */
export const DOCUMENT_HOSTS = [
	'http://127.0.0.1:7070',
	'https://mypaisa-dev-documents.s3.amazonaws.com',
	'https://mypaisa-prod-documents.s3.amazonaws.com'
] as const;

/** The page's CSP, SvelteKit's, with the hashes of its own inline scripts added in the build. The api is same-origin
 * (auth-design §1.3, OQ-2), so `self` is every call. It names no Google host (MA-426): Google's sign-in is MyPaisa's own
 * button and a top-level navigation to Google's page and back, which the CSP does not govern, so no Google script,
 * frame, call or stylesheet is let in, and the page frames nothing. Fonts stay the app's own (MA-340). The one host it
 * names is a kept file's, the documents bucket's, for images and fetches (DOCUMENT_HOSTS, MA-148); pdf.js's worker is
 * the app's own asset (`worker-src 'self'`). */
export const CSP_DIRECTIVES = {
	'default-src': ['self'],
	'script-src': ['self'],
	// The fonts are served from the app's own origin (MA-340): no font or stylesheet host but self.
	'style-src': ['self', 'unsafe-inline'],
	'font-src': ['self'],
	'img-src': ['self', 'data:', 'blob:', ...DOCUMENT_HOSTS],
	'connect-src': ['self', ...DOCUMENT_HOSTS],
	'frame-src': ['none'],
	'manifest-src': ['self'],
	'worker-src': ['self'],
	'base-uri': ['self'],
	'form-action': ['self'],
	'object-src': ['none']
} as const;

/** The owner's HTTPS host on the laptop (auth-design §6.3, OQ-3; §10 E): with `MYPAISA_DEV_HOST` set
 * (`local.dashboard-dev.mypaisapp.com`), `pnpm dev` serves that host over HTTPS with mkcert's certificate, from
 * `~/.config/mypaisa/certs/<host>.pem` and `<host>-key.pem` (or `MYPAISA_DEV_CERT` and `MYPAISA_DEV_KEY`), so the session
 * cookie is `__Host-` and `Secure` and the passkeys' relying party is that host, as on dev. A host named without its
 * certificate refuses to start rather than serve plain HTTP. Only Vite's dev server: a build, a preview and vitest
 * never read it. Stub mode stays on http://localhost:5173.
 *
 * macOS lets an ordinary process take a port under 1024 only on every address, never on 127.0.0.1 (MA-425), so Vite
 * listens on `MYPAISA_DEV_PORT` (8443 by default, 1024 to 65535) on the host's loopback address, and a pf rule on lo0
 * forwards 443 to it (auth-design §10 E). The page's origin stays the host with no port, so live reload is told to
 * come back through 443 too: the CSP's connect-src 'self' admits nothing else. */
export function devHost(env: NodeJS.ProcessEnv = process.env, home: string = homedir()): Plugin {
	return {
		name: 'mypaisa:dev-host',
		config(_config, { command, mode }) {
			const host = env.MYPAISA_DEV_HOST?.trim();
			if (command !== 'serve' || mode !== 'development' || !host) return undefined;
			const certs = join(home, '.config', 'mypaisa', 'certs');
			const cert = env.MYPAISA_DEV_CERT ?? join(certs, `${host}.pem`);
			const key = env.MYPAISA_DEV_KEY ?? join(certs, `${host}-key.pem`);
			if (!existsSync(cert) || !existsSync(key)) {
				throw new Error(
					`MYPAISA_DEV_HOST is ${host}, but its certificate is not at ${cert} and ${key} (auth-design §10, step E).`
				);
			}
			const given = env.MYPAISA_DEV_PORT?.trim();
			const raw = given === undefined || given === '' ? '8443' : given;
			const port = Number(raw);
			if (!/^\d+$/.test(raw) || port < 1024 || port > 65535) {
				throw new Error(`MYPAISA_DEV_PORT is ${raw}: a port from 1024 to 65535, which pf forwards 443 to (MA-425).`);
			}
			return {
				server: {
					host,
					port,
					strictPort: true,
					allowedHosts: [host],
					https: { cert: readFileSync(cert), key: readFileSync(key) },
					ws: { clientPort: 443 }
				}
			};
		}
	};
}

export default defineConfig({
	plugins: [
		// MA-378: the owner's own figures under `pnpm dev:local` alone; null in every build, preview and test.
		localFigures(),
		devHost(),
		tailwindcss(),
		// SvelteKit 3 takes its configuration here. The web app is a single-page app on S3 and CloudFront
		// (ARCHITECTURE §8.4, MA-73): adapter-static with an index.html fallback, every page rendered in the browser.
		sveltekit({
			adapter: adapter({ fallback: 'index.html', strict: true }),
			serviceWorker: { register: true },
			csp: {
				mode: 'hash',
				directives: {
					'default-src': [...CSP_DIRECTIVES['default-src']],
					'script-src': [...CSP_DIRECTIVES['script-src']],
					'style-src': [...CSP_DIRECTIVES['style-src']],
					'font-src': [...CSP_DIRECTIVES['font-src']],
					'img-src': [...CSP_DIRECTIVES['img-src']],
					'connect-src': [...CSP_DIRECTIVES['connect-src']],
					'frame-src': [...CSP_DIRECTIVES['frame-src']],
					'manifest-src': [...CSP_DIRECTIVES['manifest-src']],
					'worker-src': [...CSP_DIRECTIVES['worker-src']],
					'base-uri': [...CSP_DIRECTIVES['base-uri']],
					'form-action': [...CSP_DIRECTIVES['form-action']],
					'object-src': [...CSP_DIRECTIVES['object-src']]
				}
			}
		})
	],
	server: {
		// Development only: /v1 goes to the local stack (scripts/local/run.py, MA-198), or to MYPAISA_API_PROXY, so the api
		// is same-origin and carries the session cookie, as CloudFront makes it on dev (auth-design §1.3, OQ-2).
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
