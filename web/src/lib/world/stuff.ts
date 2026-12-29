/** What everything in the 3D world is made of (MA-497): the paint, the one way to build a shape, and the one light, so that
 * a house, a lighthouse and a rock look carved from the same block. A shape is many simple solids poured into at most
 * three meshes with their colours in their corners: few draws and no pictures to load. three.js is passed in, never
 * imported here, so nothing loads it before a world is drawn. */
import type * as THREE from 'three';
import type { Builder, LightRig, PaintStep, PaintTone, PartOptions, Stuff, Three } from './types.ts';

interface Tint {
	/** The design token that holds it, where one does; read as the page has it. */
	token?: string;
	/** The same value, for a page without the tokens and for Node. */
	hex: string;
}

/** By day the five kinds, the ink and the glass are the app's own tokens. */
const DAY: Record<PaintTone, Tint> = {
	c1: { token: '--mp-accent', hex: '#C2381F' },
	c2: { token: '--mp-chart-2', hex: '#2453C9' },
	c3: { token: '--mp-chart-3', hex: '#1D7A3E' },
	c4: { token: '--mp-chart-4', hex: '#8A5300' },
	c5: { token: '--mp-chart-5', hex: '#6B3FB8' },
	stone: { hex: '#4A5872' },
	sand: { hex: '#DCC9A6' },
	leaf: { hex: '#4C8C4A' },
	cream: { hex: '#FFF1E2' },
	ink: { token: '--mp-hero', hex: '#13213A' },
	glass: { hex: '#22355A' },
	gold: { hex: '#E0A43A' },
	water: { hex: '#5FB8C9' }
};

/** By night the kinds are the day's a step brighter, not the dark theme's tokens: those are pastels made for a thin mark
 * on navy, and a whole roof in them glares. */
const NIGHT: Record<PaintTone, Tint> = {
	c1: { hex: '#D8492C' },
	c2: { hex: '#3F6FE0' },
	c3: { hex: '#2F9A57' },
	c4: { hex: '#B4761A' },
	c5: { hex: '#8156D2' },
	stone: { hex: '#8D99AE' },
	sand: { hex: '#3A4766' },
	leaf: { hex: '#3F8060' },
	cream: { hex: '#E9DDD6' },
	ink: { hex: '#0C1526' },
	glass: { hex: '#FFD27A' },
	gold: { token: '--mp-chart-4', hex: '#F6BC4F' },
	water: { hex: '#3F8FB0' }
};

/** A tone goes from its darkest to its palest: what it is mixed with, and how much of that. */
const STEPS: Record<PaintStep, readonly [string, number]> = {
	dark: ['#0B1224', 0.42],
	deep: ['#0F1A33', 0.2],
	base: ['#FFFFFF', 0],
	lit: ['#FFE9D2', 0.2],
	pale: ['#FFF4E8', 0.48],
	wash: ['#FFF8F0', 0.74]
};

/** The world's paint as this page's tokens have it. They are read inside an element that names its own theme, because the
 * world may be told it is night a moment before the page is. */
function readPaint(night: boolean): Record<PaintTone, string> {
	const table = night ? NIGHT : DAY;
	const tones = Object.keys(table) as PaintTone[];
	const paint = Object.fromEntries(tones.map((tone) => [tone, table[tone].hex])) as Record<PaintTone, string>;
	if (typeof document === 'undefined') return paint;
	const probe = document.createElement('i');
	probe.className = night ? 't-dark' : 't-light';
	probe.hidden = true;
	document.body.append(probe);
	const style = getComputedStyle(probe);
	for (const tone of tones) {
		const { token } = table[tone];
		const value = token ? style.getPropertyValue(token).trim() : '';
		if (/^#[0-9a-f]{6}$/i.test(value)) paint[tone] = value;
	}
	probe.remove();
	return paint;
}

/** The same scatter for the same word (FNV-1a to start, then murmur's mixing), so a tree never moves between visits. */
export function dice(word: string): () => number {
	let h = 2166136261;
	for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 16777619);
	return () => {
		h = Math.imul(h ^ (h >>> 15), 2246822507);
		h = Math.imul(h ^ (h >>> 13), 3266489909);
		h ^= h >>> 16;
		return (h >>> 0) / 4294967296;
	};
}

const CORNERS = ['position', 'normal', 'color'] as const;

