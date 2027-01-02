import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Means } from './open.ts';
import type { World, WorldEvents, WorldOptions } from './types.ts';

type Ear = (said: never) => void;

/** A world that only remembers what it was given and told, and says what the test has it say. */
class Fake {
	static made: Fake[] = [];
	static fails = false;
	front: World['front'];
	level: World['level'];
	thing: World['thing'];
	freed = false;
	readonly said: [string, ...unknown[]][] = [];
	readonly ears = new Map<string, Ear[]>();
	readonly view = { style: { opacity: '', transition: '' }, nextSibling: null };
	readonly real: boolean;
	readonly o: WorldOptions;
	lost: (why: unknown) => void = () => undefined;
	built: unknown;
	constructor(real: boolean, o: WorldOptions) {
		this.real = real;
		this.o = o;
		this.front = o.front ?? 'property';
		this.level = o.level ?? 0;
		this.thing = o.thing ?? null;
		Fake.made.push(this);
		(o.host as unknown as Host).views.push(this.view);
	}
	on(event: string, f: Ear): void {
		this.ears.set(event, [...(this.ears.get(event) ?? []), f]);
	}
	say<K extends keyof WorldEvents>(event: K, said?: WorldEvents[K]): void {
		for (const f of this.ears.get(event) ?? []) f(said as never);
	}
	free(): void {
		this.freed = true;
	}
	at(id: string): string {
		return `${this.real ? '3D' : 'drawn'} ${id}`;
	}
	arc(t: number): { x: number; y: number } {
		return { x: t, y: 0 };
	}
	order(kind: string): string[] {
		return [kind];
	}
	#told =
		(name: string) =>
		(...given: unknown[]): void => {
			this.said.push([name, ...given]);
		};
	go = this.#told('go');
	near = this.#told('near');
	month = this.#told('month');
	part = this.#told('part');
	light = this.#told('light');
	hide = this.#told('hide');
	night = this.#told('night');
	pad = this.#told('pad');
	fit = this.#told('fit');
}
class Host {
	readonly style = { background: '' };
	readonly views: Fake['view'][] = [];
	get firstChild(): Fake['view'] | null {
		return this.views[0] ?? null;
	}
}

let later: { f: () => void; ms: number }[] = [];
let idle: (() => void) | null = null;
let answer: { yes: () => Promise<void>; no: () => Promise<void> };
const calledOff = vi.fn();
/** How often building the islands stops to let the page go on, and whether it fails after that. */
let pauses = 0;
let brokenBuild = false;

function meansOf(over: Partial<Means> = {}): Means {
	return {
		drawn: (o) => new Fake(false, o) as unknown as World,
		able: () => true,
		load: () =>
			new Promise((yes, no) => {
				const make = (
					_: unknown,
					o: WorldOptions,
					opening: { lost: (why: unknown) => void; built?: unknown }
				): World => {
					if (Fake.fails) throw new Error('no shader');
					const made = new Fake(true, o);
					made.lost = opening.lost;
					made.built = opening.built;
					return made as unknown as World;
				};
				function* build(_: unknown, o: { night: boolean; hidden: boolean; today?: string }) {
					const { night, hidden, today } = o;
					for (let i = 0; i < pauses; i++) yield;
					if (brokenBuild) throw new Error('no such shape');
					return { night, hidden, today };
				}
				answer = {
					yes: async () => {
						yes({ three: {}, make, build } as never);
						await vi.advanceTimersByTimeAsync(0);
					},
					no: async () => {
						no(new Error('offline'));
						await vi.advanceTimersByTimeAsync(0);
					}
				};
			}),
		idle: (f) => {
			idle = f;
			return calledOff;
		},
		later: (f, ms) => {
			later.push({ f, ms });
		},
		...over
	};
}
/** Runs whatever was put off for `ms`. */
const pass = (ms: number): void => {
	const due = later.filter((x) => x.ms === ms);
	later = later.filter((x) => x.ms !== ms);
	for (const { f } of due) f();
};
let host: Host;
/** 3D is kept once it is here, so each test has the module fresh. */
async function open(over: Partial<WorldOptions> = {}, means = meansOf()): Promise<World> {
	const { openWorld } = await import('./open.ts');
	return openWorld(
		{
			host: host as unknown as HTMLElement,
			isles: [],
			stones: [],
			night: false,
			calm: false,
			hidden: false,
			...over
		},
		means
	);
}
const nth = (i: number): Fake => {
	const it = Fake.made.at(i);
	if (!it) throw new Error('nothing was opened');
	return it;
};
const drawn = (): Fake => nth(0);
const now = (): Fake => nth(-1);

