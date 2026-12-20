import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ConfigEnv, Plugin, UserConfig } from 'vite';
import { afterEach, describe, expect, it } from 'vitest';
import { DOCUMENT_HOSTS, LOOPBACK_DOCUMENT_HOST } from '#lib/api/document-hosts.ts';
import { CSP_DIRECTIVES, devHost } from '../../../vite.config.ts';

describe('MA-426 AC4: the CSP names no Google host (auth-design §8.4)', () => {
	it('MA-426 AC4: no Google anywhere in the policy: going to Google is a top-level navigation, which the CSP does not govern', () => {
		expect(JSON.stringify(CSP_DIRECTIVES)).not.toMatch(/google/i);
		expect(CSP_DIRECTIVES['script-src']).toEqual(['self']);
		expect(CSP_DIRECTIVES['style-src']).toEqual(['self', 'unsafe-inline']);
		expect(CSP_DIRECTIVES['connect-src']).toEqual(['self', ...DOCUMENT_HOSTS]);
		expect(CSP_DIRECTIVES['frame-src']).toEqual(['none']);
	});

	it('MA-426 AC4: no other host, in any directive: only keywords, data: and blob: images, and the documents bucket (MA-148)', () => {
		const sources: string[] = Object.values(CSP_DIRECTIVES).flat();
		const keywords = ['self', 'unsafe-inline', 'none'];
		expect(sources.filter((v) => !keywords.includes(v) && !(DOCUMENT_HOSTS as readonly string[]).includes(v))).toEqual([
			'data:',
			'blob:'
		]);
		expect(CSP_DIRECTIVES['img-src']).toEqual(['self', 'data:', 'blob:', ...DOCUMENT_HOSTS]);
	});
});

describe('MA-148 AC3: the CSP lets a kept file into the viewer, and nothing else new', () => {
	it('MA-148 AC3: names exactly the documents bucket’s host in each place: the laptop’s file store, dev’s and prod’s S3 (global virtual-hosted, as the backend signs)', () => {
		expect([...DOCUMENT_HOSTS]).toEqual([
			'http://127.0.0.1:7070',
			'https://mypaisa-dev-documents.s3.amazonaws.com',
			'https://mypaisa-prod-documents.s3.amazonaws.com'
		]);
		// Exact hosts: no wildcard, no path, no other bucket or region.
		for (const host of DOCUMENT_HOSTS) {
			expect(host).not.toContain('*');
			expect(new URL(host).pathname).toBe('/');
			expect(new URL(host).origin).toBe(host);
		}
	});

	it('MA-148 AC3: plain http only for exactly the laptop’s file store, every other document host https', () => {
		expect(LOOPBACK_DOCUMENT_HOST).toBe('http://127.0.0.1:7070');
		expect(DOCUMENT_HOSTS.filter((h) => new URL(h).protocol !== 'https:')).toEqual([LOOPBACK_DOCUMENT_HOST]);
	});

	it('MA-148 AC3: lets the bucket in for images (the photo) and fetches (pdf.js reads the PDF), and in no other directive', () => {
		for (const [directive, sources] of Object.entries(CSP_DIRECTIVES)) {
			const hosts = (sources as readonly string[]).filter((v) => (DOCUMENT_HOSTS as readonly string[]).includes(v));
			expect(hosts, directive).toEqual(
				directive === 'img-src' || directive === 'connect-src' ? [...DOCUMENT_HOSTS] : []
			);
		}
	});

	it('MA-148 AC3: pdf.js’s worker is the app’s own asset, nothing is framed, and no script runs from the bucket', () => {
		expect(CSP_DIRECTIVES['worker-src']).toEqual(['self']);
		expect(CSP_DIRECTIVES['frame-src']).toEqual(['none']);
		expect(CSP_DIRECTIVES['script-src']).toEqual(['self']);
		expect(CSP_DIRECTIVES['object-src']).toEqual(['none']);
		expect(CSP_DIRECTIVES['default-src']).toEqual(['self']);
		expect(JSON.stringify(CSP_DIRECTIVES)).not.toMatch(/wasm-unsafe-eval|unsafe-eval/);
	});

	it('MA-185 AC1: fonts stay the app’s own (MA-340), and no script runs inline', () => {
		expect(CSP_DIRECTIVES['font-src']).toEqual(['self']);
		expect(JSON.stringify(CSP_DIRECTIVES)).not.toMatch(/fonts\.(googleapis|gstatic)/);
		expect(CSP_DIRECTIVES['script-src']).not.toContain('unsafe-inline');
		expect(CSP_DIRECTIVES['object-src']).toEqual(['none']);
	});
});

