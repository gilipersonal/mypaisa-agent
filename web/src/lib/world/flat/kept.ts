/** What stands on the other four islands of the drawn world (MA-497): lighthouses, clipped trees, jars and boats. */
import { bush } from './homes.ts';
import { type Pen, way } from './pen.ts';

/** A pension: a lighthouse. */
export function lighthouse(p: Pen): void {
	p.path('i0', 'M-24 4 l7 -9 l10 3 l9 -4 l12 5 l8 -2 l5 8Z');
	p.path('i4', 'M-14 0 L-9 -86 H9 L14 0Z');
	p.path('i1', 'M-12.6 -24 L-11.4 -44 H11.4 L12.6 -24Z');
	p.path('i1', 'M-10.3 -64 L-9 -86 H9 L10.3 -64Z');
	p.path('sd', 'M3 0 L2.5 -86 H9 L14 0Z');
	p.rect('w', -3, -57, 5, 8, 2.5);
	p.rect('w', -2, -36, 5, 8, 2.5);
	p.path('i0', 'M-6 0 v-11 q0 -6 5.5 -6 t5.5 6 v11Z');
	p.path('i2', 'M-4 0 v-10 q0 -4.5 3.5 -4.5 t3.5 4.5 v10Z');
	// the gallery, the lamp and its cap
	p.rect('i0', -13, -90, 26, 4.5, 1);
	p.path('l0', 'M-13 -90v-7M-7 -90v-7M0 -90v-7M7 -90v-7M13 -90v-7M-13.5 -97h27', 1);
	p.rect('w', -7, -106, 14, 16);
	p.path('l0', 'M-7 -106v16M0 -106v16M7 -106v16', 1.1);
	p.path('i1', 'M-10 -106 Q-7 -117 0 -118 Q7 -117 10 -106Z');
	p.path('i0', 'M2 -106 Q3 -116 0 -118 Q7 -117 10 -106Z');
	p.path('l0', 'M0 -118v-5', 1.4);
	bush(p, 20, 5, 5, 'i1', 'i2');
}

export interface Growth {
	/** Its part of what it is that it rose by, or fell by; left out where neither is known. */
	up?: number | undefined;
	down?: number | undefined;
	/** Nothing of it is left. */
	dead?: boolean;
	/** Its place among the rest: neighbours grow in three ways. */
	nth: number;
}

/** Half a crown's width and height: broad, tall or round, each covering the same area. */
const CROWNS = [
	[18.6, 15.6],
	[14.4, 20.2],
	[17, 17.1]
] as const;
const TRUNK = 5;

/** A crown's outline: an oval of leaves in bumps. */
function crown(rx: number, ry: number): string {
	const bumps = 9;
	const at = (i: number): string => {
		const a = (i / bumps) * Math.PI * 2 + 0.35;
		return way`${Math.cos(a) * rx} ${Math.sin(a) * ry - TRUNK - ry}`;
	};
	let d = `M${at(0)}`;
	for (let i = 1; i <= bumps; i++) d += `A7 7 0 0 1 ${at(i)}`;
	return `${d}Z`;
}

/** How deep a cut from the top of an oval must go, against half its height, to take that part of its area. */
export function capOf(part: number): number {
	let low = 0;
	let high = 2;
	for (let i = 0; i < 20; i++) {
		const t = 1 - (low + high) / 2;
		if ((Math.acos(t) - t * Math.sqrt(1 - t * t)) / Math.PI < part) low = (low + high) / 2;
		else high = (low + high) / 2;
	}
	return low;
}

/** An investment: a tree. The tree is what it is worth; the fresh green at its top is what it rose by; the dashes round it
 * are what it was before it fell. One whose rise is not known is pale. */
