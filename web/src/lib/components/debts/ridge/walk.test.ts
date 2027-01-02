// MA-496: the hand on the paper. It takes only what is its own, up and down is the page's, and under 8 px it is a press.
import { describe, expect, it } from 'vitest';
import { takeWalk, type Point, type WalkHost } from './walk.ts';

type Heard = { target: EventTarget | null; stopped: number; prevented: number } & PointerEvent;

function table(ours: (p: Point) => boolean = () => true) {
	const on = new Map<string, (e: Event) => void>();
	const said: string[] = [];
	const caught: number[] = [];
	let time = 0;
	const host = {
		addEventListener: (type: string, act: (e: Event) => void, capture: boolean) => {
			expect(capture).toBe(true);
			on.set(type, act);
		},
		removeEventListener: (type: string) => on.delete(type),
		setPointerCapture: (id: number) => {
			if (id === 13) throw new Error('gone');
			caught.push(id);
		}
	} as unknown as WalkHost;
	const at = (word: string) => (p: Point) => said.push(`${word} ${String(p.x)}`);
	const walk = takeWalk(host, {
		spot: (e) => ({ x: e.clientX, y: e.clientY }),
		ours,
		hold: at('hold'),
		move: at('move'),
		drop: () => said.push('drop'),
		press: at('press'),
		now: () => time
	});
	const send = (type: string, x: number, y: number, more: Partial<PointerEvent> = {}): Heard => {
		const e: Heard = {
			type,
			clientX: x,
			clientY: y,
			pointerId: 1,
			pointerType: 'touch',
			button: 0,
			target: null,
			stopped: 0,
			prevented: 0,
			stopPropagation: () => e.stopped++,
			preventDefault: () => e.prevented++,
			...more
		} as unknown as Heard;
		on.get(type)?.(e);
		return e;
	};
	return { walk, send, said, caught, on, wait: (ms: number) => (time += ms) };
}
/** Something that lies over the picture and matches one of the words a selector lists. */
const thing = (word: string) =>
	({ closest: (q: string) => (q.split(',').includes(word) ? {} : null) }) as unknown as EventTarget;

