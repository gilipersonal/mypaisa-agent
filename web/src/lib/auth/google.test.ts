import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	GIS_SRC,
	GoogleButton,
	RENONCE_MS,
	forgetGoogle,
	googleTheme,
	googleWidth,
	loadGoogle,
	type GoogleButtonLook,
	type GoogleClock,
	type GoogleIdentity,
	type GoogleInit
} from './google.ts';

/** Google Identity Services, as the page sees `google.accounts.id`: it keeps each initialise and each button drawn. */
function gis() {
	const inits: GoogleInit[] = [];
	const drawn: { parent: unknown; look: GoogleButtonLook }[] = [];
	const id: GoogleIdentity = {
		initialize: (init) => inits.push(init),
		renderButton: (parent, look) => drawn.push({ parent, look })
	};
	return { id, inits, drawn };
}

/** A clock whose timers a test fires by hand. */
function clock() {
	const timers = new Map<number, () => void>();
	let next = 0;
	const c: GoogleClock & { fire(): Promise<void>; pending(): number; last: number } = {
		last: 0,
		setTimeout(fn, ms) {
			next += 1;
			timers.set(next, fn);
			c.last = ms;
			return next;
		},
		clearTimeout(id) {
			timers.delete(id as number);
		},
		async fire() {
			const due = [...timers.values()];
			timers.clear();
			for (const fn of due) fn();
			await new Promise((done) => setTimeout(done, 0));
		},
		pending: () => timers.size
	};
	return c;
}

function button(
	google: GoogleIdentity,
	opts: { hint?: string; nonces?: string[]; failNonce?: boolean; width?: number } = {},
	c: GoogleClock = clock()
) {
	const tokens: string[] = [];
	const failures: unknown[] = [];
	const nonces = [...(opts.nonces ?? ['n1', 'n2', 'n3', 'n4'])];
	const slot = { clientWidth: opts.width ?? 380 } as HTMLElement;
	const b = new GoogleButton(
		google,
		{
			slot,
			clientId: 'web.apps.googleusercontent.com',
			nonce: () =>
				opts.failNonce ? Promise.reject(new TypeError('offline')) : Promise.resolve(nonces.shift() ?? 'nX'),
			onToken: (t) => tokens.push(t),
			onFailure: (e) => failures.push(e),
			text: opts.hint ? 'continue_with' : 'signin_with',
			theme: 'outline',
			loginHint: opts.hint
		},
		c
	);
	return { b, tokens, failures, slot };
}

describe('MA-185 AC1: Google’s own button, on a live nonce (auth-design §3.1, §8.4; Google mocked)', () => {
	it('MA-185 AC1: initialises Google with the api’s nonce, popup and FedCM, never auto-select, and draws the button in the slot', async () => {
		const g = gis();
		const { b, slot } = button(g.id);
		await b.start();
		expect(g.inits).toHaveLength(1);
		const init = g.inits[0];
		expect(init).toMatchObject({
			client_id: 'web.apps.googleusercontent.com',
			nonce: 'n1',
			auto_select: false,
			ux_mode: 'popup',
			use_fedcm_for_button: true
		});
		expect(init && 'login_hint' in init).toBe(false);
		expect(g.drawn).toEqual([
			{
				parent: slot,
				look: {
					type: 'standard',
					theme: 'outline',
					size: 'large',
					text: 'signin_with',
					shape: 'rectangular',
					logo_alignment: 'center',
					width: 380
				}
			}
		]);
	});

	it('MA-416 AC1: on a claim it names the address the owner gave as Google’s hint, and says Continue', async () => {
		const g = gis();
		await button(g.id, { hint: 'mashu@example.com' }).b.start();
		expect(g.inits[0]?.login_hint).toBe('mashu@example.com');
		expect(g.drawn[0]?.look.text).toBe('continue_with');
	});

	it('MA-185 AC1: Google’s answer goes to the page, and the spent nonce is replaced at once', async () => {
		const g = gis();
		const { b, tokens } = button(g.id);
		await b.start();
		g.inits[0]?.callback({ credential: 'id.token.1' });
		await b.start();
		expect(tokens).toEqual(['id.token.1']);
		expect(g.inits.map((i) => i.nonce)).toEqual(['n1', 'n2', 'n3']);
	});

	it('MA-185 AC1: draws again with a fresh nonce 8 minutes on, before the api’s 10 run out', async () => {
		const c = clock();
		const g = gis();
		const { b } = button(g.id, {}, c);
		await b.start();
		expect(c.last).toBe(RENONCE_MS);
		expect(RENONCE_MS).toBe(480_000);
		await c.fire();
		expect(g.inits.map((i) => i.nonce)).toEqual(['n1', 'n2']);
		expect(g.drawn).toHaveLength(2);
	});

	it('MA-185 AC1: once stopped it draws no more, and a late answer from Google is ignored', async () => {
		const c = clock();
		const g = gis();
		const { b, tokens } = button(g.id, {}, c);
		await b.start();
		b.stop();
		expect(c.pending()).toBe(0);
		g.inits[0]?.callback({ credential: 'late' });
		await b.start();
		expect(tokens).toEqual([]);
		expect(g.inits).toHaveLength(1);
	});

	it('MA-185 AC3: a nonce the api will not give is reported, and nothing is drawn', async () => {
		const g = gis();
		const { b, failures } = button(g.id, { failNonce: true });
		await b.start();
		expect(failures).toHaveLength(1);
		expect(g.inits).toEqual([]);
		expect(g.drawn).toEqual([]);
	});

	it('MA-185 AC1: a stop while the nonce is on its way draws nothing and reports nothing', async () => {
		const g = gis();
		const failing = button(g.id, { failNonce: true });
		const first = failing.b.start();
		failing.b.stop();
		await first;
		expect(failing.failures).toEqual([]);
		const fine = button(g.id);
		const second = fine.b.start();
		fine.b.stop();
		await second;
		expect(g.inits).toEqual([]);
	});

	it('MA-185 AC1: on the page’s own clock, the next draw is set, and stopping clears it', async () => {
		vi.useFakeTimers();
		try {
			const g = gis();
			const slot = { clientWidth: 380 } as HTMLElement;
			const b = new GoogleButton(g.id, {
				slot,
				clientId: 'web',
				nonce: () => Promise.resolve('n1'),
				onToken: () => undefined,
				onFailure: () => undefined,
				text: 'signin_with',
				theme: 'filled_black'
			});
			await b.start();
			expect(vi.getTimerCount()).toBe(1);
			b.stop();
			expect(vi.getTimerCount()).toBe(0);
		} finally {
			vi.useRealTimers();
		}
	});

	it('MA-185 AC1: the button is the slot’s width, as wide as Google draws it', () => {
		expect(googleWidth(380)).toBe(380);
		expect(googleWidth(120)).toBe(200);
		expect(googleWidth(900)).toBe(400);
		expect(googleWidth(301.6)).toBe(302);
	});

	it('MA-185 AC1: the button follows the page’s theme: outlined in light, filled black in dark', () => {
		const root = (...names: string[]) => ({ classList: { contains: (n: string) => names.includes(n) } }) as never;
		expect(googleTheme(root('t-dark'), false)).toBe('filled_black');
		expect(googleTheme(root('t-light'), true)).toBe('outline');
		expect(googleTheme(root(), true)).toBe('filled_black');
		expect(googleTheme(root(), false)).toBe('outline');
	});
});