export function clipped(p: Pen, o: Growth): void {
	const [rx, ry] = CROWNS[o.nth % 3] ?? CROWNS[0];
	const leaves = crown(rx, ry);
	const known = o.up != null || o.down != null;
	if (o.down) {
		const was = o.dead ? 1 : Math.sqrt(1 + o.down);
		p.group({ transform: way`translate(0 ${-TRUNK}) scale(${was}) translate(0 ${TRUNK})` }, (before) => {
			before.path('lost', leaves);
		});
		if (o.dead) {
			p.path('i0', 'M-4 1L-3 -8L3 -9L4 1Z');
			return;
		}
	}
	p.path('i0', way`M-2.8 1L-1.6 ${-TRUNK - 5}H1.6L2.8 1Z`);
	p.path(known ? 'i1' : 'i2', leaves);
	p.within({ tag: 'path', at: { d: leaves } }, (cut) => {
		if (o.up) {
			const top = -TRUNK - 2 * ry;
			const y = top + ry * capOf(Math.min(1, o.up));
			cut.path('rose', way`M-24 ${top - 5}H24V${y}${'q-3 3.6 -6 0'.repeat(8)}Z`);
		}
		// the side away from the sun: all but the same oval moved up to it
		const oval = way`M${-rx - 5} ${-TRUNK - ry - 4}a${rx} ${ry} 0 0 0 ${2 * rx} 0a${rx} ${ry} 0 0 0 ${-2 * rx} 0Z`;
		cut.path('sd', way`M-30 ${-2 * ry - 12}H30V0H-30Z${oval}`);
	});
	const y = -TRUNK - ry;
	p.path(known ? 'l2' : 'l3', way`M${-rx * 0.62} ${y + 1}q-.5 -6 4.5 -8M${-rx * 0.1} ${y + 6}q2 -3 5.5 -3`, 1.4);
}

const JAR = 'M-5.5 -20 C-12 -17 -12 -5 -6.5 0 H6.5 C12 -5 12 -17 5.5 -20Z';

/** A deposit: a sealed jar that fills as its term goes by, with a lock while it cannot be opened. */
export function jar(p: Pen, o: { gone?: number | undefined; locked?: boolean | undefined }): void {
	const { gone } = o;
	p.path('i2', JAR);
	if (gone != null)
		p.within({ tag: 'path', at: { d: JAR } }, (cut) => {
			cut.rect('i1', -12, -20 * gone, 24, 21);
			cut.rect('i4', -12, -20 * gone - 0.6, 24, 1.3);
		});
	p.path('sd', 'M3 -20 C9 -17 9 -5 4 0 H6.5 C12 -5 12 -17 5.5 -20Z');
	p.path('i4', 'M-7 -20 q-1 -5 2 -6 q5 -2 10 0 q3 1 2 6 q-7 2 -14 0Z');
	p.path('l0', 'M-6.3 -21.5q6 1.8 12.6 0', 1.4);
	if (o.locked) {
		p.rect('i0', -4, -12, 8, 6.5, 1.3);
		p.path('l0', 'M-2.3 -12v-2.2q0 -2.3 2.3 -2.3t2.3 2.3v2.2', 1.4);
		p.oval('i4', 0, -8.9, 1);
	}
}

/** Cash: a small boat at its mooring. */
export function boat(p: Pen): void {
	p.path('l0', 'M0 -6V-44', 1.6);
	p.path('i4', 'M1.5 -42 Q17 -28 17 -10 H1.5Z');
	p.path('i3', 'M-1.5 -37 Q-13 -24 -14 -10 H-1.5Z');
	p.path('sd', 'M8 -34 Q17 -24 17 -10 H10 Q12 -24 8 -34Z');
	p.path('i1', 'M0 -44l9 2.5l-9 3Z');
	p.path('i1', 'M-21 -7 H22 Q19 3 11 4 H-12 Q-19 2 -21 -7Z');
	p.path('i0', 'M9 -7 H22 Q19 3 11 4 H5 Q10 -1 9 -7Z');
	p.path('i4', 'M-21 -8.5H22v2.5H-21Z');
}
