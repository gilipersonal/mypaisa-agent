/** What stands in the world (MA-497): the five islands with their records on them, what is owed hanging under them or lying
 * on the ground in front, the light and the sky, and where each of them is at one moment. three.js is handed in and no
 * canvas is needed, so a test builds the whole of it in Node; `world.ts` decides when, and draws it. */
import type * as THREE from 'three';
import { bearing, focalOf, HALF, project, type Glass, type Pose, type Scenery } from './camera.ts';
import { chain, stone } from './land.ts';
import { MAKERS } from './models.ts';
import {
	clamp,
	geo,
	LAND,
	layOf,
	mix,
	ringOf,
	scaleOf,
	soft,
	type Lay,
	type Ring,
	type Scale,
	type Stand
} from './ring.ts';
import { blend, makeSky, skyAt, TOKENS, rgb, type Rgb, type Sky } from './sky.ts';
import { makeStuff } from './stuff.ts';
import { out } from './moves.ts';
import { topsOf, type Top } from './tops.ts';
import type {
	IsleKind,
	KindModel,
	LightRig,
	Stuff,
	Three,
	ThingModel,
	Vec3,
	WorldIsle,
	WorldStone,
	WorldThing
} from './types.ts';

/** How far apart the links of a chain are, and how many it has when nobody says. They stand for nothing. */
const PITCH = 0.3;
const LINKS = 3;
const WHITE: Rgb = [1, 1, 1];
const INK2 = rgb(TOKENS.ink2);

/** What a mesh is part of, for a press that lands on it. */
export interface Tag {
	kind?: number;
	record?: string;
	stone?: string;
	/** Which of the skins it wears when it has its own colours. */
	skin?: number;
}
export const tagOf = (node: THREE.Object3D): Tag => node.userData as Tag;

export interface StageIsle {
	i: number;
	id: IsleKind;
	part: number;
	/** Where it stands; its stones hang in it at their own size. */
	hold: THREE.Group;
	/** The model, drawn at the size it has now. */
	body: THREE.Group;
	things: Record<string, ThingModel>;
	/** Where the pole of a thing's plate ends, for those that have a node of their own. */
	tops: Map<string, Top>;
	/** Its things as a swipe meets them, from left to right as the island turns. */
	order: string[];
	/** The top of what stands on it and the tip of its rock, as modelled at LAND. */
	top: number;
	low: number;
	/** How large it is drawn now, against its model, and where it stands. */
	k: number;
	stand: Stand | null;
}

export interface StageStone {
	id: string;
	/** Its island's place in the ring; null for one on the ground. */
	on: number | null;
	/** How large it is among all of them: 0 the largest. */
	rank: number;
	/** Its width as built, and its height. */
	w: number;
	h: number;
	/** From where it hangs, or where it lies. */
	hold: THREE.Group;
	/** The stone alone: it shrinks here. */
	block: THREE.Group;
	chain: THREE.Object3D | null;
	/** How long its chain is, and the hook it is on. */
	long: number;
	hook: Vec3;
	/** Its place in the row on the ground: to the left below 0, to the right above. */
	slot: number;
	/** How large it is now, against how it was built. */
	k: number;
}

/** One moment. */
export interface Moment {
	glass: Glass;
	lay: Lay;
	ring: Ring;
	/** The ring's angle. */
	turn: number;
	/** The camera now, and where it would be before the ring. */
	pose: Pose;
	rest: Pose;
	stands: readonly Stand[];
	yaws: readonly number[];
	/** 0 before the ring to 1 close to, and 0 to 1 again to one thing. */
	near: number;
	at: number;
	/** How far into the arrival; 1 when it is over. */
	rise: number;
	/** The island the arrival begins with. */
	first: number;
	even: number;
	swing: number;
	/** Along the months, 0 to 1. */
	hour: number;
	sun: { x: number; y: number } | null;
	density: number;
	/** What is left of a stone, and how far it has fallen away. */
	left: (id: string) => number;
	fallen: (id: string) => number;
	/** How pale what a filter left out is, and what it has just let back in. */
	dim: number;
	was: number;
}

export interface StageOptions {
	isles: readonly WorldIsle[];
	stones: readonly WorldStone[];
	hidden: boolean;
	night: boolean;
	/** The day the document is of; today in London when left out. */
	today?: string | undefined;
	/** The world draws the sun's disc itself. */
	disc: boolean;
}

