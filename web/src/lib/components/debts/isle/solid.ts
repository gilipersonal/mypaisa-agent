/** The islands in 3D (MA-496): one renderer, off the page, draws every one of them, and what it drew is copied into the
 * canvas that asked. three.js, the paint and the models are handed in, so nothing here loads them; `plastic.ts` says who
 * is drawn and when. Everything it made is given back by `free`. */
import type * as THREE from 'three';
import type { DebtThingModel, debtThing } from '#lib/world/debts.ts';
import type { makeStuff } from '#lib/world/stuff.ts';
import type { Stuff, Three } from '#lib/world/types.ts';
import type { DebtLook } from '../parts.ts';
import { EYE, FAR, LENS, PITCH, SIDE } from './lens.ts';

export interface Kit {
	three: Three;
	stuff: typeof makeStuff;
	thing: typeof debtThing;
}

/** One picture of one thing. */
export interface Shot extends DebtLook {
	night: boolean;
	/** In the pale shades of its kind, for a card that wears the kind's own colour. */
	pale: boolean;
	/** From its best side; a whole turn is `2 * Math.PI`. */
	turn: number;
	/** 0 today to 1 the last month. */
	hour: number;
	/** It fills the square, for one that stands still. */
	tight: boolean;
}

export interface Solid {
	/** Its model is there already, so that drawing it is a matter of a millisecond or two. */
	has(shot: Shot): boolean;
	draw(into: HTMLCanvasElement, shot: Shot): void;
	free(): void;
}

interface Made extends DebtThingModel {
	hold: THREE.Group;
	/** The smallest square round it at its own side, in thousandths of the picture: [left, top, side]. */
	square?: readonly [number, number, number];
}
/** One light by day, another by night, each with its own paint and the models in it. */
interface Room {
	stuff: Stuff;
	scene: THREE.Scene;
	sun: THREE.DirectionalLight;
	sky: THREE.HemisphereLight;
	fill: THREE.DirectionalLight;
	made: Map<string, Made>;
	on: Made | null;
	hour: number;
}

/** The largest picture that is ever drawn at once, in px. */
const MOST = 1600;
/** Small ones are drawn larger and copied down, so that a crane or a window's bar stays a clean line. */
const finer = (px: number): number => (px <= 200 ? 3 : px <= 420 ? 2 : px <= 640 ? 1.5 : 1);
const nameOf = ({ what, tone, nth, pale }: Shot): string => `${what} ${tone} ${String(nth)}${pale ? ' pale' : ''}`;