describe('MA-496: the hand along the ridge', () => {
	it('MA-496: sideways it holds the walker, one to one, and lets go once', () => {
		const { send, said, caught, walk } = table();
		send('pointerdown', 100, 50);
		expect(walk.holds).toBe(false);
		send('pointermove', 104, 50);
		expect(said).toEqual([]);
		send('pointermove', 112, 52);
		expect(walk.holds).toBe(true);
		send('pointermove', 90, 160);
		send('pointerup', 90, 160);
		expect(said).toEqual(['hold 112', 'move 112', 'move 90', 'drop']);
		expect(caught).toEqual([1]);
		expect(walk.holds).toBe(false);
	});

	it('MA-496: up or down is the page: it lets go at once and never takes it back', () => {
		const { send, said } = table();
		send('pointerdown', 100, 50);
		send('pointermove', 103, 62);
		send('pointermove', 180, 62);
		send('pointerup', 180, 62);
		expect(said).toEqual([]);
	});

	it('MA-496: under 8 px it is a press, and a press the page took away is none', () => {
		const { send, said } = table();
		send('pointerdown', 100, 50);
		send('pointermove', 105, 53);
		send('pointerup', 105, 53);
		send('click', 105, 53);
		expect(said).toEqual(['press 105']);
		send('pointerdown', 100, 50);
		send('pointercancel', 100, 50);
		send('click', 100, 50);
		expect(said).toEqual(['press 105']);
	});

	it('MA-504 QA-h1: a tap is one press, and only its click says it, for what opens under the finger would get that', () => {
		const { send, said } = table((p) => p.y > 40);
		const lift = (x: number) => {
			send('pointerdown', x, 50);
			send('pointerup', x, 50);
		};
		lift(100);
		expect(said).toEqual([]);
		send('click', 100, 50);
		send('click', 100, 50);
		expect(said).toEqual(['press 100']);
		// Safari gave the tap to the button beside it: that one acts, and the paper does not too
		lift(120);
		expect(send('click', 120, 50, { target: thing('button') }).prevented).toBe(0);
		// a tap with no click is none, and the next finger does not say it
		lift(140);
		send('pointerdown', 20, 10);
		send('click', 20, 10);
		expect(said).toEqual(['press 100']);
	});

	it('MA-496: a drag the page takes over still lets go', () => {
		const { send, said } = table();
		send('pointerdown', 100, 50, { pointerId: 13 });
		send('pointermove', 130, 50, { pointerId: 13 });
		send('pointercancel', 130, 50, { pointerId: 13 });
		expect(said).toEqual(['hold 130', 'move 130', 'drop']);
	});

	it('MA-496 R2-f203: a mouse let go outside the picture moves nobody when it comes back', () => {
		const { send, said, walk } = table();
		const mouse = { pointerType: 'mouse', buttons: 1 };
		send('pointerdown', 100, 50, mouse);
		expect(send('pointermove', 160, 50, { ...mouse, buttons: 0 }).stopped, 'it is the islands’ again').toBe(0);
		send('pointerup', 160, 50, mouse);
		send('click', 160, 50);
		expect(said).toEqual([]);
		// one that held the walker already lets go of them where they were
		send('pointerdown', 100, 50, mouse);
		send('pointermove', 130, 50, mouse);
		send('pointermove', 300, 50, { ...mouse, buttons: 0 });
		send('pointermove', 320, 50, { ...mouse, buttons: 0 });
		expect(said).toEqual(['hold 130', 'move 130', 'drop']);
		expect(walk.holds).toBe(false);
	});

	it('MA-496: the sky is not its own: what it does not take goes on untouched', () => {
		const { send, said } = table((p) => p.y > 200);
		expect(send('pointerdown', 100, 50).stopped).toBe(0);
		expect(send('pointermove', 160, 50).stopped).toBe(0);
		expect(said).toEqual([]);
		expect(send('pointerdown', 100, 260).stopped).toBe(1);
	});

	it('MA-496: buttons over the picture keep their presses, a second finger and the other mouse buttons count for nothing', () => {
		const { send, said } = table();
		expect(send('pointerdown', 100, 50, { target: thing('button') }).stopped).toBe(0);
		send('pointerdown', 100, 50, { pointerType: 'mouse', button: 2 });
		send('pointermove', 150, 50);
		expect(said).toEqual([]);
		send('pointerdown', 100, 50);
		send('pointerdown', 20, 50, { pointerId: 2 });
		send('pointermove', 60, 50, { pointerId: 2 });
		send('pointerup', 60, 50, { pointerId: 2 });
		expect(said).toEqual([]);
	});

	it('MA-496: a flag can be dragged from; its press is left to its own click, and the end of a drag is no click', () => {
		const { send, said, wait } = table(() => false);
		const target = thing('[data-ridge-mark]');
		send('pointerdown', 100, 50, { target });
		send('pointerup', 100, 50, { target });
		expect(said).toEqual([]);
		expect(send('click', 100, 50).prevented).toBe(0);
		wait(1000);
		send('pointerdown', 100, 50, { target });
		send('pointermove', 140, 50, { target });
		send('pointerup', 140, 50, { target });
		expect(send('click', 140, 50).prevented).toBe(1);
		// only that one
		expect(send('click', 140, 50).prevented).toBe(0);
		send('pointerdown', 100, 50, { target });
		send('pointermove', 140, 50, { target });
		send('pointerup', 140, 50, { target });
		wait(400);
		expect(send('click', 140, 50).prevented).toBe(0);
	});

	it('MA-496: it leaves nothing behind', () => {
		const { walk, on } = table();
		expect(on.size).toBe(5);
		walk.free();
		expect(on.size).toBe(0);
	});
});
