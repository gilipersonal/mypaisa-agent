import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ConfigEnv, Plugin, UserConfig } from 'vite';
import { afterEach, describe, expect, it } from 'vitest';
import { CSP_DIRECTIVES, devHost } from '../../../vite.config.ts';

describe('MA-426 AC4: the CSP names no Google host (auth-design §8.4)', () => {
	it('MA-426 AC4: no Google anywhere in the policy: going to Google is a top-level navigation, which the CSP does not govern', () => {
		expect(JSON.stringify(CSP_DIRECTIVES)).not.toMatch(/google/i);
		expect(CSP_DIRECTIVES['script-src']).toEqual(['self']);
		expect(CSP_DIRECTIVES['style-src']).toEqual(['self', 'unsafe-inline']);
		expect(CSP_DIRECTIVES['connect-src']).toEqual(['self']);
		expect(CSP_DIRECTIVES['frame-src']).toEqual(['none']);
	});

	it('MA-426 AC4: no host at all, in any directive: only keywords, and data: and blob: images', () => {
		const sources: string[] = Object.values(CSP_DIRECTIVES).flat();
		const keywords = ['self', 'unsafe-inline', 'none'];
		expect(sources.filter((v) => !keywords.includes(v))).toEqual(['data:', 'blob:']);
		expect(CSP_DIRECTIVES['img-src']).toEqual(['self', 'data:', 'blob:']);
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