beforeEach(() => {
	vi.useFakeTimers();
	vi.resetModules();
	vi.spyOn(console, 'warn').mockImplementation(() => undefined);
	Fake.made = [];
	Fake.fails = false;
	pauses = 0;
	brokenBuild = false;
	later = [];
	idle = null;
	host = new Host();
	calledOff.mockClear();
});
afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe('where there is 3D', () => {
	it('MA-497: three.js is not asked for until the page has nothing better to do', async () => {
		const load = vi.fn(() => new Promise<never>(() => undefined));
		const w = await open({}, meansOf({ load }));
		expect(load).not.toHaveBeenCalled();
		expect([w.real, Fake.made.length]).toEqual([false, 1]);
		idle?.();
		expect(load).toHaveBeenCalledTimes(1);
	});
	it('MA-497: come in a blink, only the sky is seen before it, and the islands arrive in 3D', async () => {
		const w = await open();
		expect(drawn().view.style.opacity).toBe('0');
		expect(host.style.background).toContain('linear-gradient');
		idle?.();
		await answer.yes();
		expect(w.real).toBe(true);
		expect(now().o.arrive).toBe(true);
		pass(0);
		expect(drawn().freed).toBe(true);
	});
	it('MA-497: the islands are built one by one, the page free between two, and stand once all are there', async () => {
		pauses = 2;
		const w = await open();
		idle?.();
		await answer.yes();
		expect(w.real).toBe(false);
		pass(0);
		expect(w.real).toBe(false);
		pass(0);
		expect([w.real, now().built]).toEqual([true, { night: false, hidden: false }]);
	});
	it('MA-497 R2-f403: both worlds are told the day of the document', async () => {
		await open({ today: '2026-12-02' });
		expect(now().o.today).toBe('2026-12-02');
		idle?.();
		await answer.yes();
		pass(0);
		expect(now().o.today).toBe('2026-12-02');
		expect(now().built).toMatchObject({ today: '2026-12-02' });
	});
	it('MA-497: a page left while they are being built builds no more of them', async () => {
		pauses = 2;
		const w = await open();
		idle?.();
		await answer.yes();
		w.free();
		pass(0);
		expect([Fake.made.length, later.filter((x) => x.ms === 0).length]).toEqual([1, 0]);
	});
	it('MA-497: come late, the drawn world is there meanwhile, and 3D takes its place where it stands, once it is still', async () => {
		const w = await open({ pad: { top: 10 } });
		pass(600);
		expect(drawn().view.style.opacity).toBe('');
		drawn().say('frame');
		Object.assign(drawn(), { front: 'cash', level: 2, thing: 'pot' });
		w.pad({ left: 5 });
		w.night(true);
		w.hide(true);
		w.part({ cash: 0.5 });
		w.month({ at: 0.2, stones: { a: 1 }, lift: { cash: 1 } });
		w.month({ at: 0.4, stones: { b: 2 } });
		const keep = (): boolean => true;
		w.light(keep);
		idle?.();
		await answer.yes();
		// someone is turning it: the two are the same only where they stand
		expect(w.real).toBe(false);
		drawn().say('settle');
		expect(w.real).toBe(true);
		expect(now().o).toMatchObject({
			front: 'cash',
			level: 2,
			thing: 'pot',
			night: true,
			hidden: true,
			pad: { top: 10, left: 5 },
			arrive: false
		});
		expect(now().said).toEqual([
			['month', { at: 0.4, stones: { a: 1, b: 2 }, lift: { cash: 1 } }, 0],
			['part', { cash: 0.5 }, 0],
			['light', keep]
		]);
		expect(drawn().freed).toBe(false);
		pass(320);
		expect(drawn().freed).toBe(true);
	});
	it('MA-497: one that is never still is taken over all the same, and only once', async () => {
		await open();
		pass(600);
		drawn().say('frame');
		idle?.();
		await answer.yes();
		pass(2500);
		expect(now().real).toBe(true);
		drawn().say('settle');
		expect(Fake.made).toHaveLength(2);
	});
	it('MA-497: the next page opens in 3D at once, with its arrival', async () => {
		await open();
		idle?.();
		await answer.yes();
		Fake.made = [];
		host = new Host();
		const w = await open();
		expect([w.real, Fake.made.length, now().o.arrive]).toEqual([true, 1, true]);
		expect((await open({ arrive: false })).real).toBe(true);
		expect(now().o.arrive).toBe(false);
	});
	it('MA-497: Reduce Motion switched on is followed by whichever world is drawn', async () => {
		let calm = false;
		const { openWorld } = await import('./open.ts');
		openWorld(
			{
				host: host as unknown as HTMLElement,
				isles: [],
				stones: [],
				night: false,
				hidden: false,
				get calm() {
					return calm;
				}
			},
			meansOf()
		);
		idle?.();
		await answer.yes();
		expect(Fake.made.map((w) => w.o.calm)).toEqual([false, false]);
		calm = true;
		expect(Fake.made.map((w) => w.o.calm)).toEqual([true, true]);
	});
});

