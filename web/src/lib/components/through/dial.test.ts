import { describe, expect, it, vi } from 'vitest';
import { ARRIVE_MS, Dial, NEAR_MS } from './dial.ts';
import { fiveStops, MONTHS, type Part } from './testing.ts';
import type { Subject } from './types.ts';

function turned(over: Partial<Subject<Part>> = {}, given: { calm?: boolean; asleep?: boolean; place?: number } = {}) {
	const said: [string, unknown][] = [];
	const state = { calm: given.calm ?? false, awake: !given.asleep, now: 1000 };
	const wake = vi.fn();
	const dial = new Dial<Part>(
		fiveStops(over),
		{ calm: () => state.calm, awake: () => state.awake, wake, say: (event, value) => said.push([event, value]) },
		{ night: false, hidden: false, place: given.place }
	);
	dial.sized({ w: 600, h: 500 });
	dial.tick(state.now);
	return {
		dial,
		state,
		said,
		wake,
		stops: () => said.filter(([event]) => event === 'stop').map(([, place]) => place),
		run: (ms: number, each: () => void = () => undefined): void => {
			for (let left = ms; left > 0; left -= 16) {
				state.now += 16;
				dial.tick(state.now);
				each();
			}
		},
		/** Pulls it `px` in `ms`, and lets go. */
		pull: (px: number, ms: number): void => {
			dial.grab();
			for (let i = 1; i <= 8; i++) {
				state.now += ms / 8;
				dial.pull((px * i) / 8, state.now);
				dial.tick(state.now);
			}
		}
	};
}
const at = (x: number) => ({ dial: { last: 4, now: x, step: (Math.PI * 2) / 7, rest: 'stops' as const } });

describe('the way from place to place', () => {
	it('MA-501: a step is a spring that is there in about half a second, and then nothing moves', async () => {
		const { dial, run, stops } = turned();
		const there = vi.fn();
		const going = dial.go(2).then(there);
		expect(dial.to).toBe(2);
		expect(dial.live).toBe(true);
		run(200);
		expect(dial.x).toBeLessThan(2.6);
		expect(there).not.toHaveBeenCalled();
		run(800);
		await going;
		expect(dial.x).toBe(2);
		expect(stops()).toEqual([2]);
		expect(dial.live).toBe(false);
		expect(dial.pose.sway).toBe(0);
	});
	it('MA-501: what stands still leans against the turn on the way', () => {
		const { dial, run } = turned();
		void dial.go(2);
		let most = 0;
		run(300, () => (most = Math.max(most, Math.abs(dial.pose.sway))));
		expect(most).toBeGreaterThan(0.02);
		expect(most).toBeLessThan(0.3);
	});
	it('MA-501 R1-a6: under Reduce Motion nothing leans, not even while a finger turns it', () => {
		const { dial, pull, run } = turned({}, { calm: true });
		pull(-160, 90);
		expect(dial.x).not.toBe(3);
		expect(dial.pose.sway).toBe(0);
		dial.drop(2000);
		run(200, () => {
			expect(dial.pose.sway).toBe(0);
		});
		// the same pull leans where things may move
		const moving = turned();
		moving.pull(-160, 90);
		expect(Math.abs(moving.dial.pose.sway)).toBeGreaterThan(0.01);
	});
	it('MA-505: a long way is a glide that never goes past its end', () => {
		const { dial, run, stops } = turned({ dial: MONTHS });
		void dial.go(290);
		let most = 0;
		run(900, () => (most = Math.max(most, dial.x)));
		expect(dial.x).toBe(290);
		expect(most).toBe(290);
		expect(stops()).toEqual([290]);
	});
	it('MA-501: a place past the ends, or none at all, is brought inside', () => {
		const { dial } = turned({}, { calm: true });
		void dial.go(99);
		expect(dial.x).toBe(4);
		void dial.go(-3);
		expect(dial.x).toBe(0);
		void dial.go(Number.NaN);
		expect(dial.x).toBe(3);
	});
	it('MA-501: sent where it is, it is there at once, and says no more', async () => {
		const { dial, stops } = turned();
		await dial.go(3);
		expect(stops()).toEqual([]);
	});
	it('MA-501: sent elsewhere on the way, the first wait ends with the second', async () => {
		const { dial, run, stops } = turned();
		const first = dial.go(0);
		run(100);
		const second = dial.go(1);
		run(1200);
		await Promise.all([first, second]);
		expect(stops()).toEqual([1]);
	});
	it('MA-501: with Reduce Motion, and while nobody can see it, every move lands at once', async () => {
		for (const given of [{ calm: true }, { asleep: true }]) {
			const { dial, stops } = turned({ dial: MONTHS }, given);
			await dial.go(300);
			expect(dial.x).toBe(300);
			expect(dial.pose.free).toBe(1);
			expect(stops()).toEqual([300]);
			await dial.near('house');
			await dial.arrive();
			expect(dial.live).toBe(false);
		}
	});
	it('MA-501: put down where it is going when it goes out of sight', async () => {
		const { dial, run } = turned();
		const going = Promise.all([dial.go(0), dial.near('house')]);
		dial.hide(true);
		run(50);
		dial.land();
		await going;
		expect([dial.x, dial.pose.hidden, dial.live]).toEqual([0, 1, false]);
	});
	it('MA-501: a tracked place is there at once, and its chain with it', () => {
		const { dial, state } = turned({ dial: MONTHS });
		dial.track(150.4);
		expect(dial.x).toBe(150.4);
		state.calm = true;
		dial.track(300);
		expect(dial.pose.free).toBe(1);
	});
});