export function makeStuff(three: Three, night: boolean): Stuff {
	const T = three;
	const hexes = readPaint(night);

	const paint = (tone: PaintTone, step: PaintStep = 'base'): THREE.Color => {
		const colour = new T.Color(hexes[tone]);
		const [into, much] = STEPS[step];
		return much ? colour.lerp(new T.Color(into), much) : colour;
	};

	/* In this order: what the light falls on, what is lit by itself, and glass or water. */
	const skins: THREE.Material[] = [
		new T.MeshLambertMaterial({ vertexColors: true }),
		new T.MeshBasicMaterial({ vertexColors: true }),
		new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.72 })
	];

	function build(): Builder {
		const heaps: THREE.BufferGeometry[][] = [[], [], []];
		const cream = paint('cream');

		/** Colours each corner, from `col` at the foot to `top` at the head, each facet a little apart when `rough`. */
		function colour(geometry: THREE.BufferGeometry, o: PartOptions): void {
			geometry.computeBoundingBox();
			const foot = geometry.boundingBox?.min.y ?? 0;
			const tall = (geometry.boundingBox?.max.y ?? 1) - foot || 1;
			const corners = geometry.getAttribute('position');
			const colours = new Float32Array(corners.count * 3);
			const die = dice(`${String(corners.count)}|${(o.at ?? [0, 0, 0]).join()}`);
			const one = new T.Color();
			let shade = 1;
			for (let i = 0; i < corners.count; i++) {
				if (i % 3 === 0 && o.rough) shade = 1 + (die() - 0.5) * 2 * o.rough;
				one.copy(o.col ?? cream);
				if (o.top) one.lerp(o.top, (corners.getY(i) - foot) / tall);
				colours.set([one.r * shade, one.g * shade, one.b * shade], i * 3);
			}
			geometry.setAttribute('color', new T.BufferAttribute(colours, 3));
		}

		const builder: Builder = {
			add(geometry, o = {}) {
				const [kx, ky, kz] = typeof o.scale === 'object' ? o.scale : [o.scale ?? 1, o.scale ?? 1, o.scale ?? 1];
				if (kx * ky * kz < 0) throw new Error('A solid turned inside out: use turn, not a negative scale.');
				const solid = geometry.index ? geometry.toNonIndexed() : geometry.clone();
				if (!o.soft) {
					/* A corner for each facet, so that every facet is flat: the carved look. */
					solid.deleteAttribute('normal');
					solid.computeVertexNormals();
				}
				colour(solid, o);
				const place = new T.Matrix4().compose(
					new T.Vector3(...(o.at ?? [0, 0, 0])),
					new T.Quaternion().setFromEuler(new T.Euler(...(o.turn ?? [0, 0, 0]))),
					new T.Vector3(kx, ky, kz)
				);
				solid.applyMatrix4(place);
				/* A window is lit by itself only at night; by day it is painted like the wall beside it. */
				heaps[o.glow && night ? 1 : o.clear ? 2 : 0]?.push(solid);
				return builder;
			},
			box: (w, h, d, o) => builder.add(new T.BoxGeometry(w, h, d).translate(0, h / 2, 0), o),
			drum: (foot, top, h, o) =>
				builder.add(new T.CylinderGeometry(top, foot, h, o?.sides ?? 12).translate(0, h / 2, 0), o),
			ball: (r, o) => builder.add(new T.IcosahedronGeometry(r, o?.fine ?? 1), o),
			/* Two slopes, `w` wide, the ridge along z. */
			roof(w, h, d, o) {
				const end = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, h)]);
				return builder.add(new T.ExtrudeGeometry(end, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), o);
			},
			/* A flat outline of [x, z] corners, its foot at y = 0 and its top at y = h. */
			slab(corners, h, o) {
				const outline = new T.Shape(corners.map(([x, z]) => new T.Vector2(x, -z)));
				return builder.add(new T.ExtrudeGeometry(outline, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), o);
			},
			/* A turned shape: [radius, height] from its foot to its top. */
			turned: (outline, o) =>
				builder.add(
					new T.LatheGeometry(
						outline.map(([r, y]) => new T.Vector2(r, y)),
						o?.sides ?? 14
					),
					o
				),
			done(name = '') {
				const group = new T.Group();
				group.name = name;
				heaps.forEach((heap, i) => {
					if (!heap.length) return;
					const mesh = new T.Mesh(pour(heap), skins[i]);
					mesh.castShadow = i === 0;
					mesh.receiveShadow = i !== 1;
					group.add(mesh);
					heap.length = 0;
				});
				return group;
			}
		};
		return builder;
	}

	function pour(heap: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
		const corners = heap.reduce((sum, solid) => sum + solid.getAttribute('position').count, 0);
		const all = new T.BufferGeometry();
		for (const name of CORNERS) {
			const values = new Float32Array(corners * 3);
			let at = 0;
			for (const solid of heap) {
				const from = solid.getAttribute(name);
				values.set(from.array, at);
				at += from.count * 3;
			}
			all.setAttribute(name, new T.BufferAttribute(values, 3));
		}
		for (const solid of heap) solid.dispose();
		return all;
	}

	/** The one light; `reach` is half the width it must shade. `set(hour)`: 0 is this morning and 1 the last month, when
	 * everything is paid, so the sun goes over from the upper left to the right and warms on its way. */
	function light(scene: THREE.Scene, reach = 6): LightRig {
		const sun = new T.DirectionalLight(0xffffff, 1);
		const sky = new T.HemisphereLight(0xffffff, 0xffffff, 1);
		const dir = new T.Vector3();
		sun.castShadow = true;
		sun.shadow.mapSize.set(2048, 2048);
		sun.shadow.radius = 5;
		sun.shadow.normalBias = 0.02;
		sun.shadow.bias = -0.0005;
		scene.add(sun, sun.target, sky);
		const rig: LightRig = {
			sun,
			sky,
			dir,
			set(hour, at = { x: 0, y: 0, z: 0 }) {
				const round = -0.62 + hour * 1.15;
				const up = 0.98 - Math.abs(hour - 0.35) * 0.5;
				dir.set(Math.sin(round) * 0.9, up, 0.62).normalize();
				sun.target.position.set(at.x, at.y, at.z);
				sun.position.copy(sun.target.position).addScaledVector(dir, reach * 4);
				sun.color.set(night ? '#B9CBFF' : '#FFF3DF').lerp(new T.Color(night ? '#FFE2B8' : '#FFC98F'), hour * 0.7);
				sun.intensity = night ? 2.2 : 2.5;
				sky.color.set(night ? '#9DB0EA' : '#DCE6FF');
				sky.groundColor.set(night ? '#4A4F86' : '#F0C4A6');
				sky.intensity = night ? 2.3 : 1.9;
				const seen = sun.shadow.camera;
				seen.left = seen.bottom = -reach;
				seen.right = seen.top = reach;
				seen.near = reach;
				seen.far = reach * 7;
				seen.updateProjectionMatrix();
			}
		};
		rig.set(0);
		return rig;
	}

	return { T, night, paint, dice, build, light, skins };
}