describe('where there is none', () => {
	it('MA-497: the drawn world is simply there, and three.js is never fetched', async () => {
		const load = vi.fn();
		const w = await open({}, meansOf({ able: () => false, load }));
		expect(drawn().view.style.opacity).toBe('');
		expect(idle).toBeNull();
		expect([w.real, load.mock.calls.length]).toEqual([false, 0]);
	});
	it('MA-497: when it cannot be fetched the drawn world comes up and stays', async () => {
		const w = await open();
		idle?.();
		await answer.no();
		expect(drawn().view.style.opacity).toBe('');
		expect([w.real, Fake.made.length]).toEqual([false, 1]);
	});
	it('MA-497: when it cannot start the drawn world comes up and stays', async () => {
		Fake.fails = true;
		const w = await open();
		idle?.();
		await answer.yes();
		expect(drawn().view.style.opacity).toBe('');
		expect([w.real, w.at('cash')]).toEqual([false, 'drawn cash']);
	});
	it('MA-497: when an island cannot be built the drawn world comes up and stays', async () => {
		brokenBuild = true;
		const w = await open();
		idle?.();
		await answer.yes();
		expect([w.real, drawn().view.style.opacity, Fake.made.length]).toEqual([false, '', 1]);
	});
	it('MA-497: when the graphics are lost it is drawn from then on, in the same place', async () => {
		const w = await open();
		idle?.();
		await answer.yes();
		const three = now();
		w.month({ at: 0.7, stones: {} });
		Object.assign(three, { front: 'deposits', level: 1 });
		three.lost('gone');
		expect(three.freed).toBe(true);
		expect(w.real).toBe(false);
		expect(now().o).toMatchObject({ front: 'deposits', level: 1, arrive: false });
		expect(now().said).toEqual([['month', { at: 0.7, stones: {}, lift: {} }, 0]]);
		// a world that is no longer seen has nothing more to lose
		three.lost('again');
		expect(Fake.made).toHaveLength(3);
	});
});

describe('one world for whoever holds it', () => {
	it('MA-497: it passes on what is asked and what is said, and only of the one that is seen', async () => {
		const w = await open();
		const heard: unknown[] = [];
		w.on('front', (k) => heard.push(k));
		w.on('settle', () => heard.push('settle'));
		drawn().say('front', 'cash');
		idle?.();
		await answer.yes();
		drawn().say('front', 'property');
		now().say('front', 'pensions');
		now().say('settle');
		expect(heard).toEqual(['cash', 'pensions', 'settle']);
		now().said.length = 0;
		w.go(1, { ms: 5 });
		w.near('cash');
		w.fit();
		expect(now().said).toEqual([['go', 1, { ms: 5 }], ['near', 'cash'], ['fit']]);
		expect([w.at('x'), w.arc(0.5), w.order('cash')]).toEqual(['3D x', { x: 0.5, y: 0 }, ['cash']]);
		expect([w.front, w.level, w.thing]).toEqual(['property', 0, null]);
	});
	it('MA-497: freed before 3D came, nothing comes after it', async () => {
		const w = await open();
		idle?.();
		w.free();
		await answer.yes();
		pass(600);
		expect(calledOff).toHaveBeenCalled();
		expect([Fake.made.length, drawn().freed]).toEqual([1, true]);
		drawn().say('front', 'cash');
	});
});

describe('what the browser is asked', () => {
	const page = (o: { gl?: boolean; less?: boolean; saves?: boolean }) => {
		const lose = vi.fn();
		vi.stubGlobal('navigator', { connection: { saveData: o.saves ?? false } });
		vi.stubGlobal('document', {
			createElement: () => ({ getContext: () => (o.gl ? { getExtension: () => ({ loseContext: lose }) } : null) })
		});
		vi.stubGlobal('window', { matchMedia: () => ({ matches: o.less ?? false }), setTimeout });
		return lose;
	};
	afterEach(() => vi.unstubAllGlobals());
	const opened = async (o: Parameters<typeof page>[0]): Promise<{ veiled: boolean; lose: ReturnType<typeof page> }> => {
		const lose = page(o);
		vi.doMock('./flat/flat.ts', () => ({ drawnWorld: (x: WorldOptions) => new Fake(false, x) }));
		const { openWorld } = await import('./open.ts');
		openWorld({
			host: host as unknown as HTMLElement,
			isles: [],
			stones: [],
			night: false,
			calm: true,
			hidden: false
		}).free();
		vi.doUnmock('./flat/flat.ts');
		return { veiled: drawn().view.style.opacity === '0', lose };
	};
	it('MA-497: 3D is wanted with WebGL, and the one asked for is given back', async () => {
		const { veiled, lose } = await opened({ gl: true });
		expect(veiled).toBe(true);
		expect(lose).toHaveBeenCalledTimes(1);
	});
	it('MA-497: it is not wanted without WebGL, nor by a reader who saves data', async () => {
		for (const o of [{ gl: false }, { gl: true, saves: true }, { gl: true, less: true }]) {
			Fake.made = [];
			host = new Host();
			vi.resetModules();
			expect((await opened(o)).veiled).toBe(false);
		}
	});
});
