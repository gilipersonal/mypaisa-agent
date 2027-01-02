/** When the turning island is drawn (MA-501): a frame is asked for only when something has changed, and none while it is out
 * of sight, behind another tab or without a size. It also watches the picture's own box. */
import type { Size } from './camera.ts';

export interface LoopOptions {
	host: HTMLElement;
	/** One frame; answers whether another is to follow. `gap`: how long after the last, 0 after a rest. */
	frame: (now: number, gap: number) => boolean;
	sized: (size: Size) => void;
	/** Nobody can see it any more. */
	asleep: () => void;
}
export interface Loop {
	readonly awake: boolean;
	wake: () => void;
	/** Before the browser paints, not in the next frame: a canvas that changed its size is empty until it is drawn. */
	now: () => void;
	free: () => void;
}

export function startLoop(o: LoopOptions): Loop {
	const { host } = o;
	let frame = 0;
	let last = 0;
	let inSight = true;
	let gone = false;
	let size: Size = { w: 0, h: 0 };

	const awake = (): boolean => !gone && inSight && !document.hidden && size.w > 0 && size.h > 0;
	function wake(): void {
		if (!frame && awake()) frame = requestAnimationFrame(tick);
	}
	function tick(): void {
		frame = 0;
		if (!awake()) return;
		const now = performance.now();
		const gap = last ? now - last : 0;
		last = now;
		if (o.frame(now, gap)) wake();
		// one that was asked for while this was drawn follows it too
		else if (!frame) last = 0;
	}
	function now(): void {
		cancelAnimationFrame(frame);
		tick();
	}
	function sleep(): void {
		cancelAnimationFrame(frame);
		frame = last = 0;
		o.asleep();
	}
	function measure(): void {
		const next = { w: host.clientWidth, h: host.clientHeight };
		if (next.w === size.w && next.h === size.h) return;
		const was = awake();
		size = next;
		o.sized(size);
		if (awake()) now();
		else if (was) sleep();
	}
	const sight = new IntersectionObserver((seen) => {
		const was = inSight;
		inSight = seen.at(-1)?.isIntersecting ?? true;
		if (inSight && !was) wake();
		else if (!inSight && was) sleep();
	});
	const box = new ResizeObserver(measure);
	const tab = (): void => {
		if (document.hidden) sleep();
		else wake();
	};
	document.addEventListener('visibilitychange', tab);
	sight.observe(host);
	box.observe(host);

	return {
		get awake() {
			return awake();
		},
		wake,
		now() {
			measure();
			now();
		},
		free() {
			gone = true;
			cancelAnimationFrame(frame);
			sight.disconnect();
			box.disconnect();
			document.removeEventListener('visibilitychange', tab);
		}
	};
}