export interface Stage {
	scene: THREE.Scene;
	sky: Sky;
	light: LightRig;
	scale: Scale;
	isles: StageIsle[];
	stones: StageStone[];
	/** The ground, and how far before the ring the loose stones lie. */
	floor: number;
	/** What the camera has to know of it, for this glass. */
	scenery: (glass: Glass, even: number) => Scenery;
	set: (now: Moment) => void;
	/** Which things keep their colours. Answers whether any lost them. */
	keep: (keep: ((record: string, kind: IsleKind) => boolean) | null) => boolean;
	/** Those let back in have their own colours again. */
	kept: () => void;
	free: () => void;
}

/** With amounts hidden the records stand in no order that says which is the largest, each the same size, and nothing is
 * told of what rose or fell. */
export function thingsOf(isle: WorldIsle, hidden: boolean): WorldThing[] {
	if (!hidden) return [...isle.things].sort((a, b) => b.part - a.part);
	return [...isle.things]
		.sort((a, b) => (a.id < b.id ? -1 : 1))
		.map(({ up: _up, down: _down, ...thing }) => ({ ...thing, part: 1 }));
}

/** The five islands built, none of them standing yet, and what they are made of. */
export interface Built {
	night: boolean;
	hidden: boolean;
	stuff: Stuff;
	models: KindModel[];
}

/** Builds the islands one by one, pausing after each: 10 to 30 ms apiece on a laptop, and four or more times that on a slow
 * phone, which would stand still if it had to do them all in one go. */
export function* buildIsles(
	T: Three,
	{ isles, night, hidden, today }: Pick<StageOptions, 'isles' | 'night' | 'hidden' | 'today'>
): Generator<undefined, Built> {
	const stuff = makeStuff(T, night);
	const models: KindModel[] = [];
	for (const kind of isles) {
		const things = thingsOf(kind, hidden);
		models.push(MAKERS[kind.id](stuff, { things, r: LAND, tone: kind.tone, seed: kind.id, hidden, now: today }));
		yield;
	}
	return { night, hidden, stuff, models };
}
function builtNow(T: Three, o: StageOptions): Built {
	const steps = buildIsles(T, o);
	for (;;) {
		const step = steps.next();
		if (step.done) return step.value;
	}
}

