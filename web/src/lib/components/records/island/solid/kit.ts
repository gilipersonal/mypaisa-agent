/** What the 3D island is built with (MA-501): its colours, the solids of the pictures' own bench, and the skins each part
 * wears, so that one can be lit while the rest steps back and a thing can be cut off at a height. three.js comes in with
 * the paint, never imported. */
import type * as THREE from 'three';
import { benchOf, type Bench } from '#lib/pictures/bench.ts';
import { paintsOf } from '#lib/pictures/paints.ts';
import { alone, heapsOf, pouredOut } from '#lib/pictures/solid/things.ts';
import type { Look } from '#lib/pictures/types.ts';
import { PI, TAU } from '#lib/world/shapes.ts';
import type { Builder, Stuff, Vec3 } from '#lib/world/types.ts';
import type { Lamps, Role } from '../keys.ts';
import type { Copy, Plan } from '../plan.ts';
import type { Tale } from '../tale.ts';

export function coloursOf(s: Stuff, tone: Tale['tone']) {
	const c = paintsOf(s, tone);
	return {
		...c,
		roof: c.tone.clone().lerp(c.line, 0.3),
		sand: s.paint('sand'),
		stone: s.paint('stone', 'pale'),
		leaf: s.paint('leaf'),
		red: s.paint('c1'),
		redDeep: s.paint('c1', 'deep'),
		ground: c.pale.clone().lerp(c.lit, 0.16)
	};
}
export type Colours = ReturnType<typeof coloursOf>;

interface Wear {
	role: Role | 'rest';
	own: string | undefined;
	skins: Map<THREE.Material, THREE.Material>;
	dim: number;
}
export interface Dressed {
	role: Role | 'rest';
	/** The id of the stop a coin came with. */
	own?: string;
	/** Cut off where these say. */
	planes?: THREE.Plane[];
	/** Still to come: seen through. */
	clear?: boolean;
}

/** Everything poured through it is seen through, and nothing in it is lit by itself. */
const clearly = (b: Builder): Builder => ({
	...b,
	add: (geometry, o) => b.add(geometry, { ...o, clear: true, glow: false })
});

/** The skins of every part: each part has its own, so that it can step back by itself. */
export class Wardrobe {
	readonly #s: Stuff;
	readonly #wears: Wear[] = [];
	readonly #plain = new Map<Role | 'rest', (node: THREE.Object3D) => void>();

