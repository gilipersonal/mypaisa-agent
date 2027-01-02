/** The turning island in 3D (MA-501, MA-505): the canvas, the light and its shadows, and the camera, for whatever a subject
 * is made of. It draws the moment it is given and keeps no time of its own. Everything made for it is given back when it
 * goes: geometries, materials, shadows and the browser's own graphics. three.js is passed in, never imported. */
import type * as THREE from 'three';
import type { LightRig, Stuff, Three } from '#lib/world/types.ts';
import type { Size } from './camera.ts';
import { Pace } from './pace.ts';
import type { Moment, Painter, Point } from './painter.ts';
import { liftOf, R } from './size.ts';
import type { SolidBody, Subject } from './types.ts';

/** How long the canvas takes to come up over the drawn one, and the day to go over into the night. */
export const FADE_MS = 260;
const DUSK_MS = 300;
/** How far past the island the light and the camera reach. */
const REACH = R * 1.5;

export interface SolidOptions<P extends string> {
	subject: Subject<P>;
	night: boolean;
	/** It is simply there. */
	calm: () => boolean;
	stuff: (T: Three, night: boolean) => Stuff;
	/** The graphics were lost: another has to draw. */
	lost: (why: unknown) => void;
}

interface Built {
	stuff: Stuff;
	scene: THREE.Scene;
	/** What comes up when the chain lets go. */
	isle: THREE.Group;
	body: SolidBody;
	light: LightRig;
	night: boolean;
}

/** A map hangs in a material under one of many names. */
function freeSkin(skin: THREE.Material): void {
	for (const value of Object.values(skin) as unknown[])
		if (typeof value === 'object' && value !== null && 'isTexture' in value) (value as THREE.Texture).dispose();
	skin.dispose();
}

function freeAll(b: Built): void {
	const skins = new Set<THREE.Material>(b.stuff.skins);
	b.scene.traverse((node) => {
		const mesh = node as Partial<THREE.Mesh>;
		mesh.geometry?.dispose();
		for (const skin of mesh.material ? [mesh.material].flat() : []) skins.add(skin);
	});
	for (const skin of skins) freeSkin(skin);
	b.light.sun.shadow.map?.dispose();
	b.light.sun.dispose();
	b.body.free?.();
}

function build<P extends string>(T: Three, o: SolidOptions<P>, night: boolean): Built {
	const { subject } = o;
	const stuff = o.stuff(T, night);
	const body = subject.solid(stuff);
	const scene = new T.Scene();
	const isle = new T.Group();
	isle.add(body.ground, body.still);
	scene.add(isle);
	if (body.fixed) scene.add(body.fixed);
	return { stuff, scene, isle, body, light: stuff.light(scene, REACH), night };
}

