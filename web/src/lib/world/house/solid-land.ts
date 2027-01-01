/** The sky and the ground of the home's 3D picture (MA-504), painted on the graphics card with the hour's own colours. */
import type * as THREE from 'three';
import { clamp, mix } from '../ring.ts';
import { blend, type Rgb } from '../sky.ts';
import type { Moment } from './keeper.ts';
import { quietIn, sunAt, type Glass, type Plan } from './plan.ts';
import { lampOf } from './solid-front.ts';
import { LAND_F, LAND_V, SKY_F, SKY_V } from './solid-glsl.ts';
import type { SolidPen } from './solid-pen.ts';
import { postOf, POST_Z } from './solid-street.ts';

/** What the camera knows of the picture. */
export interface Seen {
	glass: Glass;
	/** Where the horizon is, in px from the top, and how many px a unit is at the house. */
	horizon: number;
	unit: number;
	/** How far the picture has been turned, in px. */
	pan: number;
	/** How large one of the canvas's own pixels is, in css px. */
	pixel: number;
}
export interface Land {
	nodes: THREE.Mesh[];
	draw: (now: Moment, seen: Seen) => void;
}

/** What is as far off as the town is drawn this much larger than the house is at its own distance. */
const TOWN = 1.25;

export function solidLand({ T, c, col, night }: SolidPen, plan: Plan): Land {
	const colour = (by: Rgb = [0, 0, 0]): { value: THREE.Vector3 } => ({ value: new T.Vector3(...by) });
	const number = (value: number): { value: number } => ({ value });
	const uLand = colour();
	const sky = {
		uRes: { value: new T.Vector2(1, 1) },
		uSky: { value: [0, 1, 2, 3].map(() => new T.Vector3()) },
		uTown: colour(),
		uLand,
		uSunC: colour(),
		uGlow: colour(),
		uSun: colour(),
		uHz: number(1),
		uU: number(1),
		uPan: number(0),
		uNight: number(night ? 1 : 0),
		uPx: number(1),
		uLamp: number(1),
		uHour: number(0),
		uQuiet: { value: new T.Vector2() }
	};
	const ground = {
		uNear: colour(),
		uLand,
		uPath: colour(),
		uRoad: colour(),
		uInk: colour(c.ink),
		uLampC: colour(blend(c.gold, c.white, 0.34)),
		uDoor: { value: new T.Vector4(plan.door?.x ?? 0, 0, 0.3, 0) },
		uPost: { value: new T.Vector4(postOf(plan), 0, POST_Z, 0) },
		uWalk: number(plan.door ? 1 : 0)
	};

	/* One triangle larger than the picture, behind everything. */
	const all = new T.BufferGeometry();
	all.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
	const above = new T.Mesh(
		all,
		new T.ShaderMaterial({
			vertexShader: SKY_V,
			fragmentShader: SKY_F,
			uniforms: sky,
			depthTest: false,
			depthWrite: false
		})
	);
	above.frustumCulled = false;
	above.renderOrder = -10;
	const floor = (w: number, h: number): THREE.BufferGeometry => new T.PlaneGeometry(w, h).rotateX(-Math.PI / 2);
	const below = new T.Mesh(
		floor(500, 500),
		new T.ShaderMaterial({ vertexShader: LAND_V, fragmentShader: LAND_F, uniforms: ground })
	);
	below.renderOrder = -5;
	const dim = new T.ShadowMaterial({ color: col(blend(c.ink, c.c5, 0.25)), opacity: night ? 0.42 : 0.24 });
	const shade = new T.Mesh(floor(60, 40), dim);
	shade.position.y = 0.012;
	shade.receiveShadow = true;

	return {
		nodes: [above, below, shade],
		draw(now, { glass, horizon, unit, pan, pixel }) {
			const { hour, along } = now;
			hour.sky.forEach((to, i) => sky.uSky.value[i]?.fromArray(to));
			sky.uTown.value.fromArray(hour.town);
			uLand.value.fromArray(blend(hour.lawn[1], hour.sky[3], night ? 0.1 : 0.22));
			sky.uSunC.value.fromArray(hour.sun);
			sky.uGlow.value.fromArray(hour.glow);
			sky.uRes.value.set(glass.w, glass.h);
			sky.uHz.value = horizon;
			sky.uU.value = unit * TOWN;
			sky.uPan.value = pan + 400;
			sky.uPx.value = pixel;
			sky.uLamp.value = hour.lamp;
			sky.uHour.value = along;
			const { x, y } = quietIn(glass);
			sky.uQuiet.value.set(x, y);
			const r = clamp(glass.w * 0.042, 15, 30);
			const high = mix(night ? 4.1 : 3.1, 1.9, along) * unit * TOWN;
			sky.uSun.value.set(sunAt(glass, r, along) - pan * 0.2, horizon - high, r);
			ground.uNear.value.fromArray(hour.lawn[0]);
			ground.uPath.value.fromArray(hour.path);
			ground.uRoad.value.fromArray(hour.road);
			const lamp = lampOf(now, night);
			const lit = plan.door ? now.arrival.lit({ x: 0, up: 0 }) : 0;
			ground.uDoor.value.w = (night ? 0.5 : 0.42) * lamp * lit;
			ground.uPost.value.w = (night ? 0.42 : 0.34) * lamp;
		}
	};
}
