/** The front of a house (MA-489, 1a), as shapes: the same wall, windows and door in the same places whether it is drawn
 * solid, green or in outline, so each can be seen between its own two heights. Ornament only: no length here says
 * anything of the record but the ones it is given. */

export interface Shape {
	cls: 'wall' | 'win' | 'sill' | 'door' | 'knob' | 'light';
	x: number;
	y: number;
	w: number;
	h: number;
}
export interface Stroke {
	cls: 'bar' | 'floor';
	d: string;
}
export interface Front {
	shapes: Shape[];
	strokes: Stroke[];
}

export interface FrontPlan {
	width: number;
	/** The box, and how much of it the house as it stands fills. */
	height: number;
	tall: number;
	small: boolean;
	/** A flat roof and three storeys, as in India. */
	flat: boolean;
	door: 'side' | 'middle' | 'none';
	/** Half the width kept clear for the words: on the ground, above it, and whether they stand on this part's own edge. */
	quiet?: readonly [ground: number, above: number, edge: boolean];
	/** How much of the ground floor's left end is kept clear, for words that stand on the edge it shares. */
	near?: number;
	/** Nothing is drawn within a few pixels of here, in pixels from the ground. */
	limit?: number;
	/** The ground floor has only its door: there is no room for windows beside a name. */
	bare?: boolean;
}

/** Each storey's windows, from their sill to their head, as parts of the house as it stands. */
const STOREYS = {
	pitched: [
		[0.1, 0.3],
		[0.6, 0.75],
		[1.04, 1.18],
		[1.45, 1.6]
	],
	flat: [
		[0.09, 0.25],
		[0.42, 0.58],
		[0.75, 0.91],
		[1.08, 1.24]
	]
} as const;

export function frontOf(plan: FrontPlan): Front {
	const { width, height, tall, small, flat, limit, quiet } = plan;
	const middle = plan.door === 'middle';
	const [dw, one, gap] = small ? [20, 17, 14] : [30, 26, 24];
	const dx = middle ? (width - dw) / 2 : small ? 14 : 30;
	const y = (part: number) => height - part * tall;
	const shapes: Shape[] = [{ cls: 'wall', x: 0.75, y: 0.75, w: Math.max(width - 1.5, 0), h: height }];
	const strokes: Stroke[] = [];

	(flat ? STOREYS.flat : STOREYS.pitched).forEach(([sill, head], storey) => {
		const ground = storey === 0;
		if (y(head) < 2 || (limit !== undefined && head * tall > limit - 6)) return;
		if (flat && !ground) strokes.push({ cls: 'floor', d: `M0 ${String(y(sill) + 12)}H${String(width)}` });
		if (ground && (plan.bare === true || (middle && !flat))) return;
		const clear = quiet ? (ground ? quiet[0] : quiet[1]) : 0;
		const edge = quiet?.[2] === true;
		const from = !ground || plan.door === 'none' || middle ? gap * 0.7 : dx + dw + gap * 0.8;
		const room = width - gap * 0.7 - from - (edge ? clear - gap * 0.7 : 0);
		const many = Math.max(1, Math.floor((room + gap) / (one + gap)));
		const step = many > 1 ? (room - one) / (many - 1) : 0;
		const words = edge ? width : width / 2;
		for (let i = 0; i < many; i++) {
			const x = from + i * step;
			if (clear > 0 && x + one > words - clear && x < words + clear) continue;
			if (ground && middle && x + one > dx - gap / 2 && x < dx + dw + gap / 2) continue;
			if (ground && x < (plan.near ?? 0)) continue;
			const top = y(head);
			const tallness = (head - sill) * tall;
			shapes.push({ cls: 'win', x, y: top, w: one, h: tallness });
			shapes.push({ cls: 'sill', x: x - 2, y: top + tallness, w: one + 4, h: 2 });
			strokes.push({
				cls: 'bar',
				d: `M${String(x + one / 2)} ${String(top)}v${String(tallness)}M${String(x)} ${String(top + tallness * 0.42)}h${String(one)}`
			});
		}
	});
	if (plan.door !== 'none') {
		const dh = tall * 0.25;
		shapes.push({ cls: 'door', x: dx, y: height - dh, w: dw, h: dh + 2 });
		shapes.push({
			cls: 'knob',
			x: dx + dw - (small ? 5 : 7),
			y: height - dh * 0.48,
			w: small ? 2 : 3,
			h: small ? 5 : 7
		});
		shapes.push({ cls: 'light', x: dx + 4, y: height - dh + 4, w: dw - 8, h: 5 });
	}
	return { shapes, strokes };
}

export interface Roof {
	/** How far it overhangs the wall, and how much of its box is above it for the chimney. */
	over: number;
	above: number;
	paths: { cls: 'slate' | 'pots' | 'tiles' | 'legs'; d: string }[];
}

export interface RoofPlan {
	width: number;
	height: number;
	/** Which owner's part it covers, of how many: only the first and the last slope. */
	index: number;
	count: number;
	small: boolean;
	flat: boolean;
	/** The roof of an earlier value has no chimney, no tiles and no water tank. */
	plain?: boolean;
}

/** The roof over one owner's part. It is never part of the measure. In India a flat one, with its water tank. */
export function roofOf({ width, height, index, count, small, flat, plain }: RoofPlan): Roof {
	const over = small ? 5 : 8;
	if (flat) {
		const tank = width * 0.78;
		const wide = small ? 34 : 46;
		const water = plain === true ? '' : `M${String(tank)} 2h${String(wide)}v13h${String(-wide)}Z`;
		return {
			over,
			above: 0,
			paths: [
				{
					cls: 'slate',
					d: `M${String(-over)} ${String(height)}v-9H${String(width + over)}v9Z${water}`
				},
				...(water ? [{ cls: 'legs' as const, d: `M${String(tank + 5)} 14v6M${String(tank + wide - 5)} 14v6` }] : [])
			]
		};
	}
	const slope = Math.min(height * 1.35, width / 2);
	const [first, last] = [index === 0, index === count - 1];
	const foot = [first ? -over : 0.75, last ? width + over : width - 0.75] as const;
	const ridge = [first ? slope - over : 0.75, last ? width + over - slope : width - 0.75] as const;
	const slate = `M${String(foot[0])} ${String(height)}L${String(ridge[0])} 0H${String(ridge[1])}L${String(foot[1])} ${String(height)}Z`;
	if (plain === true) return { over, above: 0, paths: [{ cls: 'slate', d: slate }] };
	const stack = small ? 16 : 24;
	const at = count === 1 ? width * 0.72 : !last ? width - stack - 4 : small ? 6 : 8;
	const tiles = [1 / 3, 2 / 3].map(
		(f) =>
			`M${String(ridge[0] + (foot[0] - ridge[0]) * f + 3)} ${String(height * f)}H${String(ridge[1] + (foot[1] - ridge[1]) * f - 3)}`
	);
	return {
		over,
		above: 12,
		paths: [
			{ cls: 'slate', d: `M${String(at)} 2V-7h-2v-3h${String(stack)}v3h-2V2Z` },
			{ cls: 'pots', d: `M${String(at + 3)} -10v-2M${String(at + stack - 7)} -10v-2` },
			{ cls: 'slate', d: slate },
			{ cls: 'tiles', d: tiles.join('') }
		]
	};
}
