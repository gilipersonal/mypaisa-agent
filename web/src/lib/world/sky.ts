/** The sky over the islands (MA-497): its colours from this morning to the last month's evening, and by night; the sun's
 * way across it; and the one sheet it is painted on behind everything, with three folds of land and paper clouds that
 * slide as the ring turns. The colours are mixed from the app's own tokens, held equal to `tokens.css` by a test: the
 * light theme's by day and by night alike, since a night sky is made of the ink, not of the dark theme's surfaces.
 * three.js is passed in, never imported here. */
import type * as THREE from 'three';
import { clamp, LAND, mix, soft, type Room } from './ring.ts';
import type { Glass } from './camera.ts';
import type { Three } from './types.ts';

export type Rgb = readonly [number, number, number];
type Four<T> = readonly [T, T, T, T];
type Trio<T> = readonly [T, T, T];

/* ---------- the colours ---------- */

export const TOKENS = {
	accent: '#C2381F',
	blue: '#2453C9',
	brown: '#8A5300',
	violet: '#6B3FB8',
	coral: '#FF6B4F',
	cream: '#FCEED6',
	gold: '#F6BC4F',
	ink: '#13213A',
	ink2: '#1C2E4D',
	black: '#0A0F18'
} as const;

export function rgb(hex: string): Rgb {
	const n = parseInt(hex.slice(1), 16);
	return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
export const blend = (a: Rgb, b: Rgb, t: number): Rgb => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const css = (c: Rgb): string => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;

const WHITE: Rgb = [1, 1, 1];
const BLUE = rgb(TOKENS.blue);
const BROWN = rgb(TOKENS.brown);
const VIOLET = rgb(TOKENS.violet);
const CORAL = rgb(TOKENS.coral);
const CREAM = rgb(TOKENS.cream);
const GOLD = rgb(TOKENS.gold);
const INK = rgb(TOKENS.ink);
const INK2 = rgb(TOKENS.ink2);
const BLACK = rgb(TOKENS.black);

/** The sky at one moment. */
export interface Hour {
	/** From the top of the sky to the horizon. */
	sky: Four<Rgb>;
	/** The three folds of land, the farthest first. */
	land: Trio<Rgb>;
	sun: Rgb;
	glow: Rgb;
	/** A cloud's face, its belly, and the sheet behind it. */
	cloud: Trio<Rgb>;
}

/** How far along the months each of these skies stands; between two it is mixed. */
const DAY: readonly (Hour & { t: number })[] = [
	{
		t: 0, // a clear morning, warm at the horizon
		sky: [
			blend(WHITE, BLUE, 0.47),
			blend(WHITE, BLUE, 0.33),
			blend(blend(WHITE, VIOLET, 0.17), CORAL, 0.1),
			blend(CREAM, CORAL, 0.26)
		],
		land: [blend(blend(WHITE, VIOLET, 0.2), CORAL, 0.16), blend(WHITE, BROWN, 0.24), blend(WHITE, BROWN, 0.33)],
		sun: blend(CREAM, GOLD, 0.3),
		glow: WHITE,
		cloud: [WHITE, blend(WHITE, VIOLET, 0.13), blend(WHITE, BLUE, 0.17)]
	},
	{
		t: 0.4, // noon
		sky: [blend(WHITE, BLUE, 0.5), blend(WHITE, BLUE, 0.34), blend(WHITE, BLUE, 0.16), blend(CREAM, WHITE, 0.4)],
		land: [blend(WHITE, BLUE, 0.2), blend(WHITE, BROWN, 0.22), blend(WHITE, BROWN, 0.31)],
		sun: blend(CREAM, WHITE, 0.4),
		glow: WHITE,
		cloud: [WHITE, blend(WHITE, BLUE, 0.13), blend(WHITE, BLUE, 0.2)]
	},
	{
		t: 0.8, // late afternoon
		sky: [
			blend(WHITE, BLUE, 0.46),
			blend(blend(WHITE, BLUE, 0.28), CORAL, 0.08),
			blend(CREAM, CORAL, 0.2),
			blend(CREAM, GOLD, 0.36)
		],
		land: [
			blend(blend(WHITE, VIOLET, 0.24), GOLD, 0.26),
			blend(blend(WHITE, BROWN, 0.26), GOLD, 0.18),
			blend(blend(WHITE, BROWN, 0.36), GOLD, 0.16)
		],
		sun: blend(CREAM, GOLD, 0.6),
		glow: CREAM,
		cloud: [blend(WHITE, CREAM, 0.6), blend(CREAM, CORAL, 0.2), blend(CREAM, VIOLET, 0.18)]
	},
	{
		t: 1, // the evening everything is paid
		sky: [
			blend(blend(WHITE, VIOLET, 0.42), BLUE, 0.22),
			blend(blend(WHITE, VIOLET, 0.26), CORAL, 0.3),
			blend(CREAM, CORAL, 0.5),
			blend(CREAM, GOLD, 0.66)
		],
		land: [
			blend(blend(CREAM, VIOLET, 0.32), CORAL, 0.34),
			blend(blend(WHITE, BROWN, 0.38), CORAL, 0.2),
			blend(blend(WHITE, BROWN, 0.46), GOLD, 0.22)
		],
		sun: blend(CREAM, WHITE, 0.45),
		glow: blend(CREAM, GOLD, 0.35),
		cloud: [blend(CREAM, CORAL, 0.07), blend(CREAM, CORAL, 0.4), blend(blend(CREAM, CORAL, 0.35), VIOLET, 0.24)]
	}
];

const NIGHT: readonly (Hour & { t: number })[] = [
	{
		t: 0,
		sky: [blend(BLACK, INK, 0.75), blend(INK, BLUE, 0.13), blend(INK2, VIOLET, 0.26), blend(INK2, VIOLET, 0.46)],
		land: [blend(INK2, VIOLET, 0.27), blend(INK, BLUE, 0.13), blend(BLACK, INK, 0.7)],
		sun: blend(CREAM, WHITE, 0.4),
		glow: blend(WHITE, BLUE, 0.45),
		cloud: [blend(INK2, BLUE, 0.32), blend(INK2, BLUE, 0.14), blend(INK2, VIOLET, 0.18)]
	},
	{
		t: 0.7,
		sky: [blend(BLACK, INK, 0.75), blend(INK, BLUE, 0.17), blend(INK2, VIOLET, 0.32), blend(INK2, VIOLET, 0.56)],
		land: [blend(INK2, VIOLET, 0.3), blend(INK, BLUE, 0.15), blend(BLACK, INK, 0.75)],
		sun: blend(CREAM, WHITE, 0.2),
		glow: blend(WHITE, VIOLET, 0.4),
		cloud: [blend(INK2, BLUE, 0.36), blend(INK2, VIOLET, 0.18), blend(INK2, VIOLET, 0.26)]
	},
	{
		t: 1, // the first light of the day everything is paid
		sky: [
			blend(BLACK, INK, 0.8),
			blend(INK, VIOLET, 0.32),
			blend(blend(INK2, VIOLET, 0.5), CORAL, 0.16),
			blend(blend(INK2, VIOLET, 0.4), CORAL, 0.46)
		],
		land: [blend(blend(INK2, VIOLET, 0.4), CORAL, 0.16), blend(INK, VIOLET, 0.2), blend(BLACK, INK, 0.8)],
		sun: blend(CREAM, GOLD, 0.35),
		glow: blend(GOLD, CORAL, 0.4),
		cloud: [blend(blend(INK2, VIOLET, 0.42), CORAL, 0.2), blend(INK2, VIOLET, 0.36), blend(INK2, VIOLET, 0.26)]
	}
];

export function skyAt(night: boolean, t: number): Hour {
	const list = night ? NIGHT : DAY;
	const next = Math.max(
		1,
		list.findIndex((h, i) => i > 0 && (t <= h.t || i === list.length - 1))
	);
	const a = list[next - 1] ?? DAY[0];
	const b = list[next] ?? a;
	if (!a || !b) throw new Error('There is always a sky.');
	const f = soft((t - a.t) / (b.t - a.t));
	const three = (x: Trio<Rgb>, y: Trio<Rgb>): Trio<Rgb> => [
		blend(x[0], y[0], f),
		blend(x[1], y[1], f),
		blend(x[2], y[2], f)
	];
	return {
		sky: [
			blend(a.sky[0], b.sky[0], f),
			blend(a.sky[1], b.sky[1], f),
			blend(a.sky[2], b.sky[2], f),
			blend(a.sky[3], b.sky[3], f)
		],
		land: three(a.land, b.land),
		cloud: three(a.cloud, b.cloud),
		sun: blend(a.sun, b.sun, f),
		glow: blend(a.glow, b.glow, f)
	};
}

/** The same sky in css, for the moment before anything is drawn, so that nothing flashes. */
export function groundCss(night: boolean, t: number): string {
	const { sky, land } = skyAt(night, t);
	const stops = [
		css(sky[0]),
		`${css(sky[1])} 30%`,
		`${css(sky[2])} 58%`,
		`${css(sky[3])} 80%`,
		`${css(land[2])} 80.1%`
	];
	return `linear-gradient(${stops.join(',')})`;
}

/* ---------- the sun's way ---------- */

/** Up from the left, over, and down to the right, across what the page leaves clear. */
export function arcAt(t: number, glass: Glass): { x: number; y: number } {
	const from = glass.pad.left + 34;
	const to = glass.w - glass.pad.right - 34;
	const rise = clamp(glass.room.w * 0.085, 16, 58);
	const k = 2 * clamp(t, 0, 1) - 1;
	return { x: mix(from, to, clamp(t, 0, 1)), y: glass.pad.top + 30 + rise * k * k };
}
export const sunRadius = (room: Room): number => clamp(room.w * 0.034, 15, 25);

/* ---------- the sheet it is painted on ---------- */

const VERTEX = /* glsl */ `
varying vec2 vP;
uniform vec2 uRes;
void main() {
	vP = vec2(position.x * 0.5 + 0.5, 0.5 - position.y * 0.5) * uRes;
	gl_Position = vec4(position.xy, 1.0, 1.0);
}`;

/** All in px of the picture, from its top left. `uSun` is its place, its radius, and whether there is one; `uY` how high
 * each fold of land stands and `uX` how far it has slid; `uUnit` the size of a hill; `uDawn` how near the last month. */
const FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vP;
uniform vec2 uRes;
uniform vec3 uSky[4];
uniform vec3 uLand[3];
uniform vec3 uSunC;
uniform vec3 uGlow;
uniform vec4 uSun;
uniform vec3 uY;
uniform vec3 uX;
uniform float uNight;
uniform float uPx;
uniform float uUnit;
uniform float uDawn;
uniform float uDisc;

float h1(float n) { return fract(sin(n * 91.345 + 4.1) * 4375.85); }
float h2(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
// a far hill has straight sides, one lit and one in shade; a near one is a long soft dune
vec2 hills(float x) {
	float i = floor(x), a = h1(i + 3.0), b = h1(i + 4.0);
	return vec2(mix(a, b, fract(x)), b - a);
}
float dune(float x) { return 0.5 + 0.27 * sin(x) + 0.16 * sin(x * 2.13 + 1.3) + 0.07 * sin(x * 4.7 + 0.4); }
// a paper edge: 1 inside, one pixel soft
float edge(float d) { return smoothstep(-0.7, 0.7, d / uPx); }

vec3 gradient(float t) {
	if (t < 0.38) return mix(uSky[0], uSky[1], smoothstep(0.0, 1.0, t / 0.38));
	if (t < 0.72) return mix(uSky[1], uSky[2], smoothstep(0.0, 1.0, (t - 0.38) / 0.34));
	return mix(uSky[2], uSky[3], smoothstep(0.0, 1.0, (t - 0.72) / 0.28));
}

// a few, never where the horizon glows
vec3 stars(vec3 c, vec2 p, float t) {
	vec2 g = p / 74.0, k = floor(g);
	if (h2(k) <= 0.6) return c;
	vec2 o = 0.2 + 0.6 * vec2(h2(k + 3.1), h2(k + 7.7));
	float d = length((g - k - o) * 74.0), z = 0.7 + 0.9 * h2(k + 1.7);
	float bright = (0.35 + 0.5 * h2(k + 5.3)) * (1.0 - 0.6 * uDawn) * (1.0 - smoothstep(0.45, 0.85, t));
	return mix(c, vec3(1.0), (1.0 - smoothstep(z - 0.4, z + 0.5, d)) * bright);
}

vec3 sun(vec3 c, vec2 p) {
	vec2 q = p - uSun.xy;
	float d = length(q), R = uSun.z;
	if (uDawn > 0.001) { // the last month: broad paper rays from it, over the whole sky
		float w = abs(fract(atan(q.y, q.x) * 12.0 / 3.14159265) - 0.5) - 0.25;
		float across = max(d, 1.0) * 3.14159265 / 12.0;
		float reach = 1.0 - smoothstep(R, max(uRes.x, uRes.y) * 1.05, d);
		c = mix(c, uGlow, edge(w * across) * edge(d - R * 2.5) * uDawn * (uNight > 0.5 ? 0.13 : 0.3) * reach);
	}
	float k = (uNight > 0.5 ? 0.09 : 0.2) + 0.12 * uDawn;
	c = mix(c, uGlow, k * exp(-d * d / (R * R * 26.0)));
	c = mix(c, uGlow, edge(R * 2.5 - d) * k);
	c = mix(c, uGlow, edge(R * 1.68 - d) * k * 1.35);
	float disc = edge(R - d);
	if (uNight > 0.5) disc *= 1.0 - edge(R * 0.94 - length(q - vec2(R * 0.52, -R * 0.24))); // the moon
	return mix(c, uSunC, disc * uDisc);
}

vec3 land(vec3 c, vec2 p) {
	float u = uUnit, x = p.x / (u * 1.05) + uX.x;
	float y = uY.x - hills(x).x * u * 0.6;
	float lee = 1.0 - smoothstep(-0.012, 0.012, hills((p.x - (p.y - y) * 0.62) / (u * 1.05) + uX.x).y);
	vec3 f = mix(mix(uLand[0], uSky[3], 0.5), mix(uSky[3], uLand[0], lee), mix(0.2, 0.62, lee));
	f = mix(f, uSky[3], smoothstep(0.0, u * 0.62, p.y - y) * 0.97);
	c = mix(c, f, edge(p.y - y));
	y = uY.y - dune(p.x / (u * 1.25) + uX.y) * u * 0.42;
	f = mix(uLand[1], uSky[3], 0.34 * (1.0 - smoothstep(0.0, u * 0.7, p.y - y)));
	c = mix(c, f, edge(p.y - y));
	y = uY.z - dune(p.x / (u * 2.1) + uX.z + 2.0) * u * 0.3;
	f = mix(mix(uLand[2], uLand[1], 0.62), uLand[2], smoothstep(0.0, u * 1.5, p.y - y));
	return mix(c, f, edge(p.y - y));
}

void main() {
	float horizon = max(uY.x + uUnit * 0.2, uRes.y * 0.5), t = clamp(vP.y / horizon, 0.0, 1.0);
	vec3 c = gradient(t);
	if (uNight > 0.5) c = stars(c, vP, t);
	if (uSun.w > 0.0) c = sun(c, vP);
	c = land(c, vP);
	// the grain of the paper, which also keeps the long gradient from showing its steps
	c += (h2(floor(vP / uPx)) - 0.5) * (uNight > 0.5 ? 0.013 : 0.016);
	gl_FragColor = vec4(c, 1.0);
}`;

/** Three clouds: a heaped head on a flat foot, and the shade under it. */
const CLOUDS = [
	{
		w: 122,
		h: 40,
		head: 'M4 40 Q-4 26 14 24 Q14 8 34 10 Q44 -6 64 4 Q84 -4 92 14 Q112 12 112 28 Q126 30 120 40',
		belly: 'M4 40 Q0 32 8 28 Q20 34 34 29 Q50 36 66 28 Q86 35 100 28 Q114 32 120 40'
	},
	{
		w: 104,
		h: 30,
		head: 'M2 30 Q0 16 18 17 Q22 2 42 7 Q58 -2 68 10 Q88 6 90 20 Q104 20 100 30',
		belly: 'M2 30 Q1 23 9 21 Q22 27 38 21 Q56 28 70 21 Q86 27 101 26 L100 30'
	},
	{
		w: 80,
		h: 22,
		head: 'M2 22 Q2 10 18 12 Q28 0 44 7 Q60 2 64 13 Q78 12 76 22',
		belly: 'M2 22 Q3 16 12 17 Q28 21 42 16 Q58 21 76 18 L76 22'
	}
] as const;

interface Hung {
	cloud: 0 | 1 | 2;
	/** How large. */
	size: number;
	/** How high in the sky: 0 its top, 1 the horizon. */
	high: number;
	/** Where across it starts. */
	from: number;
	/** 0 far off, 1 near: a near one slides more and shows more of itself. */
	near: number;
}
/** Far to near, so that they are drawn one over the other. */
const IN_SKY: readonly Hung[] = [
	{ cloud: 2, size: 0.46, high: 0.43, from: 0.3, near: 0.06 },
	{ cloud: 1, size: 0.6, high: 0.29, from: 0.86, near: 0.1 },
	{ cloud: 2, size: 0.5, high: 0.62, from: 0.68, near: 0.12 },
	{ cloud: 0, size: 1, high: 0.33, from: 0.05, near: 0.4 },
	{ cloud: 1, size: 0.86, high: 0.56, from: 0.94, near: 0.46 },
	{ cloud: 0, size: 1.25, high: 0.71, from: 0, near: 0.72 },
	{ cloud: 0, size: 1.5, high: 0.82, from: 0.42, near: 0.85 }
];
/** Three that drift among the islands, behind the one in front and before those at the back. */
const AMONG: readonly Hung[] = [
	{ cloud: 0, size: 1, high: 0.5, from: 0.12, near: 0 },
	{ cloud: 1, size: 0.9, high: 0.2, from: 0.47, near: 0 },
	{ cloud: 0, size: 0.8, high: 0.75, from: 0.8, near: 0 }
];

/** An svg path of M, L and Q as a flat shape. */
function cut(T: Three, d: string): THREE.ShapeGeometry {
	const shape = new T.Shape();
	for (const [, step = '', rest = ''] of d.matchAll(/([MLQ])([^MLQ]+)/g)) {
		const [a = 0, b = 0, c = 0, e = 0] = rest.trim().split(' ').map(Number);
		if (step === 'M') shape.moveTo(a, b);
		else if (step === 'L') shape.lineTo(a, b);
		else shape.quadraticCurveTo(a, b, c, e);
	}
	shape.closePath();
	return new T.ShapeGeometry(shape, 9);
}

/** What the sky has to know of this moment. */
export interface SkyNow {
	hour: Hour;
	glass: Glass;
	/** The sun's place in px, and how near the last month is, 0 to 1. Null: no sun at all. */
	sun: { x: number; y: number } | null;
	dawn: number;
	/** How far the ring has turned: everything slides by its own depth. */
	pan: number;
	/** How much nearer we are than at the ring, as a logarithm, and how much of the way from it. */
	zoom: number;
	near: number;
	/** How low the ground behind the ring stands in the picture, in px: seen from the ring, and from here. */
	ground: number;
	here: number;
	/** The ring's half width and half depth. */
	rx: number;
	rz: number;
	/** Pixels to a px. */
	density: number;
}

export interface Sky {
	/** Drawn first, with its own flat camera; `among` goes into the islands' scene. */
	scene: THREE.Scene;
	among: THREE.Group[];
	show: (now: SkyNow) => void;
}

/** `disc` is false where the page draws the sun itself; its glow, and the rays of the last month, stay the sky's. */
export function makeSky(T: Three, night: boolean, disc: boolean): Sky {
	const scene = new T.Scene();
	const vectors = (n: number): THREE.Vector3[] => Array.from({ length: n }, () => new T.Vector3());
	const u = {
		uRes: { value: new T.Vector2(1, 1) },
		uSky: { value: vectors(4) },
		uLand: { value: vectors(3) },
		uSunC: { value: new T.Vector3() },
		uGlow: { value: new T.Vector3() },
		uSun: { value: new T.Vector4() },
		uY: { value: new T.Vector3() },
		uX: { value: new T.Vector3() },
		uNight: { value: night ? 1 : 0 },
		uPx: { value: 1 },
		uUnit: { value: 100 },
		uDawn: { value: 0 },
		uDisc: { value: disc ? 1 : 0 }
	};
	const sheet = new T.Mesh(
		new T.PlaneGeometry(2, 2),
		new T.ShaderMaterial({
			vertexShader: VERTEX,
			fragmentShader: FRAGMENT,
			uniforms: u,
			depthTest: false,
			depthWrite: false
		})
	);
	sheet.frustumCulled = false;
	sheet.renderOrder = -10;
	scene.add(sheet);

	const shapes = CLOUDS.map((c) => ({ ...c, face: cut(T, c.head), shade: cut(T, c.belly) }));

	function hang(hung: Hung, i: number, deep: boolean) {
		const shape = shapes[hung.cloud] ?? shapes[0];
		if (!shape) throw new Error('A cloud with no shape.');
		const group = new T.Group();
		const materials = [0, 1, 2].map(
			() => new T.MeshBasicMaterial({ side: T.DoubleSide, fog: false, depthTest: deep, depthWrite: deep })
		);
		const middle = -shape.w / 2;
		const back = new T.Mesh(shape.face, materials[2]);
		back.position.set(middle + 9, -shape.h - 5, 0);
		back.scale.set(0.93, 0.98, 1);
		const face = new T.Mesh(shape.face, materials[0]);
		face.position.set(middle, -shape.h, deep ? 0.3 : 0);
		const belly = new T.Mesh(shape.shade, materials[1]);
		belly.position.set(middle, -shape.h, deep ? 0.6 : 0);
		[back, face, belly].forEach((mesh, layer) => {
			mesh.renderOrder = i * 3 + layer;
			mesh.frustumCulled = false;
			group.add(mesh);
		});
		const paint = (hour: Hour, far: number): void => {
			// a cloud far off takes the colour of the sky it hangs in
			const into = blend(hour.sky[1], hour.sky[2], deep ? 0.6 : hung.high);
			hour.cloud.forEach((c, k) => {
				const [r, g, b] = blend(c, into, far);
				materials[k]?.color.setRGB(r, g, b, T.SRGBColorSpace);
			});
		};
		return { hung, group, back, middle, w: shape.w, paint };
	}
	const inSky = IN_SKY.map((c, i) => hang(c, i, false));
	scene.add(...inSky.map((c) => c.group));
	const among = AMONG.map((c, i) => hang(c, i, true));

	/** Once round and on again from the other side. */
	const loop = (x: number, span: number): number => ((x % span) + span) % span;

	function show(now: SkyNow): void {
		const { hour, glass, pan, zoom, dawn } = now;
		const { w, h, room } = glass;
		hour.sky.forEach((c, i) => u.uSky.value[i]?.set(...c));
		hour.land.forEach((c, i) => u.uLand.value[i]?.set(...c));
		u.uSunC.value.set(...hour.sun);
		u.uGlow.value.set(...hour.glow);
		u.uRes.value.set(w, h);
		u.uPx.value = 1 / now.density;
		u.uDawn.value = dawn;
		if (now.sun) u.uSun.value.set(now.sun.x, now.sun.y, sunRadius(room) * (1 + 0.5 * dawn), 1);
		else u.uSun.value.setW(0);

		/* The land falls away as we come nearer, the far folds slower than the near. */
		const unit = clamp(room.w * 0.24, 84, 170);
		u.uUnit.value = unit;
		const drop = Math.max(0, now.here - now.ground);
		u.uY.value.set(
			now.ground - unit * 0.62 + drop * 0.34,
			now.ground - unit * 0.2 + drop * 0.6,
			now.here + unit * 0.16
		);
		u.uX.value.set(pan * 0.1 + 0.3, pan * 0.24, pan * 0.3);

		const horizon = Math.max(u.uY.value.x, h * 0.5);
		const broad = clamp(w / 700, 0.62, 1.15);
		for (const { hung, group, back, middle, w: width, paint } of inSky) {
			const { near, high } = hung;
			const k = (0.55 + 0.5 * near) * broad * hung.size * 1.5 * (1 + zoom * 0.35 * near);
			const wide = width * k;
			const span = w + wide * 1.6;
			const x = loop(hung.from * span - pan * mix(16, 120, near) * clamp(w / 700, 0.7, 1.3), span) - wide * 0.8;
			group.position.set(
				w / 2 + (x - w / 2) * (1 + zoom * 0.5 * near),
				horizon * high + zoom * 60 * near * (high - 0.3),
				0
			);
			group.scale.set(k, k, 1);
			back.position.x = middle + 9 + 5 * Math.sin(pan * 0.8 + hung.from * 9) * near;
			paint(hour, (1 - near) * 0.5);
		}
		const stay = 1 - soft(now.near / 0.6);
		for (const { hung, group, paint } of among) {
			const span = now.rx * 4.4;
			const k = hung.size * 0.052 * Math.max(0.01, stay);
			group.visible = now.near < 0.6;
			group.position.set(
				loop(hung.from * span - pan * now.rx * 0.5, span) - span / 2,
				mix(-LAND * 0.8, LAND * 0.8, hung.high) + (1 - hung.high) * 0.4,
				-now.rz - LAND * 0.9 - hung.from * 1.5
			);
			group.scale.set(k, -k, 1);
			paint(hour, 0.12);
		}
	}

	return { scene, among: among.map((c) => c.group), show };
}