describe('the finger', () => {
	it('MA-501: pulled and let go slowly, it settles on the nearest date', () => {
		const { dial, run, pull } = turned();
		pull(70, 800);
		expect(dial.held).toBe(true);
		expect(dial.x).toBeLessThan(3);
		run(300);
		dial.drop(5000);
		run(900);
		expect(dial.x).toBe(3);
		pull(260, 800);
		run(200);
		dial.drop(9000);
		run(900);
		expect(dial.x).toBe(2);
	});
	it('MA-501: a flick goes on by one at least, whichever way', () => {
		const back = turned(at(2));
		back.pull(50, 70);
		back.dial.drop(back.state.now);
		back.run(900);
		expect(back.dial.x).toBe(1);
		const on = turned(at(2));
		on.pull(-50, 70);
		on.dial.drop(on.state.now);
		on.run(900);
		expect(on.dial.x).toBe(3);
	});
	it('MA-505: among months it is carried on, and comes to rest on a whole one', () => {
		const { dial, run, pull, state } = turned({ dial: MONTHS });
		pull(-300, 90);
		const left = dial.x;
		dial.drop(state.now);
		run(1200);
		expect(dial.x).toBeGreaterThan(left + 2);
		expect(dial.x).toBe(Math.round(dial.x));
		pull(-12, 60);
		const from = Math.round(dial.x);
		dial.drop(state.now);
		run(1200);
		expect(dial.x).toBeGreaterThanOrEqual(from);
	});
	it('MA-501: past its ends it gives less and less, and comes back', () => {
		const { dial, run, pull, said } = turned(at(4));
		pull(-900, 400);
		expect(dial.x).toBeGreaterThan(4);
		expect(dial.x).toBeLessThan(4.6);
		expect(said.filter(([event]) => event === 'move').every(([, place]) => Number(place) <= 4)).toBe(true);
		dial.drop(0, true);
		run(900);
		expect(dial.x).toBe(4);
	});
	it('MA-505: a card has no ends, and comes to rest on a side', () => {
		const { dial, run, pull, state } = turned({
			dial: { last: 1, now: 0, step: Math.PI, rest: 'places', whole: true }
		});
		pull(-900, 300);
		dial.drop(state.now);
		run(1500);
		expect(dial.x).toBeGreaterThan(1);
		expect(dial.x).toBe(Math.round(dial.x));
		expect(dial.turns.still).toBe(dial.turns.ground);
	});
	it('MA-501: a record of one date has nothing to turn: a finger moves the sun, which comes back', () => {
		const { dial, run, pull, state } = turned({ dial: { last: 0, now: 0, step: 1, rest: 'stops' } });
		const noon = dial.hour;
		pull(300, 200);
		expect(dial.x).toBe(0);
		expect(dial.hour).toBeGreaterThan(noon + 0.3);
		dial.drop(state.now);
		run(900);
		expect(dial.hour).toBeCloseTo(noon);
		expect(dial.nearest(300, 300)).toBeNull();
	});
	it('MA-501: a finger that only rests on it draws nothing, and its throw is forgotten', () => {
		const { dial, run, pull } = turned();
		pull(60, 80);
		run(1200);
		expect(dial.live).toBe(false);
		dial.drop(99_999);
		run(900);
		expect(dial.x).toBe(3);
		dial.pull(10, 0);
		dial.drop(0);
		expect(dial.held).toBe(false);
	});
});