export function makeStage(T: Three, o: StageOptions, { stuff, models }: Built = builtNow(T, o)): Stage {
	const { night, hidden } = o;
	const even = hidden ? 1 : 0;
	const scene = new T.Scene();
	const light = stuff.light(scene, 14);
	const fog = new T.Fog(0xffffff, 40, 90);
	scene.fog = fog;
	const sky = makeSky(T, night, o.disc);
	scene.add(...sky.among);
	const scale = scaleOf(
		o.isles.map((k) => k.part),
		o.stones.map((s) => s.part)
	);
	const index = new Map(o.isles.map((k, i) => [k.id, i]));
	const boxOf = (node: THREE.Object3D): THREE.Box3 => new T.Box3().setFromObject(node);

	/* ---------- the islands ---------- */

	const beds: { isle: StageIsle; node: THREE.Object3D; ids: string[] }[] = [];
	const hooks: Vec3[][] = [];
	const isles = o.isles.flatMap((kind, i): StageIsle[] => {
		const model = models[i];
		if (!model) return [];
		const hold = new T.Group();
		const body = new T.Group();
		body.add(model.node);
		hold.add(body);
		scene.add(hold);
		const box = boxOf(model.node);
		const order = Object.entries(model.things)
			.sort(([, a], [, b]) => bearing(a.at) - bearing(b.at))
			.map(([id]) => id);
		hold.traverse((node) => (tagOf(node).kind = i));
		for (const [id, thing] of Object.entries(model.things)) thing.node?.traverse((node) => (tagOf(node).record = id));
		hooks.push(model.hooks);
		const isle: StageIsle = {
			i,
			id: kind.id,
			part: kind.part,
			hold,
			body,
			things: model.things,
			tops: topsOf(T, kind, model.things),
			order,
			top: box.max.y,
			low: box.min.y,
			k: 1,
			stand: null
		};
		const bed = model.node.getObjectByName('bed');
		if (bed) beds.push({ isle, node: bed, ids: order.filter((id) => !model.things[id]?.node) });
		return [isle];
	});
	const landOf = (i: number): number => scale.land(o.isles[i]?.part ?? 0, even);

	/* ---------- what is owed ---------- */

	/** A stone has no underside, since nobody sees it, and the light would shine straight through one that is lifted: its
	 * skins are the same, but it casts its shadow with every side it has. */
	const solid = stuff.skins.map((skin) => {
		const own = skin.clone();
		own.shadowSide = T.DoubleSide;
		return own;
	});
	const byIsle = isles.map((): StageStone[] => []);
	const loose: StageStone[] = [];
	const stones = [...o.stones]
		.sort((a, b) => b.part - a.part)
		.map((owed, rank): StageStone => {
			const on = owed.on === undefined ? null : (index.get(owed.on) ?? null);
			const model = stone(stuff, { w: Math.max(0.12, scale.block(owed.part, 0)), seed: owed.id });
			dress(model.node, solid);
			const block = new T.Group();
			block.add(model.node);
			const hold = new T.Group();
			hold.add(block);
			const s: StageStone = {
				id: owed.id,
				on,
				rank,
				w: model.w,
				h: boxOf(model.node).max.y,
				hold,
				block,
				chain: null,
				long: 0,
				hook: [0, 0, 0],
				slot: 0,
				k: 1
			};
			const under = on === null ? undefined : byIsle[on];
			if (on === null || !under) {
				loose.push(s);
				scene.add(hold);
			} else {
				/* What is owed against something hangs under it, the largest from the root; the rest from its sides. */
				const places = hooks[on] ?? [];
				s.hook = places[Math.min(under.length, places.length - 1)] ?? [0, -LAND, 0];
				const links = chain(stuff, { links: clamp(Math.round(owed.links ?? LINKS), 1, 40), pitch: PITCH });
				s.chain = links.node;
				s.long = links.h;
				model.node.position.y = -s.h;
				hold.add(links.node);
				under.push(s);
				isles[on]?.hold.add(hold);
			}
			hold.traverse((node) => {
				const tag = tagOf(node);
				tag.stone = owed.id;
				if (on !== null) tag.kind = on;
			});
			return s;
		});

	/** Everything hangs clear of the ground, the lowest root and the longest chain included. */
	const floor =
		Math.min(
			-LAND * 1.1,
			...isles.map((isle) => (isle.low * landOf(isle.i)) / LAND),
			...stones.map((s) => {
				if (s.on === null) return 0;
				const high = hidden ? (s.h * LAND * 0.27) / s.w : s.h;
				return (s.hook[1] * landOf(s.on)) / LAND - s.long - high;
			})
		) - 0.3;

	/* The loose ones lie either side of the middle, where the largest hangs low when its island is in front, so that no
	   stone has to stand before another: the largest of them nearest the middle. */
	const first = stones.find((s) => s.rank === 0 && s.on !== null);
	const middle = first ? (hidden ? LAND * 0.27 : first.w) / 2 : 0;
	const rowZ = middle ? middle * 1.32 : 1.5;
	loose.forEach((s, i) => (s.slot = (i % 2 ? -1 : 1) * (Math.floor(i / 2) + 1)));

	/* Shadows fall on the land; the land itself is painted on the sky's sheet. They fade towards the horizon, where the
	   sheet's own hills begin. */
	const ground = new T.Mesh(
		new T.PlaneGeometry(70, 26).rotateX(-Math.PI / 2),
		new T.ShadowMaterial({ color: night ? 0x050a18 : 0x4a2e52, fog: false, transparent: true })
	);
	ground.material.onBeforeCompile = (shader) => {
		const far = 'varying float vFar;\nvoid main() {';
		shader.vertexShader = shader.vertexShader.replace('void main() {', `${far}\n\tvFar = position.z;`);
		shader.fragmentShader = shader.fragmentShader
			.replace('void main() {', far)
			.replace(
				'opacity * ( 1.0 - getShadowMask() )',
				'opacity * smoothstep(-13.0, -2.0, vFar) * ( 1.0 - getShadowMask() )'
			);
	};
	ground.receiveShadow = true;
	ground.renderOrder = -1;
	scene.add(ground);

	/* ---------- what a filter leaves out ---------- */

	/** The skins gone pale: one set for what is left out, one for what has just been let back in, so that both can fade. */
	const pale = [0, 1].map(() =>
		stuff.skins.map((skin) =>
			skin instanceof T.MeshLambertMaterial ? skin.clone() : new T.MeshLambertMaterial({ vertexColors: true })
		)
	);
	const lit: { node: THREE.Object3D; kind: IsleKind; ids: string[]; off: boolean }[] = [
		...isles.flatMap((isle) =>
			Object.entries(isle.things).flatMap(([id, { node }]) =>
				node ? [{ node, kind: isle.id, ids: [id], off: false }] : []
			)
		),
		...beds.map(({ isle, node, ids }) => ({ node, kind: isle.id, ids, off: false }))
	];
	function dress(node: THREE.Object3D, skins: readonly THREE.Material[]): void {
		node.traverse((part) => {
			if (!(part instanceof T.Mesh)) return;
			const mesh = part as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
			const own = (tagOf(mesh).skin ??= Math.max(0, stuff.skins.indexOf(mesh.material)));
			mesh.material = skins[own] ?? mesh.material;
		});
	}
	function keep(says: ((record: string, kind: IsleKind) => boolean) | null): boolean {
		pale.reverse();
		const [out = [], back = []] = pale;
		let any = false;
		for (const one of lit) {
			// a bed goes pale only when nothing in it is wanted: its things are one mesh
			const off = says !== null && !one.ids.some((id) => says(id, one.kind));
			dress(one.node, off ? out : one.off ? back : stuff.skins);
			one.off = off;
			any ||= off;
		}
		return any;
	}
	function kept(): void {
		for (const one of lit) if (!one.off) dress(one.node, stuff.skins);
	}

	/* ---------- one moment ---------- */

	function setStone(s: StageStone, now: Moment): void {
		const left = now.left(s.id);
		const gone = now.fallen(s.id);
		// hidden, one that is there at all is as large as the rest until it goes
		const width = now.even ? scale.block(Math.max(left, gone < 1 ? 1 : 0), now.even) : scale.block(left, 0);
		s.k = width / s.w;
		if (gone > 0 && !now.even) s.k = Math.max(s.k, 0.12 * (1 - gone));
		s.block.scale.setScalar(Math.max(1e-4, s.k * (1 - gone * gone)));
		s.hold.visible = !(gone >= 1 && left <= 0);
		if (!s.chain) return;
		// paid off, its chain lets go and it falls away
		s.block.position.y = -s.long + 0.06 - gone * gone * 5;
		s.chain.scale.set(1 - gone, 1 - 0.8 * gone, 1 - gone);
		s.chain.visible = gone < 0.98;
	}

	function setIsles(now: Moment): void {
		const { swing, near, rise, ring } = now;
		for (const isle of isles) {
			const stand = now.stands[isle.i];
			if (!stand) continue;
			isle.stand = stand;
			isle.k = stand.r / LAND;
			/* They rise into place one after another, the one in front first. */
			const turnOf = ring.closed ? (isle.i - now.first + ring.n) % ring.n : isle.i;
			const risen = out(clamp((rise - turnOf * 0.09) / 0.62, 0, 1));
			isle.hold.position.set(stand.x, stand.y - (1 - risen) * LAND * 1.5, stand.z);
			isle.hold.rotation.set(0, now.yaws[isle.i] ?? stand.yaw, -swing * 0.16 * (1 - near));
			isle.hold.visible = stand.r > 0.02;
			isle.body.scale.setScalar(Math.max(1e-4, isle.k));
			// a stone keeps the one scale, whatever size its island is drawn at
			const grown = stand.scaled > 0.05 ? stand.r / stand.scaled : 1e-4;
			for (const s of byIsle[isle.i] ?? []) {
				setStone(s, now);
				s.hold.position.set(s.hook[0] * isle.k, s.hook[1] * isle.k, s.hook[2] * isle.k);
				s.hold.scale.setScalar(grown);
				s.hold.rotation.set(-swing * 0.1, 0, swing * (0.9 - 0.12 * Math.min(4, s.rank)));
			}
		}
	}

	function setRow(now: Moment): void {
		const { glass, lay, rest, rise } = now;
		const z = lay.rz + rowZ;
		const half = ((glass.room.w * 0.94) / focalOf(glass)) * ((rest.far - z * Math.cos(lay.up)) / 2);
		const from = middle ? middle * 1.06 : -0.5;
		const apart = clamp((half - from) / Math.max(1, Math.ceil(loose.length / 2)), 0.9, 3.4);
		const shown = out(clamp((rise - 0.62) / 0.38, 0, 1));
		for (const s of loose) {
			setStone(s, now);
			const x = Math.sign(s.slot) * (from + (Math.abs(s.slot) - 0.5) * apart);
			s.hold.position.set(rest.x + x, floor - now.fallen(s.id) * 0.4, z);
			s.hold.rotation.y = 0.12 + 0.24 * Math.sin(s.rank * 2.7);
			s.hold.scale.setScalar(Math.max(1e-3, shown));
			s.hold.visible &&= rise > 0.62 && now.near < 0.9;
		}
		ground.position.set(0, floor, lay.rz + 6);
	}

	function setLight(now: Moment, haze: Rgb, dawn: number): void {
		const { lay, pose, near, at } = now;
		/* Far things take a little of the sky's colour. */
		fog.color.setRGB(...haze, T.SRGBColorSpace);
		fog.near = pose.far - mix(1, 2, near);
		fog.far = fog.near + mix(lay.rz * 5.4, 46, near);

		/* The light is one; its shadows are drawn over just what is seen, so that they stay sharp close to. */
		light.set(clamp(now.hour, 0, 1), { x: pose.x * at, y: mix(-2.2, pose.y * at, near), z: pose.z * at });
		const { sun } = light;
		const wide = mix(lay.rx + LAND * 1.1, LAND * 1.7, near);
		const reach = at > 0 ? geo(wide, Math.max(2.4, pose.far * HALF * 2.1), at) : wide;
		const eye = sun.shadow.camera;
		eye.left = eye.bottom = -reach;
		eye.right = eye.top = reach;
		eye.near = 1;
		eye.far = 140;
		eye.updateProjectionMatrix();
		sun.shadow.normalBias = reach * 0.0026;
		sun.shadow.bias = -0.0004;
		if (dawn > 0) {
			/* The last month lies long and golden over everything. */
			sun.color.lerp(new T.Color(night ? '#FFC58A' : '#FFB56B'), dawn * 0.7);
			sun.intensity *= 1 + 0.18 * dawn;
			light.dir.set(light.dir.x * (1 + 0.5 * dawn), light.dir.y * (1 - 0.34 * dawn), light.dir.z).normalize();
			sun.position.copy(sun.target.position).addScaledVector(light.dir, 56);
			light.sky.intensity *= 1 - 0.12 * dawn;
		}
		ground.material.opacity = night ? 0.34 : 0.17;

		const into = blend(haze, night ? INK2 : WHITE, 0.35);
		pale.forEach((skins, i) => {
			const gone = 0.74 * (i ? now.was : now.dim);
			for (const skin of skins) {
				skin.color.setScalar(1 - gone);
				skin.emissive.setRGB(...into, T.SRGBColorSpace).multiplyScalar(gone * 0.9);
			}
		});
	}

	function set(now: Moment): void {
		const { pose, rest, glass, lay } = now;
		setIsles(now);
		setRow(now);
		const hour = skyAt(night, clamp(now.hour, 0, 1));
		const dawn = soft((now.hour - 0.9) / 0.1);
		const behind = { x: 0, y: floor, z: lay.rz - 7 };
		sky.show({
			hour,
			glass,
			sun: now.sun,
			dawn,
			pan: now.turn - pose.yaw * 0.6 * now.at,
			zoom: Math.log(rest.far / pose.far),
			near: now.near,
			ground: project(behind, rest, glass).y,
			here: project(behind, pose, glass).y,
			rx: lay.rx,
			rz: lay.rz,
			density: now.density
		});
		setLight(now, blend(hour.sky[2], hour.sky[3], 0.4), dawn);
		scene.updateMatrixWorld(true);
	}

	function free(): void {
		for (const part of [scene, sky.scene])
			part.traverse((node) => {
				if (!(node instanceof T.Mesh)) return;
				const mesh = node as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
				mesh.geometry.dispose();
				mesh.material.dispose();
			});
		for (const skin of [...pale.flat(), ...stuff.skins, ...solid]) skin.dispose();
		light.sun.dispose();
		light.sky.dispose();
	}

	return {
		scene,
		sky,
		light,
		scale,
		isles,
		stones,
		floor,
		scenery(glass, evenly) {
			const radii = isles.map((isle) => scale.land(isle.part, evenly));
			const ring = ringOf(radii);
			return {
				ring,
				lay: layOf(glass.room, ring.reach),
				glass,
				radii,
				tops: isles.map((isle) => isle.top),
				even: evenly,
				floor,
				row: loose.length ? rowZ : null,
				sun: o.disc
			};
		},
		set,
		keep,
		kept,
		free
	};
}