describe('MA-417 AC1: the owner’s HTTPS host on the laptop (auth-design §6.3)', () => {
	const homes: string[] = [];
	afterEach(() => {
		for (const h of homes.splice(0)) rmSync(h, { recursive: true, force: true });
	});

	function home(withCert: boolean): string {
		const h = mkdtempSync(join(tmpdir(), 'mp-home-'));
		homes.push(h);
		if (withCert) {
			const certs = join(h, '.config', 'mypaisa', 'certs');
			mkdirSync(certs, { recursive: true });
			writeFileSync(join(certs, 'local.dashboard-dev.mypaisapp.com.pem'), 'CERT');
			writeFileSync(join(certs, 'local.dashboard-dev.mypaisapp.com-key.pem'), 'KEY');
		}
		return h;
	}

	const run = (plugin: Plugin, env: ConfigEnv) =>
		(plugin.config as (c: UserConfig, e: ConfigEnv) => UserConfig | undefined)({}, env);
	const serve: ConfigEnv = { command: 'serve', mode: 'development' };
	const HOST = { MYPAISA_DEV_HOST: 'local.dashboard-dev.mypaisapp.com' };

	it('MA-425 AC1: serves the host on 8443 with mkcert’s certificate, live reload back through 443, for pnpm dev alone', () => {
		const out = run(devHost(HOST, home(true)), serve);
		expect(out?.server).toMatchObject({
			host: 'local.dashboard-dev.mypaisapp.com',
			port: 8443,
			strictPort: true,
			allowedHosts: ['local.dashboard-dev.mypaisapp.com'],
			ws: { clientPort: 443 }
		});
		const https = out?.server?.https as { cert: Buffer; key: Buffer };
		expect(String(https.cert)).toBe('CERT');
		expect(String(https.key)).toBe('KEY');
	});

	it('MA-425 AC1: MYPAISA_DEV_PORT moves it, and a port pf cannot use, or not a number, refuses to start', () => {
		const h = home(true);
		expect(run(devHost({ ...HOST, MYPAISA_DEV_PORT: '9443' }, h), serve)?.server?.port).toBe(9443);
		for (const bad of ['443', '80', '0', '70000', 'abc', '8443.5', '-1']) {
			expect(() => run(devHost({ ...HOST, MYPAISA_DEV_PORT: bad }, h), serve)).toThrow(/MYPAISA_DEV_PORT/);
		}
	});

	it('MA-417 AC1: with no host named, and in a build, a preview or vitest, it changes nothing', () => {
		const h = home(true);
		expect(run(devHost({}, h), serve)).toBeUndefined();
		expect(run(devHost({ MYPAISA_DEV_HOST: ' ' }, h), serve)).toBeUndefined();
		expect(run(devHost(HOST, h), { command: 'build', mode: 'production' })).toBeUndefined();
		expect(run(devHost(HOST, h), { command: 'serve', mode: 'production' })).toBeUndefined();
		expect(run(devHost(HOST, h), { command: 'serve', mode: 'test' })).toBeUndefined();
	});

	it('MA-417 AC1: a host named without its certificate refuses to start rather than serve plain HTTP', () => {
		expect(() => run(devHost(HOST, home(false)), serve)).toThrow(/its certificate is not at/);
		const h = home(true);
		expect(() => run(devHost({ ...HOST, MYPAISA_DEV_KEY: join(h, 'missing-key.pem') }, h), serve)).toThrow(
			/missing-key\.pem/
		);
	});
});
