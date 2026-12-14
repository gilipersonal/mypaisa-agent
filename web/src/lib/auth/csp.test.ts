import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ConfigEnv, Plugin, UserConfig } from 'vite';
import { afterEach, describe, expect, it } from 'vitest';
import { CSP_DIRECTIVES, GOOGLE_SIGN_IN, devHost } from '../../../vite.config.ts';
import { GIS_SRC } from './google.ts';

describe('MA-185 AC1: the CSP lets in Google’s sign-in and nothing else of Google’s (auth-design §8.4, [S8])', () => {
	it('MA-185 AC1: Google’s script, its frames, its calls and its button’s style, by their exact paths', () => {
		expect(GOOGLE_SIGN_IN.script).toBe(GIS_SRC);
		expect(CSP_DIRECTIVES['script-src']).toEqual(['self', 'https://accounts.google.com/gsi/client']);
		expect(CSP_DIRECTIVES['frame-src']).toEqual(['https://accounts.google.com/gsi/']);
		expect(CSP_DIRECTIVES['connect-src']).toEqual(['self', 'https://accounts.google.com/gsi/']);
		expect(CSP_DIRECTIVES['style-src']).toEqual(['self', 'unsafe-inline', 'https://accounts.google.com/gsi/style']);
	});

	it('MA-185 AC1: fonts stay the app’s own, and no other host is named anywhere (MA-340)', () => {
		expect(CSP_DIRECTIVES['font-src']).toEqual(['self']);
		const hosts = Object.values(CSP_DIRECTIVES)
			.flat()
			.filter((v) => v.includes('://'));
		expect(hosts.every((h) => h.startsWith('https://accounts.google.com/gsi/'))).toBe(true);
		expect(JSON.stringify(CSP_DIRECTIVES)).not.toMatch(/fonts\.(googleapis|gstatic)/);
		expect(CSP_DIRECTIVES['script-src']).not.toContain('unsafe-inline');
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