describe('MA-185 AC1: Google’s script, loaded only where it is used (§8.4)', () => {
	afterEach(() => {
		forgetGoogle();
	});

	/** A document that keeps the scripts added to its head; a test fires their load or error. */
	function page() {
		const scripts: { src: string; async: boolean; on: Record<string, () => void> }[] = [];
		const doc = {
			createElement: () => {
				const s = {
					src: '',
					async: false,
					on: {} as Record<string, () => void>,
					addEventListener(type: string, fn: () => void) {
						s.on[type] = fn;
					}
				};
				scripts.push(s);
				return s;
			},
			head: { append: vi.fn() }
		};
		return { doc: doc as unknown as Document, scripts };
	}

	it('MA-185 AC1: adds Google’s client script once, and resolves with google.accounts.id when it has loaded', async () => {
		const { doc, scripts } = page();
		const scope: Record<string, unknown> = {};
		const loading = loadGoogle(doc, scope);
		expect(loadGoogle(doc, scope)).toBe(loading);
		expect(scripts).toHaveLength(1);
		expect(scripts[0]?.src).toBe(GIS_SRC);
		expect(GIS_SRC).toBe('https://accounts.google.com/gsi/client');
		expect(scripts[0]?.async).toBe(true);
		const g = gis();
		scope.google = { accounts: { id: g.id } };
		scripts[0]?.on.load?.();
		await expect(loading).resolves.toBe(g.id);
		// loaded already: no second script
		await expect(loadGoogle(doc, scope)).resolves.toBe(g.id);
		expect(scripts).toHaveLength(1);
	});

	it('MA-185 AC1: in the page, a script already loaded is used as it is, with no second script', async () => {
		const g = gis();
		const append = vi.fn();
		vi.stubGlobal('document', { createElement: vi.fn(), head: { append } });
		vi.stubGlobal('google', { accounts: { id: g.id } });
		try {
			await expect(loadGoogle()).resolves.toBe(g.id);
			expect(append).not.toHaveBeenCalled();
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it('MA-185 AC3: a script that cannot load, or loads without google.accounts.id, fails, and the next call tries again', async () => {
		const { doc, scripts } = page();
		const scope = {};
		const blocked = loadGoogle(doc, scope);
		scripts[0]?.on.error?.();
		await expect(blocked).rejects.toThrow('could not be loaded');
		const empty = loadGoogle(doc, scope);
		expect(scripts).toHaveLength(2);
		scripts[1]?.on.load?.();
		await expect(empty).rejects.toThrow('without google.accounts.id');
	});
});
