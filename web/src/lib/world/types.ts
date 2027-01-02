/** The turning islands (MA-497, option 3a, picked 29 Dec 2026): what a page hands the 3D world and what it gets back. The
 * same contract holds for the world in three.js (`world.ts`) and for the one drawn flat (`flat.ts`), where there is no 3D.
 * Every length is the api's (`#lib/wealth/isles.ts`); nothing here is an amount. Types only. */
import type * as THREE from 'three';
import type { AssetWhat } from '#lib/wealth/what.ts';

export type IsleTone = 'c1' | 'c2' | 'c3' | 'c4' | 'c5';
/** `stone` is what is owed; the rest are the ground's own. */
export type PaintTone = IsleTone | 'stone' | 'sand' | 'leaf' | 'cream' | 'ink' | 'glass' | 'gold' | 'water';
export type PaintStep = 'dark' | 'deep' | 'base' | 'lit' | 'pale' | 'wash';

/** One record as it stands on its island. */
export interface WorldThing {
	id: string;
	/** What it is, so what stands there (MA-503); left out, the plainest of its island. */
	what?: AssetWhat;
	/** Its country, "GB" or "IN": £ or ₹, brick or plaster. */
	where?: string;
	/** A variation within its type: 'silver'. */
	form?: string;
	/** Its part of the largest on its island, 0 to 1, as an area; 1 for every one while amounts are hidden. */
	part: number;
	/** How much of it rose, or fell, 0 to 1; left out where it is not known. */
	up?: number;
	down?: number;
	/** False for a home still being built. */
	built?: boolean;
	/** How much of its loan is drawn, 0 to 1: its walls are as far up. Left out where that is not known. */
	drawn?: number;
	/** The day it pays: "2028-04-09". */
	pays?: string;
	/** How far through its term it is, 0 to 1. */
	gone?: number;
	/** It cannot be reached yet. */
	locked?: boolean;
}

export type IsleKind = 'property' | 'pensions' | 'investments' | 'deposits' | 'cash';

export interface WorldIsle {
	id: IsleKind;
	tone: IsleTone;
	label: string;
	/** Its area on the one scale from zero that islands and stones share, 0 to 1. */
	part: number;
	/** Largest first. */
	things: WorldThing[];
}

export interface WorldStone {
	id: string;
	/** Its area today on the islands' scale. */
	part: number;
	/** The island it hangs under; left out, it lies on the ground in front. */
	on?: IsleKind;
	/** How many links its chain has; 3 when left out. They stand for nothing. */
	links?: number;
}

export interface WorldPad {
	top: number;
	right: number;
	bottom: number;
	left: number;
}

export interface Box {
	l: number;
	t: number;
	r: number;
	b: number;
}

/** Where a kind's, a thing's or a stone's place is, in px of the host. */
export interface Spot {
	x: number;
	y: number;
	seen: boolean;
	front: boolean;
	box: Box;
	/** The foot of the thing, or the tip of an island's rock. */
	low: { x: number; y: number };
	size: number;
}

export interface MonthPose {
	/** How far along the sun is, 0 (today) to 1 (the last month). */
	at: number;
	/** What is left of each stone, as an area on the same scale. */
	stones: Record<string, number>;
	/** How much higher an island rides, 0 to 1. */
	lift?: Partial<Record<IsleKind, number>>;
}

export interface Pick {
	kind: IsleKind | null;
	record: string | null;
	stone: string | null;
}

/** 0 the ring of islands, 1 one island near, 2 one thing near. */
export type Level = 0 | 1 | 2;

export interface WorldEvents {
	front: IsleKind;
	thing: string;
	pick: Pick;
	level: Level;
	settle: undefined;
	/** After each drawn frame: labels are placed here. */
	frame: undefined;
	ready: undefined;
}

export interface WorldOptions {
	host: HTMLElement;
	isles: WorldIsle[];
	stones: WorldStone[];
	night: boolean;
	/** Reduce Motion: every move is there at once. */
	calm: boolean;
	hidden: boolean;
	/** The day the document is of, "2026-12-02", by which a deposit flies its flag; today in London when left out. */
	today?: string;
	/** False: no sun or moon in the sky. A function: where the page's own stands at `t`, in px of the host. */
	sun?: false | ((t: number) => { x: number; y: number });
	/** False: no arrival. */
	arrive?: boolean;
	pad?: Partial<WorldPad>;
	/** Where it opens. */
	front?: IsleKind;
	level?: Level;
	thing?: string;
}

