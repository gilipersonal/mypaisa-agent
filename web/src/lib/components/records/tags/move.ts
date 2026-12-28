/** Each tag's own movement (MA-491, 2a): water finds its level, a drop falls, a lid seats, a clasp snaps to, a stone
 * settles, a building gives a little, a box slides in. It plays once over a drawing that already rests where it belongs,
 * so nothing here has to finish. `hard` is the longer one, for a finger that asked. Transforms alone. */
import type { Attachment } from 'svelte/attachments';
import { browserLeavesEnv, type LeavesEnv } from '#lib/components/home/month/leaves-motion.ts';
import type { TagId } from '#lib/wealth/tags.ts';

/** One part of a drawing, by its class after `tgv-`, and what it does. */
export interface Move {
	part: string;
	frames: Keyframe[];
	ms: number;
	after?: number;
	/** Over the whole of it: the spring, or the house ease when left out. */
	easing?: 'linear' | 'spring';
}

const SMOOTH = 'cubic-bezier(0.22, 1, 0.36, 1)';
const SWAY = 'cubic-bezier(0.45, 0, 0.55, 1)';
const FALL = 'cubic-bezier(0.55, 0, 0.9, 0.5)';
const to = (transform: string, offset: number, easing?: string): Keyframe => ({
	transform,
	offset,
	...(easing ? { easing } : {})
});
/** Moved, then home again. */
const home = (from: string): Keyframe[] => [{ transform: from }, { transform: 'none' }];

export function movesOf(id: TagId, hard: boolean): Move[] {
	switch (id) {
		case 'liquid': {
			const tip = (by: number) => `rotate(${String(Math.round((hard ? 19 : 13) * by * 100) / 100)}deg)`;
			const frames = [
				to(tip(-1), 0, SWAY),
				to(tip(0.55), 0.34, SWAY),
				to(tip(-0.26), 0.62, SWAY),
				to(tip(0.09), 0.83, SWAY),
				to(tip(0), 1)
			];
			return [{ part: 'water', frames, ms: hard ? 880 : 640, easing: 'linear' }];
		}
		case 'marketable': {
			const forms = [to('translateY(-3px) scale(0)', hard ? 0.33 : 0, SMOOTH)];
			forms.push(to('translateY(-1.6px) scale(0.8)', hard ? 0.7 : 0.55, FALL), to('translateY(0) scale(1)', 1));
			const falls = [to('translateY(0) scale(1)', 0, FALL), to('translateY(9px) scale(1)', 0.32)];
			return [
				{ part: 'drop', frames: hard ? [...falls, ...forms] : forms, ms: hard ? 820 : 560, easing: 'linear' },
				{ part: 'water', frames: home('translateY(-2.8px)'), ms: hard ? 760 : 560 }
			];
		}
		case 'fixed_term': {
			const seats = [
				to(`translateY(${hard ? '-3.4' : '-3'}px) rotate(-9deg)`, 0, FALL),
				to('translateY(0.7px) rotate(0deg)', 0.55, SMOOTH),
				to('none', 1)
			];
			return [
				{ part: 'lid', frames: seats, ms: hard ? 420 : 340, easing: 'linear' },
				{ part: 'leaf', frames: home('scaleY(0)'), ms: 300, after: hard ? 260 : 200, easing: 'spring' }
			];
		}
		case 'locked_in': {
			const pulled = [
				to('none', 0, SMOOTH),
				to('translateY(-2.2px)', 0.2, FALL),
				to('none', 0.4, SMOOTH),
				to('translateY(-1.5px)', 0.58, FALL),
				to('none', 0.78),
				to('none', 1)
			];
			const snaps = [to('translateY(-2.6px)', 0, FALL), to('translateY(0.5px)', 0.6, SMOOTH), to('none', 1)];
			return [
				{ part: 'clasp', frames: hard ? pulled : snaps, ms: hard ? 640 : 360, easing: 'linear' },
				{ part: 'ice', frames: home('scale(0) rotate(-60deg)'), ms: 460, after: hard ? 120 : 100 }
			];
		}
		case 'illiquid': {
			const tips = [
				to('none', 0, SMOOTH),
				to('rotate(5deg)', 0.34, FALL),
				to('rotate(-1.4deg)', 0.62, SMOOTH),
				to('none', 1)
			];
			const rests = [
				to('translateY(-3.2px) rotate(4deg)', 0, FALL),
				to('translateY(0.4px)', 0.6, SMOOTH),
				to('none', 1)
			];
			return [{ part: 'stone', frames: hard ? tips : rests, ms: hard ? 620 : 380, easing: 'linear' }];
		}
		case 'immovable': {
			const leans = [
				to('none', 0, SMOOTH),
				to('skewX(-7deg)', 0.26, FALL),
				to('skewX(1.8deg)', 0.56, SMOOTH),
				to('none', 1)
			];
			const stands = [to('translateY(-1.6px)', 0, FALL), to('translateY(0.3px)', 0.6, SMOOTH), to('none', 1)];
			return [{ part: 'house', frames: hard ? leans : stands, ms: hard ? 560 : 340, easing: 'linear' }];
		}
		case 'movable':
			return [
				{ part: 'box', frames: home(`translateX(-${hard ? '8' : '5'}px)`), ms: hard ? 620 : 460, easing: 'spring' },
				{ part: 'dash1', frames: home('scaleX(0)'), ms: 300, after: 140 },
				{ part: 'dash2', frames: home('scaleX(0)'), ms: 300, after: 200 }
			];
	}
}

type Env = Pick<LeavesEnv, 'reduced' | 'spring'>;

/** Moves every tag's drawing in `at`, one after another; a drawing still moving starts again. */
export function moveTags(
	at: ParentNode,
	{ after = 0, step = 0, hard = false }: { after?: number; step?: number; hard?: boolean } = {},
	env: Env = browserLeavesEnv()
): void {
	if (env.reduced()) return;
	[...at.querySelectorAll<SVGElement>('svg[data-art]')].forEach((art, i) => {
		for (const move of movesOf(art.dataset.art as TagId, hard)) {
			const part = art.querySelector(`.tgv-${move.part}`);
			if (!part) continue;
			for (const was of part.getAnimations()) was.cancel();
			part.animate(move.frames, {
				duration: move.ms,
				delay: after + step * i + (move.after ?? 0),
				easing: move.easing === 'linear' ? 'linear' : move.easing === 'spring' ? env.spring() : SMOOTH,
				fill: 'backwards'
			});
		}
	});
}

let drawnTogether = 0;
/** Rows seen in the same moment settle one after another, at most a dozen of them. */
export function inTurn(): number {
	if (drawnTogether === 0)
		setTimeout(() => {
			drawnTogether = 0;
		});
	return 60 + 45 * Math.min(drawnTogether++, 11);
}

/** The drawings in a node settle once, when they are first seen, and under the curtain as it lifts. */
export function settles(
	after: number | (() => number),
	step = 40,
	envOf: () => LeavesEnv = browserLeavesEnv
): Attachment {
	return (node) => {
		const env = envOf();
		const play = () => {
			moveTags(node, { after: typeof after === 'number' ? after : after(), step }, env);
		};
		let stop = env.seen(node, () => {
			if (env.curtained()) stop = env.onLift(play);
			else play();
		});
		return () => {
			stop();
		};
	};
}
