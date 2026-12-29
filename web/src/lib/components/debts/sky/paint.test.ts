// MA-496: what is drawn on the canvas: the chains in their tone, whole in front and as beads behind, and soft shadows on the
// paper alone.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { beadsOf, hang, linksOf } from './chain.ts';
import { asker, inkOf, toneOf, type ChainInk } from './ink.ts';
import { ChainPen, type Pen } from './paint.ts';

/** A pen that writes down what it was asked, with the paint and how much of it. */
function page() {
	const did: { call: string; paint: string; alpha: number; args: number[] }[] = [];
	const stops: string[] = [];
	const own: Record<string, unknown> = { globalAlpha: 1, strokeStyle: '', fillStyle: '' };
	const cx = new Proxy(own, {
		get: (_, name: string) => {
			if (name in own) return own[name];
			if (name === 'createRadialGradient')
				return () => ({ addColorStop: (_at: number, colour: string) => stops.push(colour) });
			return (...args: number[]) => {
				const paint = name === 'stroke' ? own.strokeStyle : name === 'fill' ? own.fillStyle : '';
				did.push({
					call: name,
					paint: typeof paint === 'string' ? paint : 'soft',
					alpha: Number(own.globalAlpha),
					args
				});
			};
		},
		set: (_, name: string, to: unknown) => {
			own[name] = to;
			return true;
		}
	}) as unknown as Pen;
	const of = (call: string) => did.filter((d) => d.call === call);
	return { pen: new ChainPen(cx, 2), did, stops, of };
}
const INK: ChainInk = {
	deep: 'deep',
	pale: 'pale',
	step: Array.from({ length: 9 }, (_, i) => `step${String(i)}`)
};
const strand = hang({ x: 60, y: 320 }, { x: 160, y: 250 }, 0);

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('MA-496: the chains', () => {
	it('MA-496: the front one’s links have a dark edge, a lit side and a shaded one', () => {
		const { pen, of } = page();
		pen.links(linksOf(strand, 9), 9, 1, 1, INK);
		const paints = new Set(of('stroke').map((s) => s.paint));
		expect(paints.has('deep')).toBe(true);
		expect([...paints].filter((p) => p.startsWith('step')).length).toBeGreaterThan(2);
	});

	it('MA-496: a link that has gone is not drawn, and a thin one has no highlight', () => {
		const one = linksOf(strand, 9).slice(0, 2);
		const all = page();
		all.pen.links(one, 9, 1, 1, INK);
		const thin = page();
		thin.pen.links(one, 9, 1, 0.1, INK);
		expect(thin.of('stroke')).toHaveLength(all.of('stroke').length - 1);
		const gone = page();
		gone.pen.links(
			one.map((l) => ({ ...l, seen: 0 })),
			9,
			1,
			1,
			INK
		);
		expect(gone.of('stroke')).toHaveLength(0);
	});

	it('MA-496: one seen from afar is beads over a light edge by day, a dark one by night', () => {
		const list = beadsOf(strand, 54);
		const day = page();
		day.pen.beads(list, 0.8, INK, false);
		expect(day.of('fill')).toHaveLength(list.length * 2);
		expect(day.of('fill')[0]?.paint).toBe('pale');
		expect(day.of('fill').at(-1)?.alpha).toBeLessThan(0.1);
		const night = page();
		night.pen.beads(list, 0.8, INK, true);
		expect(night.of('fill')[0]?.paint).toBe('deep');
	});

	it('MA-496: the clasp under the rock swings open', () => {
		const { pen, of } = page();
		pen.clasp(100, 100, 6, 1, 1, INK);
		expect(of('rotate')[0]?.args).toEqual([1.25]);
		expect(of('setTransform')[0]?.args).toEqual([2, 0, 0, 2, 200, 200]);
	});

	it('MA-496: a shadow is cut to the paper’s edge', () => {
		const { pen, of, stops } = page();
		pen.clear(400, 300);
		pen.shadows([200, 210, 220], 4, [{ x: 5, y: 210, w: 40, h: 10, much: 0.3 }], {
			of: () => INK,
			shade: ['whole', 'thin', 'none']
		});
		expect(of('clearRect')[0]?.args).toEqual([0, 0, 400, 300]);
		expect(of('clip')).toHaveLength(1);
		expect(of('fill')[0]).toMatchObject({ paint: 'soft', alpha: 0.3 });
		expect(stops).toEqual(['whole', 'thin', 'none']);
	});
});

describe('MA-496: their colours', () => {
	it('MA-496: come from the tokens, darker or lighter by the light, and are asked for once', () => {
		const asked: string[] = [];
		const ink = inkOf((css) => {
			asked.push(css);
			return css;
		}, false);
		const green = ink.of('c3');
		expect(green.step).toHaveLength(9);
		expect(green.step[4]).toContain(`${toneOf('c3')} 100%`);
		expect(asked.every((css) => css.includes('var(--mp-') && !css.includes('#'))).toBe(true);
		const before = asked.length;
		expect(ink.of('c3')).toBe(green);
		expect(asked).toHaveLength(before);
		expect(inkOf((css) => css, true).of('c3').deep).not.toBe(green.deep);
	});

	it('MA-496: the page answers what a token is', () => {
		const probe = { style: { color: '' } };
		vi.stubGlobal('getComputedStyle', (node: typeof probe) => ({ color: `made of ${node.style.color}` }));
		expect(asker(probe as unknown as HTMLElement)('var(--mp-hero)')).toBe('made of var(--mp-hero)');
	});
});
