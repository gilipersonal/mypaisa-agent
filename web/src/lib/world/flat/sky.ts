/** The sky and the land of the drawn world (MA-497): paper clouds in three sizes, two rows of folded hills that go round
 * with the ring, two dunes in front, the sun or the moon, and stars. */
import { type Pen, scatter, way } from './pen.ts';

const CLOUDS = [
	{
		w: 122,
		h: 45,
		d: 'M4 40 Q-4 26 14 24 Q14 8 34 10 Q44 -6 64 4 Q84 -4 92 14 Q112 12 112 28 Q126 30 120 40Z',
		shade: 'M4 40 Q0 32 8 28 Q20 34 34 29 Q50 36 66 28 Q86 35 100 28 Q114 32 120 40Z'
	},
	{
		w: 104,
		h: 35,
		d: 'M2 30 Q0 16 18 17 Q22 2 42 7 Q58 -2 68 10 Q88 6 90 20 Q104 20 100 30Z',
		shade: 'M2 30 Q1 23 9 21 Q22 27 38 21 Q56 28 70 21 Q86 27 101 26 L100 30Z'
	},
	{
		w: 80,
		h: 27,
		d: 'M2 22 Q2 10 18 12 Q28 0 44 7 Q60 2 64 13 Q78 12 76 22Z',
		shade: 'M2 22 Q3 16 12 17 Q28 21 42 16 Q58 21 76 18Z'
	}
] as const;

export interface Cloud {
	/** Its place in the sky, 0 to 1; its drawing and width in px. */
	x: number;
	y: number;
	form: 0 | 1 | 2;
	w: number;
	/** How near it is: under 0 it goes with the back of the ring, over 0 with its front. */
	near: number;
	z: number;
}

/** The far ones first; the last three are nearer than any island at the back. */
export const SKY: readonly Cloud[] = [
	{ x: 0.1, y: 0.2, form: 1, w: 96, near: -1, z: 2 },
	{ x: 0.66, y: 0.13, form: 2, w: 84, near: -1.1, z: 2 },
	{ x: 0.93, y: 0.34, form: 0, w: 150, near: -0.75, z: 2 },
	{ x: 0.36, y: 0.4, form: 2, w: 96, near: -0.7, z: 2 },
	{ x: 0.8, y: 0.6, form: 1, w: 124, near: 0.35, z: 32 },
	{ x: 0.02, y: 0.66, form: 0, w: 158, near: 0.5, z: 34 },
	{ x: 0.4, y: 0.84, form: 2, w: 104, near: 0.8, z: 36 }
];

/** Its middle's top at 0. */
export function cloud(p: Pen, c: Cloud): void {
	const form = CLOUDS[c.form];
	p.group({ transform: way`scale(${c.w / form.w}) translate(${-form.w / 2} 4)` }, (at) => {
		at.path('cl', form.d);
		at.path('cs', form.shade);
	});
}

/** How far round a cloud has come, in px of the host: off one side, it comes back at the other. */
export function drift(c: Cloud, wide: number, orbit: number, lean: number): number {
	const room = wide + c.w * 2.4;
	const x = (c.x * wide + (orbit * 90 + lean) * c.near) % room;
	return x < -c.w * 1.2 ? x + room : x > wide + c.w * 1.2 ? x - room : x;
}

/** Hills of folded paper, h high, that repeat every w: each has a lit side and a side in shade. */
export function hills(p: Pen, w: number, h: number, seed: number): void {
	const r = scatter(seed);
	const n = Math.max(3, Math.round(w / 210));
	const each = w / n;
	const peaks = Array.from({ length: n }, (_, i) => ({
		x: (i + 0.5 + r(-0.2, 0.2)) * each,
		high: h * r(0.5, 1),
		left: each * r(0.72, 0.95),
		right: each * r(0.72, 0.95),
		fold: r(-0.12, 0.2)
	}));
	for (let k = -1; k < 3; k++)
		for (const { x: at, high, left, right, fold } of peaks) {
			const x = at + k * w;
			const y = h - high;
			const down = way`Q${x + right * 0.4} ${y + high * 0.2} ${x + right} ${h}`;
			p.path('h1', way`M${x - left} ${h + 40}V${h}Q${x - left * 0.42} ${y + high * 0.24} ${x} ${y}${down}V${h + 40}Z`);
			p.path('h2', way`M${x} ${y}${down}H${x + right * fold}Q${x + right * 0.16} ${y + high * 0.5} ${x} ${y}Z`);
		}
	p.rect('h1', 0, h - 1, w * 2, 41);
}

/** The ground in front, w wide and h deep, its edge rolling by `roll`. */
export function dune(p: Pen, ink: 'land' | 'land2', w: number, h: number, roll: number): void {
	const at = (x: number, y: number): string => way`${w * x} ${8 + y * roll}`;
	p.path(ink, way`M${at(0, 4)}C${at(0.18, -7)} ${at(0.36, 6)} ${at(0.55, 0)}S${at(0.86, -7)} ${at(1, 2)}V${h}H0Z`);
}

/** The sun, or at night the moon, round 0,0; its rays are there only on the last day. */
export function sun(p: Pen, night: boolean): void {
	const r = 23;
	p.group({ class: 'wf-rays' }, (rays) => {
		let d = '';
		for (let i = 0; i < 11; i++) {
			const a = (i * Math.PI * 2) / 11 + 0.1;
			const at = (turn: number, far: number): string => way`${Math.cos(a + turn) * far} ${Math.sin(a + turn) * far}`;
			d += way`M${at(0, 60)}L${at(-0.1, 1500)}L${at(0.1, 1500)}Z`;
		}
		rays.path('ray', d);
	});
	p.oval('halo', 0, 0, r * 2.5);
	p.oval('halo', 0, 0, r * 1.6);
	p.oval('disc', 0, 0, r);
	if (!night) return;
	p.oval('pit', -7, -5, 4.5);
	p.oval('pit', 8, 3, 6);
	p.oval('pit', -4, 11, 3);
}

export function stars(p: Pen, w: number, h: number): void {
	const r = scatter(11);
	for (let i = 0; i < Math.round(w / 24); i++) p.oval('star', r(4, w - 4), r(4, h * 0.6), r(0.6, 1.5));
}