export interface World {
	readonly front: IsleKind | null;
	readonly level: Level;
	readonly thing: string | null;
	/** True while it is drawn in 3D. */
	readonly real: boolean;
	go(to: IsleKind | 1 | -1, o?: { ms?: number }): void;
	near(to: null | IsleKind | { kind: IsleKind; record: string }): void;
	month(to: MonthPose, ms?: number): void;
	/** Each island as a part of itself, 0 to 1: a member's, or a country's. */
	part(parts: Partial<Record<IsleKind, number>> | null, ms?: number): void;
	/** Which things stay lit; the rest dim. */
	light(keep: ((record: string, kind: IsleKind) => boolean) | null): void;
	hide(on: boolean): void;
	night(on: boolean): void;
	pad(to: Partial<WorldPad>, ms?: number): void;
	at(id: string): Spot | null;
	/** Where the sun stands at `t`, so a slider can lie along its way. */
	arc(t: number): { x: number; y: number };
	/** The things of an island in the order a swipe meets them. */
	order(kind: IsleKind): string[];
	fit(): void;
	free(): void;
	on<K extends keyof WorldEvents>(event: K, f: (said: WorldEvents[K]) => void): void;
}

/* ---------- the models ---------- */

export type Three = typeof THREE;
export type Vec3 = readonly [number, number, number];

export interface PartOptions {
	at?: Vec3;
	turn?: Vec3;
	scale?: number | Vec3;
	col?: THREE.Color;
	/** A second colour the solid turns into towards its top. */
	top?: THREE.Color;
	soft?: boolean;
	/** Lit by itself at night: windows, lamps. */
	glow?: boolean;
	/** Glass or water. */
	clear?: boolean;
	rough?: number;
	sides?: number;
	fine?: number;
}

/** Pours many simple solids into at most three meshes, with their colours in their corners. */
export interface Builder {
	add(geometry: THREE.BufferGeometry, o?: PartOptions): Builder;
	box(w: number, h: number, d: number, o?: PartOptions): Builder;
	drum(foot: number, top: number, h: number, o?: PartOptions): Builder;
	ball(r: number, o?: PartOptions): Builder;
	roof(w: number, h: number, d: number, o?: PartOptions): Builder;
	slab(corners: readonly (readonly [number, number])[], h: number, o?: PartOptions): Builder;
	turned(outline: readonly (readonly [number, number])[], o?: PartOptions): Builder;
	done(name?: string): THREE.Group;
}

export interface LightRig {
	sun: THREE.DirectionalLight;
	sky: THREE.HemisphereLight;
	dir: THREE.Vector3;
	set(hour: number, at?: { x: number; y: number; z: number }): void;
}

/** What everything in the world is made of (`stuff.ts`). */
export interface Stuff {
	T: Three;
	night: boolean;
	paint(tone: PaintTone, step?: PaintStep): THREE.Color;
	/** The same scatter for the same word, so a tree never moves between two visits. */
	dice(word: string): () => number;
	build(): Builder;
	light(scene: THREE.Scene, reach?: number): LightRig;
	/** The materials, freed with the world. */
	skins: THREE.Material[];
}

export interface IsleModel {
	node: THREE.Object3D;
	r: number;
	/** Points under it for chains, the root first. */
	hooks: Vec3[];
	inside(x: number, z: number, margin?: number): boolean;
	edge(angle: number): number;
}

export interface ThingModel {
	/** The middle of its foot. */
	at: Vec3;
	h: number;
	r: number;
	/** Its own node, so that it can be lit; null for one of many poured into one bed. */
	node: THREE.Object3D | null;
}

export interface KindModel {
	node: THREE.Object3D;
	hooks: Vec3[];
	things: Record<string, ThingModel>;
}

/** A kind's island with its records on it, its top covering `Math.PI * r * r`. */
export type KindMaker = (
	s: Stuff,
	/** `hidden`: amounts are hidden, so its picture may say no gain and its order no size (MA-503). `now`: the day the
	 * document is of; today in London when left out. */
	o: { things: WorldThing[]; r: number; tone: IsleTone; seed?: string; hidden?: boolean; now?: string | undefined }
) => KindModel;
