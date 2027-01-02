// MA-496: the row of islands over the range, alive: the hand brings the next one and says so, a page that moves it hears
// nothing, the chain lets go when the walk passes its month, and at rest nothing is drawn.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeNode, fakePage, type FakePage } from '#lib/world/flat/testing.ts';
import type { DebtLook, LiveIsle, RidgeView, SkyIsle } from '../parts.ts';
import { openSky, type OpenSky, type SkyOptions } from './sky.ts';

const NOW = 24323;
const isle = (id: string, end: number | null): SkyIsle => ({
	id,
	name: id,
	say: '',
	end: end === null ? null : NOW + end,
	what: 'personal_loan',
	tone: 'c3',
	nth: 0
});
const FIVE = [isle('phone', 3), isle('door', 9), isle('van', 26), isle('flats', 38), isle('house', 226)];

/** A range over 226 months that falls to the ground at 600. */
const range = (more: Partial<RidgeView> = {}): RidgeView => {
	const x = (m: number) => (m < NOW || m > NOW + 226 ? NaN : 20 + ((m - NOW) / 226) * 580);
	const y = (m: number) => 322 + ((m - NOW) / 226) * 149;
	return {
		width: 1116,
		height: 632,
		ground: 471,
		x,
		y,
		foot: (id) => {
			const end = FIVE.find((i) => i.id === id)?.end;
			return end == null ? null : { x: x(end), y: y(end) };
		},
		...more
	};
};

/** What one island was told. */
interface Told {
	turns: number[];
	suns: number[];
	nights: boolean[];
	sizes: number[];
	freed: boolean;
}

let page: FakePage;
beforeEach(() => {
	page = fakePage(1116, 632);
	vi.stubGlobal('getComputedStyle', () => ({ color: 'a colour' }));
	vi.stubGlobal('devicePixelRatio', 2);
});
afterEach(() => {
	vi.unstubAllGlobals();
});

/** A canvas that only counts how often it is cleared: once a drawing. */
function paper() {
	const node = new FakeNode('canvas');
	const seen = { drawn: 0, links: 0 };
	const own: Record<string, unknown> = { globalAlpha: 1 };
	const cx = new Proxy(own, {
		get: (_, name: string) => {
			if (name in own) return own[name];
			if (name === 'createRadialGradient') return () => ({ addColorStop: () => undefined });
			return () => {
				if (name === 'clearRect') {
					seen.drawn++;
					seen.links = 0;
				}
				if (name === 'roundRect') seen.links++;
			};
		},
		set: (_, name: string, to: unknown) => {
			own[name] = to;
			return true;
		}
	});
	return { node: Object.assign(node, { getContext: () => cx, width: 0, height: 0 }), seen };
}

function open(more: Partial<SkyOptions> = {}, view: RidgeView | null = range()) {
	const { host } = page;
	Object.assign(host.classList, {
		remove: (name: string) => {
			host.classList.toggle(name, false);
		}
	});
	const { node: canvas, seen } = paper();
	const reach = new FakeNode('div');
	const probe = new FakeNode('i');
	host.append(canvas, reach, probe);
	const told = new Map<string, Told>();
	const fronts: string[] = [];
	const presses: string[] = [];
	const looks: DebtLook[] = [];
	let made = 0;
	const of = (node: FakeNode) => node as unknown as HTMLElement;
	const options: SkyOptions = {
		box: of(host),
		canvas: canvas as unknown as HTMLCanvasElement,
		reach: of(reach),
		probe: of(probe),
		isles: FIVE,
		front: 'phone',
		now: NOW,
		at: NOW,
		pad: { top: 100, right: 350, bottom: 40, left: 0 },
		near: false,
		night: false,
		calm: () => false,
		live: (look, { size, night }): LiveIsle => {
			looks.push(look);
			const it: Told = { turns: [], suns: [], nights: [night], sizes: [size], freed: false };
			told.set(String(made++), it);
			return {
				node: of(new FakeNode('span')),
				hook: { x: 0.5, y: 0.92 },
				top: 0.4,
				turn: (a) => it.turns.push(a),
				sun: (h) => it.suns.push(h),
				night: (on) => it.nights.push(on),
				size: (px) => it.sizes.push(px),
				free: () => (it.freed = true)
			};
		},
		onfront: (id) => fronts.push(id),
		onpress: (id) => presses.push(id),
		...more
	};
	const sky: OpenSky = openSky(options);
	sky.under(view);
	sky.fit(1116, 632);
	page.run(1600);
	/** Where the islands stand that can be seen, as they are written on the page. */
	const stands = () =>
		host
			.all('debt-sky-one')
			.filter((n) => n.style.visibility !== 'hidden')
			.map((n) => {
				const [, x = '0', y = '0', z = '0'] = /translate3d\(([-\d.]+)px,([-\d.]+)px,0\) scale\(([\d.]+)\)/.exec(
					String(n.style.transform)
				) ?? ['', '0', '0', '0'];
				return { x: Number(x), y: Number(y), z: Number(z), node: n };
			})
			.sort((a, b) => b.z - a.z);
	const lead = () => {
		const [first] = stands();
		if (!first) throw new Error('nothing is in front');
		return first;
	};
	const drag = (from: number, to: number, y = lead().y) => {
		host.fire('pointerdown', { clientX: from, clientY: y, target: reach });
		for (let i = 1; i <= 8; i++) {
			host.fire('pointermove', { clientX: from + ((to - from) * i) / 8, clientY: y, target: reach });
			page.run(16);
		}
	};
	const drop = (x: number) => {
		host.fire('pointerup', { clientX: x, clientY: 200, target: reach });
		page.run(2000);
	};
	const press = (x: number, y: number) => {
		const at = { clientX: x, clientY: y, target: reach };
		for (const event of ['pointerdown', 'pointerup', 'click']) host.fire(event, at);
		page.run(2000);
	};
	const key = (name: string) => {
		const e = host.fire('keydown', { key: name });
		page.run(2000);
		return e;
	};
	return { sky, host, reach, told, looks, fronts, presses, seen, stands, lead, drag, drop, press, key };
}