/** Throws when 3D cannot start or the subject cannot be built; nothing is left behind then. */
export function openSolid<P extends string>(T: Three, o: SolidOptions<P>): Painter {
	const { subject } = o;
	const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
	renderer.setClearColor(0, 0);
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = T.PCFShadowMap;
	renderer.shadowMap.autoUpdate = false;
	renderer.localClippingEnabled = true;
	const canvas = renderer.domElement;
	canvas.className = 'thr-canvas';
	canvas.setAttribute('aria-hidden', 'true');
	const eye = new T.PerspectiveCamera(20, 1, 1, 120);
	const ray = new T.Raycaster();
	const pace = new Pace();
	/** The light is aimed a little under the middle of the whole, so that its shadows cover all of it. */
	const middle = { x: 0, y: (subject.bounds.top - subject.bounds.depth) / 2 - 0.6, z: 0 };

	let size: Size = { w: 0, h: 0 };
	let last: Moment | null = null;
	let gone = false;
	/** What the shadows were last drawn for: the camera alone moves none of them. */
	let cast = '';

	function give(): void {
		const there = !renderer.getContext().isContextLost();
		renderer.dispose();
		// a context already lost cannot be given back
		if (there) renderer.forceContextLoss();
		canvas.width = canvas.height = 0;
		canvas.remove();
	}
	let b: Built;
	try {
		b = build(T, o, o.night);
	} catch (e) {
		give();
		throw e;
	}
	const lost = (e: Event): void => {
		e.preventDefault();
		if (!gone) o.lost('The graphics were lost.');
	};
	canvas.addEventListener('webglcontextlost', lost);

	function fit(): void {
		renderer.setPixelRatio(pace.ratio(window.devicePixelRatio || 1));
		renderer.setSize(size.w, size.h, false);
	}
	function aim({ look }: Moment): void {
		const [sin, cos] = [Math.sin(look.up), Math.cos(look.up)];
		eye.fov = (2 * Math.atan(size.h / 2 / look.lens) * 180) / Math.PI;
		eye.aspect = size.w / size.h;
		eye.near = Math.max(1, look.far - 15);
		eye.far = look.far + 18;
		eye.position.set(
			look.x + Math.sin(look.side) * cos * look.far,
			look.y + sin * look.far,
			look.z + Math.cos(look.side) * cos * look.far
		);
		eye.rotation.set(-look.up, look.side, 0, 'YXZ');
		eye.setViewOffset(size.w, size.h, size.w / 2 - look.cx, size.h / 2 - look.cy, size.w, size.h);
		eye.updateMatrixWorld(true);
	}
	function render(m: Moment): void {
		const { pose, turns } = m;
		b.isle.position.y = liftOf(pose.free);
		b.body.ground.rotation.y = turns.ground;
		b.body.still.rotation.y = turns.still;
		b.body.move(pose);
		b.light.set(m.hour, middle);
		b.light.sun.shadow.normalBias = 0.022;
		b.light.sun.shadow.bias = -0.0004;
		aim(m);
		const casts = [
			turns.ground,
			turns.still,
			pose.pos,
			pose.free,
			pose.hidden,
			pose.told ?? 1,
			pose.come ?? 1,
			m.hour
		].join();
		renderer.shadowMap.needsUpdate = casts !== cast && pace.shadows;
		cast = casts;
		renderer.render(b.scene, eye);
	}
	/** The picture as it was, over the one in the other light, for as long as that takes to come. */
	function dusk(): void {
		if (!last || !size.w || o.calm()) return;
		const was = document.createElement('canvas');
		was.className = 'thr-canvas thr-was';
		was.setAttribute('aria-hidden', 'true');
		was.width = canvas.width;
		was.height = canvas.height;
		// what a canvas holds may be wiped once it has been shown: it is drawn again, and copied in the same breath
		render(last);
		was.getContext('2d')?.drawImage(canvas, 0, 0);
		canvas.after(was);
		const over = (): void => {
			was.remove();
			was.width = was.height = 0;
		};
		const fade = was.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DUSK_MS, easing: 'linear' });
		fade.finished.then(over, over);
	}

	return {
		kind: 'solid',
		node: canvas,
		sized(to) {
			size = to;
			if (size.w && size.h) fit();
		},
		draw(m) {
			if (!size.w || !size.h) return;
			if (pace.frame(m.gap)) {
				fit();
				b.light.sun.castShadow = pace.shadows;
				cast = '';
			}
			render(m);
			last = m;
		},
		under({ x, y }: Point) {
			if (!size.w || !size.h) return [];
			ray.setFromCamera(new T.Vector2((x / size.w) * 2 - 1, 1 - (y / size.h) * 2), eye);
			const hit = ray.intersectObject(b.scene, true).find((h) => shown(h));
			const chain: unknown[] = [];
			for (let node = hit?.object ?? null; node; node = node.parent) chain.push(node);
			return chain;
		},
		night(on) {
			if (on === b.night) return;
			const next = build(T, o, on);
			dusk();
			freeAll(b);
			b = next;
			b.light.sun.castShadow = pace.shadows;
			cast = '';
		},
		free() {
			if (gone) return;
			gone = true;
			canvas.removeEventListener('webglcontextlost', lost);
			freeAll(b);
			give();
		}
	};
}

/** Nothing it hangs in is put away, and it is not cut off where it was hit. */
function shown(hit: THREE.Intersection): boolean {
	for (let node: THREE.Object3D | null = hit.object; node; node = node.parent) if (!node.visible) return false;
	const { material } = hit.object as Partial<THREE.Mesh>;
	const skins = material ? [material].flat() : [];
	return !skins.some((skin) => (skin.clippingPlanes ?? []).some((p) => p.distanceToPoint(hit.point) < 0));
}
