/** A page's one headline figure counts up once as its page reveals (MA-390 1c, t2 and t4: "only a page's headline
 * figure counts up: the hero, a record's value"). Every other figure arrives with its card, already itself. The count
 * runs in animation frames from nought to the figure; while the curtain is down it waits, so it plays as the curtain
 * lifts. Under Reduce Motion, or with amounts hidden, there is no count: the figure stands at once. It is the app's one
 * count (MA-391); what differs between pages is its pace. */
import { CURTAINED } from '#lib/components/shell/curtain.ts';
import type { Decimal } from '#lib/formatting/money.ts';
import { ROLL_MS } from '#lib/wealth/fresh.ts';

export const COUNT_MS = ROLL_MS;

/** How a count goes. Every pace starts fast and settles (a cubic ease out). */
export interface CountPace {
	/** How long it takes. */
	ms: number;
	/** The whole units a frame shows for its exact figure: `Math.round` may reach the figure's own a little before the
	 * end; `Math.trunc` never does, so it is always the landing that shows it. */
	whole: (figure: number) => number;
}
/** Home's, Assets' and Debts': their totals and a record's value. */
export const PACE: CountPace = { ms: COUNT_MS, whole: Math.round };
/** Budget's planned surplus and the Projection's figure at its end year: shorter, landing on the last unit. */
export const BRISK: CountPace = { ms: 750, whole: Math.trunc };

/** How long a page's cascade takes to settle: eight cards 45 ms apart, each rising for 320 ms (loading.css), and a
 * little over. */
export const REVEAL_MS = 1000;

export interface CountEnv {
	reduced(): boolean;
	/** Whether the curtain covers the page. */
	curtained(): boolean;
	/** Calls `go` once when the curtain lifts; returns a stop. */
	onLift(go: () => void): () => void;
	frame(step: (t: number) => void): number;
	cancel(id: number): void;
	later(go: () => void, ms: number): () => void;
}

export function browserCountEnv(): CountEnv {
	const root = () => document.documentElement;
	return {
		reduced: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
		curtained: () => root().classList.contains(CURTAINED),
		onLift(go) {
			const watch = new MutationObserver(() => {
				if (root().classList.contains(CURTAINED)) return;
				watch.disconnect();
				go();
			});
			watch.observe(root(), { attributes: true, attributeFilter: ['class'] });
			return () => {
				watch.disconnect();
			};
		},
		frame: (step) => requestAnimationFrame(step),
		cancel: (id) => {
			cancelAnimationFrame(id);
		},
		later(go, ms) {
			const timer = setTimeout(go, ms);
			return () => {
				clearTimeout(timer);
			};
		}
	};
}

/** Plays animation frames: `draw` gets how long it has been playing, from nought at its first frame, and says whether it
 * wants another. Returns a stop, which asks for no more. */
export function playFrames(env: Pick<CountEnv, 'frame' | 'cancel'>, draw: (gone: number) => boolean): () => void {
	let id = 0;
	let start: number | undefined;
	const step = (t: number) => {
		start ??= t;
		if (draw(t - start)) id = env.frame(step);
	};
	id = env.frame(step);
	return () => {
		env.cancel(id);
	};
}

/** Counts `to` up from nought: `show` gets each frame's figure, then `undefined` once it has landed on `to` (the
 * caller then shows the figure itself). Returns a stop, which also lands it. A figure that is not a number, or is
 * nought, has nothing to count. */
export function countUp(
	to: Decimal,
	show: (figure: Decimal | undefined) => void,
	hidden: boolean,
	env: CountEnv = browserCountEnv(),
	{ ms, whole }: CountPace = PACE
): () => void {
	const target = Number(to);
	if (hidden || !Number.isFinite(target) || target === 0 || env.reduced()) return () => undefined;
	let done = false;
	let stop = (): void => undefined;
	const begin = () => {
		if (done) return;
		stop = playFrames(env, (gone) => {
			const figure = String(whole(target * (1 - Math.pow(1 - Math.min(1, gone / ms), 3))));
			done = gone >= ms || figure === to;
			show(done ? undefined : figure);
			return !done;
		});
	};
	show('0');
	let unlisten = (): void => undefined;
	if (env.curtained()) unlisten = env.onLift(begin);
	else begin();
	return () => {
		unlisten();
		stop();
		if (!done) show(undefined);
		done = true;
	};
}

/** Calls `go` once a page's first cascade has played: `REVEAL_MS` after its figures landed, or after the curtain lifts
 * if it is down. A page then drops `.mp-reveal`, so a part of it drawn again later (the list beside a record just
 * opened) stands where it is instead of rising a second time. Returns a stop. */
export function afterReveal(go: () => void, env: CountEnv = browserCountEnv()): () => void {
	let stop = (): void => undefined;
	const wait = () => {
		stop = env.later(go, REVEAL_MS);
	};
	if (env.curtained()) {
		const unlisten = env.onLift(wait);
		return () => {
			unlisten();
			stop();
		};
	}
	wait();
	return () => {
		stop();
	};
}