	constructor(s: Stuff) {
		this.#s = s;
	}
	/** Dresses whatever is given it, again and again in the same skins. Uncut parts of one role share theirs. */
	wear(dressed: Dressed): (node: THREE.Object3D) => void {
		if (dressed.own !== undefined || dressed.planes) return this.#made(dressed);
		const there = this.#plain.get(dressed.role) ?? this.#made(dressed);
		this.#plain.set(dressed.role, there);
		return there;
	}
	#made({ role, own, planes }: Dressed): (node: THREE.Object3D) => void {
		const wear: Wear = { role, own, skins: new Map(), dim: 0 };
		this.#wears.push(wear);
		return (node) => {
			node.traverse((one) => {
				if (!(one instanceof this.#s.T.Mesh)) return;
				const mesh = one as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
				const plain = mesh.material;
				let skin = wear.skins.get(plain);
				if (!skin) {
					skin = plain.clone();
					if (planes) {
						skin.clippingPlanes = planes;
						skin.clipShadows = true;
					}
					wear.skins.set(plain, skin);
					this.#tint(skin, wear.dim);
				}
				mesh.material = skin;
				if (role !== 'rest') mesh.userData.part = own ?? role;
			});
		};
	}
	#tint(skin: THREE.Material, dim: number): void {
		const { T, night } = this.#s;
		if (!(skin instanceof T.MeshLambertMaterial) && !(skin instanceof T.MeshBasicMaterial)) return;
		skin.color.setScalar(1 - 0.62 * dim);
		if (skin instanceof T.MeshLambertMaterial)
			skin.emissive.copy(this.#s.paint(night ? 'sand' : 'cream')).multiplyScalar(dim * (night ? 0.16 : 0.4));
	}
	light(lamps: Lamps): void {
		for (const wear of this.#wears) {
			const dim = lamps.dim(wear.role, wear.own);
			if (dim === wear.dim) continue;
			wear.dim = dim;
			for (const skin of wear.skins.values()) this.#tint(skin, dim);
		}
	}
	free(): void {
		for (const { skins } of this.#wears) for (const skin of skins.values()) skin.dispose();
	}
}

export class Yard {
	readonly s: Stuff;
	readonly plan: Plan;
	readonly c: Colours;
	readonly wardrobe: Wardrobe;
	/** Stands still, and turns with the dates. */
	readonly still: THREE.Group;
	readonly ground: THREE.Group;

	constructor(s: Stuff, plan: Plan) {
		this.s = s;
		this.plan = plan;
		this.c = coloursOf(s, plan.tale.tone);
		this.wardrobe = new Wardrobe(s);
		this.still = new s.T.Group();
		this.ground = new s.T.Group();
	}
	group(into: THREE.Object3D, at: Vec3 = [0, 0, 0], turn = 0, scale = 1): THREE.Group {
		const group = new this.s.T.Group();
		group.position.set(...at);
		group.rotation.y = turn;
		group.scale.setScalar(scale);
		into.add(group);
		return group;
	}
	/** What `draw` builds, poured into one node and dressed as one part. */
	build(into: THREE.Object3D, dressed: Dressed, draw: (p: Bench) => void): THREE.Group {
		const heaps = heapsOf(this.s);
		const poured = dressed.clear ? clearly(heaps.poured) : heaps.poured;
		draw(benchOf(this.s, poured, heaps.lit, new this.s.T.Matrix4()));
		const node = pouredOut(this.s, heaps, dressed.own ?? dressed.role);
		this.wardrobe.wear(dressed)(node);
		into.add(node);
		return node;
	}
}

const wordOf = ({ what, look }: Pick<Copy, 'what' | 'look'>): string => `${what} ${Object.values(look).join()}`;

/** One copy of the thing's own picture, drawn anew only when it has another look, and cut off at the heights it is told. */
export class Standing {
	readonly node: THREE.Group;
	readonly #yard: Yard;
	readonly #wear: Record<Role, (node: THREE.Object3D) => void>;
	readonly #under: THREE.Plane;
	readonly #over: THREE.Plane;
	#word = '';
	#role: Role | null = null;

	constructor(yard: Yard, into: THREE.Object3D) {
		const { T } = yard.s;
		this.#yard = yard;
		this.node = yard.group(into);
		this.#under = new T.Plane(new T.Vector3(0, -1, 0), 99);
		this.#over = new T.Plane(new T.Vector3(0, 1, 0), 99);
		const planes = [this.#under, this.#over];
		const wear = (role: Role) => yard.wardrobe.wear({ role, planes });
		this.#wear = {
			whole: wear('whole'),
			own: wear('own'),
			owed: wear('owed'),
			in: wear('in'),
			grew: wear('grew'),
			due: wear('due'),
			gate: wear('gate')
		};
	}
	#draw(what: Copy['what'], look: Look, role: Role): void {
		for (const old of [...this.node.children]) {
			old.traverse((one) => {
				(one as Partial<THREE.Mesh>).geometry?.dispose();
			});
			old.removeFromParent();
		}
		const { node } = alone(this.#yard.s, what, look);
		this.#wear[role](node);
		this.node.add(node);
	}
	/** `foot` is how high its feet stand in the world: a cut is made there, not in its own measure. */
	show(copy: Copy | undefined, foot: number): void {
		this.node.visible = copy !== undefined;
		if (!copy) return;
		const word = wordOf(copy);
		if (word !== this.#word || copy.role !== this.#role) {
			this.#word = word;
			this.#role = copy.role;
			this.#draw(copy.what, copy.look, copy.role);
		}
		this.#under.constant = copy.to === null ? 99 : foot + copy.to;
		this.#over.constant = copy.from === null ? 99 : -(foot + copy.from);
	}
}

/** A stone of a round path: from radius `a` to `b` and between two angles, 0 the front and a quarter turn the right. */
export function wedge(
	{ T }: Stuff,
	[a, b]: readonly [number, number],
	[from, to]: readonly [number, number],
	high: number
): THREE.BufferGeometry {
	const long = to - from;
	const shape = new T.Shape();
	const pieces = Math.max(1, Math.ceil(long / 0.12));
	const corner = (r: number, i: number) =>
		new T.Vector2(Math.sin((long * i) / pieces) * r, -Math.cos((long * i) / pieces) * r);
	const way = Array.from({ length: pieces + 1 }, (_, i) => i);
	shape.setFromPoints([...way.map((i) => corner(b, i)), ...way.reverse().map((i) => corner(a, i))]);
	return new T.ExtrudeGeometry(shape, { depth: high, bevelEnabled: false }).rotateX(-PI / 2).rotateY(from);
}

/** Flagstones laid in rings. */
export function paving(
	yard: Yard,
	p: Bench,
	o: { from: number; to: number; rows: number; y: number; cols: readonly THREE.Color[] }
): void {
	const die = yard.s.dice('flags');
	const deep = (o.to - o.from) / o.rows;
	for (let row = 0; row < o.rows; row++) {
		const r = o.from + deep * row;
		const count = Math.max(6, Math.round(r * 6.2));
		const gap = 0.012 / Math.max(0.5, r);
		const turn = die();
		for (let i = 0; i < count; i++) {
			const col = o.cols[Math.floor(die() * o.cols.length)] ?? yard.c.wash;
			const angles = [((i + turn) / count) * TAU + gap, ((i + 1 + turn) / count) * TAU - gap] as const;
			p.add(wedge(yard.s, [r, r + deep - 0.025], angles, 0.03), { at: [0, o.y, 0], col, rough: 0.01 });
		}
	}
}