describe('near and back', () => {
	it('MA-501: it goes near a part, follows the page on the way, and comes back to the whole', async () => {
		const { dial, run } = turned();
		const rest = dial.look();
		const near = dial.near('house');
		expect(dial.look()).toEqual(rest);
		run(100);
		dial.fit({ right: 200 }, 300);
		run(NEAR_MS);
		await near;
		expect(dial.close).toBe('house');
		expect(dial.look()).toMatchObject({ x: 0, y: 1, cx: 200 });
		expect(dial.look().lens / dial.look().far).toBeGreaterThan(rest.lens / rest.far);
		await dial.near('house');
		dial.fit({ right: 0 });
		void dial.near(null);
		run(NEAR_MS + 20);
		expect(dial.look()).toEqual(rest);
	});
	it('MA-501: the same room again asks for nothing', () => {
		const { dial, wake } = turned();
		wake.mockClear();
		dial.fit({ top: 0 }, 300);
		expect(wake).not.toHaveBeenCalled();
		dial.fit({ top: 40 }, 300);
		expect(dial.live).toBe(true);
	});
	it('MA-501: a part that is not there leaves the whole in sight', () => {
		const { dial } = turned({ anchor: () => null });
		const rest = dial.look();
		void dial.near('key', 0);
		expect(dial.look()).toEqual(rest);
		expect(dial.at('key').front).toBe(false);
	});
});

describe('the arrival', () => {
	it('MA-501: it turns up to where it opens, from nearer by, and only then has it arrived', async () => {
		const { dial, run, stops } = turned();
		const there = vi.fn();
		const coming = dial.arrive().then(there);
		expect(dial.x).toBeCloseTo(0.8);
		expect(dial.pose.come).toBe(0);
		run(ARRIVE_MS - 100);
		expect(there).not.toHaveBeenCalled();
		run(200);
		await coming;
		expect([dial.x, dial.pose.come]).toEqual([3, 1]);
		expect(stops()).toEqual([3]);
	});
	it('MA-501 R1-f204: under Reduce Motion it is there at once, and says nothing of the way', async () => {
		for (const over of [{}, { dial: { last: 0, now: 0, step: 1, rest: 'stops' as const } }]) {
			const { dial, said } = turned(over, { calm: true });
			const opened = dial.x;
			await dial.arrive();
			expect([dial.x, dial.live, dial.pose.come]).toEqual([opened, false, 1]);
			expect(said).toEqual([]);
		}
	});
	it('MA-501: where it opens at its first place only the camera comes', () => {
		const { dial, run } = turned({}, { place: 0 });
		void dial.arrive();
		expect(dial.x).toBe(0);
		expect(dial.live).toBe(true);
		run(1000);
		expect(dial.live).toBe(false);
	});
});

describe('the chain', () => {
	it('MA-505: at its place it lets go and the island comes up, turning once; going back it is caught', () => {
		const { dial, run } = turned({ dial: MONTHS }, { place: 298 });
		expect(dial.pose.free).toBe(0);
		void dial.go(300);
		run(300);
		expect(dial.pose.free).toBeGreaterThan(0);
		expect(dial.pose.spin).toBeGreaterThan(0);
		run(1000);
		expect(dial.pose.free).toBe(1);
		expect(dial.pose.spin).toBe(0);
		void dial.go(290);
		run(1000);
		expect(dial.pose.free).toBe(0);
	});
	it('MA-505: a long glide to the end has it come up as it gets there', () => {
		const { dial, run } = turned({ dial: MONTHS });
		void dial.go(300);
		run(560);
		expect(dial.x).toBeLessThan(299.6);
		expect(dial.pose.free).toBeGreaterThan(0);
	});
	it('MA-505: it opens free where its place is the last', () => {
		expect(turned({ dial: MONTHS }, { place: 300 }).dial.pose.free).toBe(1);
	});
});