describe('MA-496: the row at rest', () => {
	it('MA-496: one is in front and the largest, the next ones beside it, and nothing is drawn while nothing moves', () => {
		const { stands, seen, reach } = open();
		const all = stands();
		expect(all.length).toBeGreaterThan(3);
		expect(all[0]?.z).toBeGreaterThan((all[1]?.z ?? 1) * 1.3);
		expect(all[1]?.x).toBeGreaterThan(all[0]?.x ?? 0);
		expect(page.waiting()).toBe(false);
		const { drawn } = seen;
		page.run(3000);
		expect(seen.drawn).toBe(drawn);
		// the ridge and what stands on it stay the range's own
		expect(String(reach.style.clipPath)).toMatch(/^polygon\(/);
	});

	it('MA-504 R1-a5: an island is made with how much of its loan is repaid, where somebody says', () => {
		const { looks } = open({ isles: FIVE.map((one, i) => (i === 0 ? { ...one, repaid: 0.4 } : one)) });
		expect(looks.map(({ repaid }) => repaid).filter((share) => share !== undefined)).toEqual([0.4]);
	});

	it('MA-496: only the islands that can be seen are ever made', () => {
		const many = Array.from({ length: 25 }, (_, i) => isle(`loan ${String(i)}`, 3 + i * 9));
		const { told } = open({ isles: many, front: 'loan 0' }, range({ foot: () => null }));
		expect(told.size).toBeLessThan(8);
	});

	it('MA-496: before there is a range nothing is drawn, and one that has no end has no chain', () => {
		const early = open({}, null);
		expect(early.told.size).toBe(0);
		early.sky.under(range());
		page.run(1600);
		expect(early.stands().length).toBeGreaterThan(3);
		const alone = open({ isles: [isle('friend', null)], front: 'friend' });
		expect(alone.seen.links).toBe(0);
	});

	it('MA-496: told of another size or another range it is placed again', () => {
		const { sky, told } = open();
		sky.fit(560, 420);
		page.run(500);
		expect([...told.values()][0]?.sizes.length).toBeGreaterThan(1);
		sky.fit(0, 0);
		sky.anew();
		sky.pad({ top: 100, right: 60, bottom: 40, left: 0 });
		page.run(600);
		expect(page.waiting()).toBe(false);
	});
});

describe('MA-496: the hand', () => {
	it('MA-496: a drag moves the front one with the finger, and brings the next one, and says so once', () => {
		const { lead, drag, drop, fronts } = open();
		const { x } = lead();
		drag(400, 372);
		// the first 8 px say that it is a drag
		expect(lead().x).toBeGreaterThan(x - 28);
		expect(lead().x).toBeLessThan(x - 8);
		drag(400, 300);
		drop(300);
		expect(fronts).toEqual(['door']);
		expect(page.waiting()).toBe(false);
	});

	it('MA-496: before the first it gives a little and comes back', () => {
		const { lead, drag, drop, fronts } = open();
		const { x } = lead();
		drag(300, 700);
		expect(lead().x).toBeLessThan(x + 60);
		drop(700);
		expect(lead().x).toBeCloseTo(x, 0);
		expect(fronts).toEqual([]);
	});

	it('MA-496: a press on the one in front is said, a press on another brings it to the front', () => {
		const { stands, press, presses, fronts } = open();
		const [front, second] = stands();
		press(front?.x ?? 0, front?.y ?? 0);
		expect(presses).toEqual(['phone']);
		press(second?.x ?? 0, second?.y ?? 0);
		expect(fronts).toEqual(['door']);
		press(700, 40);
		expect(presses).toEqual(['phone']);
		expect(fronts).toEqual(['door']);
	});

	it('MA-496: the arrow keys do what a swipe does, and stop at the ends; Esc is the page’s', () => {
		const { key, fronts } = open();
		key('ArrowLeft');
		key('ArrowRight');
		key('ArrowRight');
		key('ArrowLeft');
		expect(fronts).toEqual(['door', 'van', 'door']);
		expect(key('Escape').preventDefault).not.toHaveBeenCalled();
	});

	it('MA-496: a mouse over an island says that it can be pressed', () => {
		const { host, reach, lead } = open();
		const over = (x: number, y: number, more = {}) => {
			reach.fire('pointermove', { pointerType: 'mouse', clientX: x, clientY: y, target: reach, ...more });
			return host.classList.has('is-over');
		};
		expect(over(lead().x, lead().y)).toBe(true);
		expect(over(700, 40)).toBe(false);
		over(lead().x, lead().y, { pointerType: 'touch' });
		expect(host.classList.has('is-over')).toBe(false);
	});
});

describe('MA-496: what the page says', () => {
	it('MA-496: a front it sets is gone to, and it hears nothing of it', () => {
		const { sky, lead, fronts } = open();
		sky.go('van');
		page.run(2000);
		expect(fronts).toEqual([]);
		expect(lead().node.style.zIndex).toBe('40');
		sky.go('nobody');
		sky.go('van');
		expect(page.waiting()).toBe(false);
	});

	it('MA-496: of a very long way only the last steps are shown', () => {
		const many = Array.from({ length: 25 }, (_, i) => isle(`loan ${String(i)}`, 3 + i * 9));
		const { sky, told } = open({ isles: many, front: 'loan 0' }, range({ foot: () => null }));
		sky.go('loan 24');
		page.run(2500);
		expect(told.size).toBeLessThan(18);
	});

	it('MA-496: past its month the chain lets go and the island rises, turned once; walked back, it is caught again', () => {
		const { sky, lead, seen, told } = open();
		const { y } = lead();
		expect(seen.links).toBeGreaterThan(4);
		sky.walk(NOW + 2);
		page.run(300);
		expect(lead().y).toBe(y);
		sky.walk(NOW + 3);
		page.run(300);
		const turned = told.get('0')?.turns ?? [];
		expect(turned.at(-1)).toBeGreaterThan(0.3);
		page.run(1500);
		expect(lead().y).toBeLessThan(y - 8);
		expect(seen.links).toBe(0);
		expect(turned.at(-1)).toBeCloseTo(Math.PI * 2, 2);
		sky.walk(NOW);
		page.run(1500);
		expect(lead().y).toBeCloseTo(y, 0);
		expect(seen.links).toBeGreaterThan(4);
	});

	it('MA-496: the light goes over with the walk, one island a frame', () => {
		const { sky, told } = open();
		expect(told.get('0')?.suns).toEqual([0]);
		sky.walk(NOW + 226);
		page.run(2000);
		expect(told.get('0')?.suns.at(-1)).toBe(1);
		expect(told.get('3')?.suns.at(-1)).toBe(1);
	});

	it('MA-496: near, the front one is larger and goes to where its flag has gone', () => {
		const { sky, lead } = open();
		const was = lead();
		sky.near(true);
		sky.under(range({ foot: (id) => (id === 'phone' ? { x: 600, y: 471 } : null) }));
		page.run(900);
		expect(lead().z).toBeGreaterThan(was.z);
		expect(lead().x).toBeGreaterThan(520);
		sky.near(false);
		sky.under(range());
		page.run(900);
		expect(lead().x).toBeCloseTo(was.x, 0);
	});

	it('MA-496: a sheet that folds leaves the islands where they hang', () => {
		const { sky, lead } = open();
		const { y } = lead();
		sky.under(range({ y: (m) => 400 + ((m - NOW) / 226) * 71 }));
		page.run(300);
		expect(lead().y).toBeCloseTo(y, 0);
	});

	it('MA-496: night is told to every island, once', () => {
		const { sky, told } = open();
		sky.night(true);
		sky.night(true);
		expect(told.get('0')?.nights).toEqual([false, true]);
	});

	it('MA-496: the plate stands under the front one, inside the picture, on the side its chain does not lean to', () => {
		const { sky, lead } = open();
		const plate = Object.assign(new FakeNode('button'), { offsetWidth: 120, offsetHeight: 46, dataset: { side: '' } });
		sky.plate(plate as unknown as HTMLElement);
		page.run(200);
		const at = () =>
			/translate3d\(([-\d.]+)px,([-\d.]+)px/.exec(String(plate.style.transform))?.slice(1).map(Number) ?? [];
		expect(plate.dataset.side).toBe('right');
		expect(at()[0]).toBeGreaterThan(lead().x);
		expect(at()[1]).toBeGreaterThan(lead().y);
		sky.go('house');
		const pressed = new Set<unknown>();
		for (let ms = 0; ms < 2000; ms += 16) {
			page.run(16);
			pressed.add(plate.style.pointerEvents);
			// the keyboard keeps its place on it all the way
			expect(plate.style.visibility).toBeUndefined();
		}
		expect(pressed).toContain('none');
		expect(plate.style.pointerEvents).toBe('');
		expect((at()[0] ?? 0) + 120).toBeLessThan(1116 - 350);
		sky.plate(null);
		page.run(100);
	});

	it('MA-496: a plate in the way goes to the other side in a slide, and at once with Reduce Motion', () => {
		for (const calm of [false, true]) {
			// the third is over its flag, and the walker comes to stand under its right side
			const { sky } = open({ front: 'van', isles: FIVE.slice(0, 3), calm: () => calm });
			const plate = Object.assign(new FakeNode('button'), {
				offsetWidth: 120,
				offsetHeight: 46,
				dataset: { side: '' }
			});
			sky.plate(plate as unknown as HTMLElement);
			page.run(600);
			const from = plate.dataset.side;
			const x = () => Number(/translate3d\(([-\d.]+)px/.exec(String(plate.style.transform))?.[1]);
			const was = x();
			sky.under(range({ foot: (id) => (id === 'van' ? { x: from === 'right' ? 560 : 60, y: 460 } : null) }));
			page.run(calm ? 32 : 160);
			const between = x();
			page.run(1200);
			expect(plate.dataset.side).not.toBe(from);
			if (calm) expect(between).toBeCloseTo(x(), 0);
			else expect(Math.abs(between - x())).toBeGreaterThan(1);
			expect(x()).not.toBe(was);
		}
	});

	it('MA-496: the walker comes under the plate and it makes way, though no island has moved and none is drawn for it', () => {
		// flat land close under the rock, so that the walk passes through where the words are
		const low = (m: number): number => 20 + (m - NOW) * 6;
		const { sky, lead, seen } = open(
			{ isles: [isle('house', 200)], front: 'house', pad: { top: 100, right: 60, bottom: 40, left: 0 } },
			range({ x: low, y: () => 330, foot: () => ({ x: 20, y: 330 }) })
		);
		const plate = Object.assign(new FakeNode('button'), { offsetWidth: 120, offsetHeight: 46, dataset: { side: '' } });
		sky.plate(plate as unknown as HTMLElement);
		page.run(900);
		expect(plate.dataset.side).toBe('right');
		const { drawn } = seen;
		const { x } = lead();
		sky.walk(NOW + 1);
		page.run(48);
		expect(seen.drawn).toBe(drawn);
		const there = plate.style.transform;
		sky.walk(NOW + Math.round((x + 70 - 20) / 6));
		page.run(900);
		expect(plate.style.transform).not.toBe(there);
		expect(page.waiting()).toBe(false);
	});
});

describe('MA-496: calm, out of sight, and gone', () => {
	it('MA-496: with Reduce Motion everything is there at once', () => {
		const { sky, lead, seen } = open({ calm: () => true });
		const { y } = lead();
		sky.walk(NOW + 3);
		page.run(32);
		expect(lead().y).toBeLessThan(y - 8);
		expect(seen.links).toBe(0);
		sky.go('house');
		page.run(200);
		expect(page.waiting()).toBe(false);
	});

	it('MA-496: out of sight nothing is drawn, and it is right when it is seen again', () => {
		const { sky, seen } = open();
		sky.sight(false);
		const { drawn } = seen;
		sky.walk(NOW + 3);
		sky.under(range());
		page.run(500);
		expect(seen.drawn).toBe(drawn);
		sky.sight(true);
		page.run(1500);
		expect(seen.drawn).toBeGreaterThan(drawn);
		expect(seen.links).toBe(0);
	});

	it('MA-502: each island says which debt it is, so that the search can land on it', () => {
		const { host } = open();
		const said = host.all('debt-sky-one').map((n) => n.attributes.get('data-isle'));
		expect(said).toContain('van');
		expect(new Set(said).size).toBe(said.length);
	});

	it('MA-496: gone, it leaves nothing behind', () => {
		const { sky, host, reach, told } = open();
		sky.free();
		expect(host.all('debt-sky-one')).toHaveLength(0);
		expect(host.listening + reach.listening).toBe(0);
		expect([...told.values()].every((t) => t.freed)).toBe(true);
		sky.go('van');
		expect(page.waiting()).toBe(false);
	});
});