export function openSolid({ three: T, stuff, thing }: Kit, lost: () => void): Solid {
	const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
	renderer.setPixelRatio(1);
	renderer.setClearColor(0x000000, 0);
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = T.PCFShadowMap;
	renderer.setScissorTest(true);
	const paper = renderer.domElement;
	let side = 0;
	let gone = false;
	paper.addEventListener('webglcontextlost', (e) => {
		e.preventDefault();
		if (!gone) lost();
	});

	const camera = new T.PerspectiveCamera(LENS, 1, FAR - 9, FAR + 9);
	camera.position.set(0, EYE + Math.sin(PITCH) * FAR, Math.cos(PITCH) * FAR);
	camera.lookAt(0, EYE, 0);
	camera.updateMatrixWorld(true);

	const rooms = new Map<boolean, Room>();
	function roomOf(night: boolean): Room {
		const there = rooms.get(night);
		if (there) return there;
		const scene = new T.Scene();
		const sun = new T.DirectionalLight(0xffffff, 1);
		sun.castShadow = true;
		sun.shadow.mapSize.set(1024, 1024);
		sun.shadow.radius = 3;
		sun.shadow.normalBias = 0.025;
		sun.shadow.bias = -0.0006;
		const seen = sun.shadow.camera;
		const reach = 5.1;
		seen.left = seen.bottom = -reach;
		seen.right = seen.top = reach;
		seen.near = 4;
		seen.far = 28;
		sun.target.position.set(0, 0.6, 0);
		const sky = new T.HemisphereLight(0xffffff, 0xffffff, 1);
		const fill = new T.DirectionalLight(0xffffff, 1);
		fill.position.set(-7, 2.4, 5);
		scene.add(sun, sun.target, sky, fill);
		const room: Room = { stuff: stuff(T, night), scene, sun, sky, fill, made: new Map(), on: null, hour: -1 };
		rooms.set(night, room);
		return room;
	}

	/** One sun, low at the right as in the paper: high and clear today, lower and gold at the end. Blue comes back from
	 * the left, and the paper's own warmth from below. */
	function light({ sun, sky, fill }: Room, night: boolean, hour: number): void {
		const towards = (light: string, late: string, much: number) => new T.Color(light).lerp(new T.Color(late), much);
		const round = 0.86 + hour * 0.36;
		const up = (night ? 0.72 : 0.74) - hour * 0.36;
		sun.position
			.set(Math.sin(round) * Math.cos(up), Math.sin(up), Math.cos(round) * Math.cos(up))
			.multiplyScalar(15)
			.add(sun.target.position);
		sun.color.copy(night ? towards('#D3DCFF', '#FFDDB8', hour * 0.45) : towards('#FFF0D8', '#FFB873', hour * 0.85));
		sun.intensity = night ? 2.5 : 3.1 + hour * 1.5;
		sky.color.copy(night ? towards('#A9B7EE', '#A596E0', hour) : towards('#D6E1FF', '#D9C6F2', hour));
		sky.groundColor.copy(night ? towards('#5A5C9C', '#5A4478', hour) : towards('#EFC0A8', '#F3A98E', hour));
		sky.intensity = night ? 2.25 : 1.75 + hour * 0.1;
		fill.color.set(night ? '#5B78E8' : '#86A6FF');
		fill.intensity = night ? 0.7 : 0.75;
	}

	function madeOf(shot: Shot): Made {
		const room = roomOf(shot.night);
		const name = nameOf(shot);
		const there = room.made.get(name);
		if (there) return there;
		const model = thing(room.stuff, shot);
		const hold = new T.Group();
		hold.add(model.node);
		hold.visible = false;
		room.scene.add(hold);
		const made: Made = { ...model, hold };
		room.made.set(name, made);
		return made;
	}

	/** Every corner of it as it is seen from its own side: a still one fills its square, whatever its shape. */
	function squareOf(made: Made): readonly [number, number, number] {
		camera.clearViewOffset();
		made.hold.updateMatrixWorld(true);
		const at = new T.Vector3();
		const [low, high] = [new T.Vector2(9, 9), new T.Vector2(-9, -9)];
		made.hold.traverse((one) => {
			if (!(one instanceof T.Mesh)) return;
			const mesh = one as THREE.Mesh;
			const corners = mesh.geometry.getAttribute('position');
			for (let i = 0; i < corners.count; i += 2) {
				at.fromBufferAttribute(corners, i).applyMatrix4(mesh.matrixWorld).project(camera);
				low.set(Math.min(low.x, at.x), Math.min(low.y, at.y));
				high.set(Math.max(high.x, at.x), Math.max(high.y, at.y));
			}
		});
		const wide = Math.max(high.x - low.x, high.y - low.y) * 1.035;
		const [x, y] = [(low.x + high.x) / 2, (low.y + high.y) / 2];
		return [(x - wide / 2 + 1) * 500, (1 - y - wide / 2) * 500, wide * 500];
	}

	return {
		has: (shot) => rooms.get(shot.night)?.made.has(nameOf(shot)) ?? false,
		draw(into, shot) {
			const made = madeOf(shot);
			const room = roomOf(shot.night);
			if (room.on !== made) {
				if (room.on) room.on.hold.visible = false;
				made.hold.visible = true;
				room.on = made;
			}
			const hour = Math.round(shot.hour * 200) / 200;
			if (hour !== room.hour) {
				light(room, shot.night, hour);
				room.hour = hour;
			}
			made.hold.rotation.y = SIDE[shot.what] + shot.turn;
			if (shot.tight) {
				const [x, y, wide] = (made.square ??= squareOf(made));
				camera.setViewOffset(1000, 1000, x, y, wide, wide);
			} else camera.clearViewOffset();

			const px = into.width;
			const drawn = Math.min(MOST, Math.round(px * finer(px)));
			if (drawn > side) {
				side = Math.min(MOST, Math.ceil(drawn / 128) * 128);
				renderer.setSize(side, side, false);
			}
			renderer.setViewport(0, 0, drawn, drawn);
			renderer.setScissor(0, 0, drawn, drawn);
			renderer.render(room.scene, camera);
			if (renderer.getContext().isContextLost()) throw new Error('The graphics were lost.');
			const pen = into.getContext('2d');
			if (!pen) throw new Error('This browser has no more canvases to give.');
			pen.globalCompositeOperation = 'copy';
			pen.imageSmoothingEnabled = drawn !== px;
			pen.imageSmoothingQuality = 'high';
			pen.drawImage(paper, 0, side - drawn, drawn, drawn, 0, 0, px, px);
		},
		free() {
			gone = true;
			for (const { scene, stuff: own, sun, sky, fill } of rooms.values()) {
				scene.traverse((one) => {
					if (one instanceof T.Mesh) (one as THREE.Mesh).geometry.dispose();
				});
				for (const skin of own.skins) skin.dispose();
				for (const lamp of [sun, sky, fill]) lamp.dispose();
			}
			rooms.clear();
			renderer.dispose();
			// a browser allows only so many at once: this one is given back now, not when it is swept
			if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
		}
	};
}