describe('what the page tells it', () => {
	it('MA-501: hidden comes and goes in a third of a second', () => {
		const { dial, run } = turned();
		dial.hide(true);
		run(160);
		expect(dial.pose.hidden).toBeGreaterThan(0);
		expect(dial.pose.hidden).toBeLessThan(1);
		run(200);
		expect(dial.pose.hidden).toBe(1);
		dial.hide(true);
		expect(dial.live).toBe(false);
	});
	it('MA-501: parts that are picked light up, the others go pale, and all of them come back', () => {
		const { dial, run } = turned();
		dial.light(['house']);
		run(400);
		expect([dial.pose.lit('house'), dial.pose.lit('key')]).toEqual([1, -1]);
		dial.light(['key']);
		run(400);
		expect([dial.pose.lit('house'), dial.pose.lit('key')]).toEqual([-1, 1]);
		dial.light(['key']);
		expect(dial.live).toBe(false);
		dial.light(null);
		run(400);
		expect([dial.pose.lit('house'), dial.pose.lit('key')]).toEqual([0, 0]);
	});
	it('MA-501: a new drawing is told from nothing to all of it, and the night is asked for', () => {
		const { dial, run, wake } = turned();
		dial.redraw();
		expect(dial.pose.told).toBe(0);
		run(400);
		expect(dial.pose.told).toBe(1);
		wake.mockClear();
		dial.night(true);
		expect(dial.pose.night).toBe(true);
		expect(wake).toHaveBeenCalled();
	});
});

describe('where things are', () => {
	it('MA-501: the date in front stands low in the middle, and a press on another goes to it', () => {
		const { dial } = turned();
		const [front, side] = [dial.at(3), dial.at(2)];
		expect(front.front).toBe(true);
		expect(front.x).toBeCloseTo(300);
		expect(side.x).toBeLessThan(front.x);
		expect(dial.at(0).front).toBe(false);
		expect(dial.nearest(side.x, side.y + 12)).toEqual({ place: 2 });
		expect(dial.nearest(front.x, front.y)).toBeNull();
		expect(dial.nearest(0, 0)).toBeNull();
	});
	it('MA-505: of a dial that goes round many times, only this time round is in front', () => {
		const { dial } = turned({ dial: MONTHS });
		expect(dial.at(121).front).toBe(true);
		expect(dial.at(132).front).toBe(false);
	});
	it('MA-501: a finger finds a small part from its own width away', () => {
		const { dial } = turned();
		const key = dial.at('key');
		expect(dial.nearest(key.x + 8, key.y - 8)).toEqual({ part: 'key' });
		expect(dial.nearest(key.x, key.y - 60)).toBeNull();
		expect(turned({ small: [] }).dial.nearest(key.x + 8, key.y - 8)).not.toEqual({ part: 'key' });
	});
	it('MA-501: before it has a size nothing is anywhere', () => {
		const { dial } = turned();
		const foot = dial.foot();
		expect(foot.r).toBeGreaterThan(100);
		dial.sized({ w: 0, h: 0 });
		expect(dial.foot().r).toBe(0);
		expect(dial.at(3).front).toBe(false);
	});
	it('MA-501: the day goes from its first light to its evening, or as the subject says', () => {
		const { dial } = turned({}, { calm: true });
		const today = dial.hour;
		void dial.go(0);
		expect(dial.hour).toBeLessThan(today);
		void dial.go(4);
		expect(dial.hour).toBeGreaterThan(today);
		expect(turned({ hour: () => 0.9 }).dial.hour).toBe(0.9);
		expect(turned({ dial: { last: 3, now: 0, step: 1, rest: 'stops' } }).dial.hour).toBeCloseTo(0.12);
	});
});
