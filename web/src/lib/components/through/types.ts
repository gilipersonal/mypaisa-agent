/** The turning island (MA-501, MA-505): what stands still on its plot while the ground turns round it, and the ground's rim
 * is a dial of dates. A subject says what it is made of (`SolidBody`, `FlatBody`), where its parts are (`anchor`) and how
 * its dial is cut (`dial`, `stops`); the engine turns it, lights it, looks at it and hands back where everything is. The
 * engine knows places, stops and parts, and never an amount, a date's words or what a loan is. Types only. */
import type { Snippet } from 'svelte';
import type * as THREE from 'three';
import type { Fig } from '#lib/wealth/overview.ts';
import type { Shape } from '#lib/world/flat/pen.ts';
import type { Box, IsleTone, Stuff, Vec3, WorldPad } from '#lib/world/types.ts';

export type { Box, Shape, Stuff, Vec3, WorldPad };

/* ---------- what a subject is ---------- */

/** One date on the rim. A place on the dial is a number, 0 the first; between two it is a fraction. */
export interface Stop {
	id: string;
	/** Its place on the dial. */
	at: number;
	name: string;
	short: string;
	sub?: string;
	/** It has happened. */
	done: boolean;
	/** How high its mark stands on the rim, in the world's units; 1 when left out. A label stands over it. */
	tall?: number;
}

export interface DialSpec {
	/** The last place; the first is 0. */
	last: number;
	/** The place of today's figure, where it opens. */
	now: number;
	/** How far one place turns the ground, in radians. */
	step: number;
	/** Turned by hand, thing and all, and it has no ends (a card). */
	whole?: boolean;
	/** Where a drag settles: on the nearest stop, or on any place. */
	rest: 'stops' | 'places';
	/** The place where the chain lets go and the island comes up; null or left out, it never does. */
	rise?: number | null;
}

/** Where a part is. In the world's units: x to the right, y up, z towards whoever looks; the ground's top is y = 0 and the
 * front of the rim is (0, 0, RING). The lift of a freed island (`liftOf(pose.free)`) is in it already. */
export interface Anchor {
	/** What the camera looks at when it goes near. */
	at: Vec3;
	/** Where a plate's line ends. */
	tip: Vec3;
	/** How much round `at` must be seen, as a radius. */
	r: number;
	/** From which side it is looked at, and from how high, in radians; 0 and 0.24 when left out. */
	yaw?: number;
	up?: number;
	/** False while it is behind, so that no plate points at it. */
	front?: boolean;
}

/** Everything a subject is drawn from, each frame. Never kept: the next frame fills the same one again. */
export interface Pose {
	/** The place on the dial, a little past its ends while a finger pulls it there. */
	pos: number;
	/** How far what stands still leans against the turn, in radians. The host has turned `still` by it already. */
	sway: number;
	/** How free of its chain it is, 0 held to 1 free, even in time: `liftOf(free)` is how high it then rides. */
	free: number;
	/** The one turn it makes as it comes free, in radians. The host has turned both groups by it already. */
	spin: number;
	/** 1 while amounts are hidden: every size is then the same, and there is no line. Between on the way there. */
	hidden: number;
	night: boolean;
	/** How a key is lit: 0 as it is, up to 1 when it is the one picked, down to -1 when another is. A socket glows by
	 * what is over 0, and the rest step back by what is under it. Any key may be asked, a part's or the subject's own. */
	lit: (key: string) => number;
	/** How far it is from what it drew before `Through.redraw` to what it draws now, 0 to 1, eased; 1 at rest. */
	told?: number;
	/** How far it has arrived, 0 to 1, even in time; 1 ever after. A coin drops by it. */
	come?: number;
}

/** What the camera must hold at rest. */
export interface Bounds {
	/** The highest point, over the ground. */
	top: number;
	/** The lowest, as a length under the ground. */
	depth: number;
	/** The widest it goes at the ground, whichever way it is turned; 5 is the island's own edge. */
	r: number;
	/** How wide it is at its lowest. */
	foot: number;
	/** From how high it is looked at, in radians; 0.28 when left out. */
	up?: number;
}

export interface SolidBody {
	/** Stands still and leans: what it is about, and the plot. On a `whole` dial it turns with the ground. */
	still: THREE.Group;
	/** Turns with the dates: the ground, the rim and its marks. A mark of place p stands at the angle p * step. */
	ground: THREE.Group;
	/** Neither turns, nor leans, nor comes up: the ring before the rim, the chain. */
	fixed?: THREE.Group;
	/** Before each frame. The groups themselves are the host's to turn and to lift. */
	move: (pose: Pose) => void;
	/** What it made that hangs in none of the groups. All that does is freed by the host: geometries, materials, maps. */
	free?: () => void;
}

/** A point of the world on the page: px in the host, how many px one unit is there, and how near it is (more is nearer). */
export type Put = (v: Vec3) => { x: number; y: number; k: number; d: number };

export interface FlatBody {
	/** The whole drawing, back to front, in px of the host. `put` is the camera's own, so every height is as true as in 3D;
	 * nothing is turned or lifted for it: that is in the pose. A shape's `data-part` and `data-place` are what
	 * `partOf` and `placeOf` read when it is pressed. Each frame's shapes are laid over the last's, so the same things in
	 * the same order cost least, and a shape that is the very object of the frame before costs nothing. */
	draw: (pose: Pose, put: Put) => Shape[];
}

export interface Subject<P extends string = string> {
	dial: DialSpec;
	/** In their order on the dial. */
	stops: readonly Stop[];
	bounds: Bounds;
	/** The kind's colour, which the drawn one's inks i0 to i4 are mixed from. */
	tone?: IsleTone | 'stone';
	/** The small parts (an empty socket) that a finger finds from a thumb's reach away, when they are in front. */
	small?: readonly P[];
	/** Called once a light: again when it turns night. It may throw; the drawn one then stays. */
	solid: (s: Stuff) => SolidBody;
	flat: (night: boolean) => FlatBody;
	anchor: (part: P, pose: Pose) => Anchor | null;
	/** Which part was pressed. `node` is the mesh, then each thing it hangs in until one answers; on paper, a stand-in with
	 * the shape's `data-` words as its `userData`. So `node.userData.part` says it for both. */
	partOf: (node: unknown) => P | null;
	/** The place a pressed thing stands for (a month's post): the dial goes there, and no part is told. */
	placeOf?: (node: unknown, pose: Pose) => number | null;
	/** Where the sun is, -0.3 the early morning, 0.12 today, 1 the last evening. Left out, the dial's own way. */
	hour?: (place: number) => number;
}

/* ---------- what a page holds ---------- */

export interface ThroughEvents<P extends string = string> {
	/** The place has changed: the place, kept within the dial's ends. */
	move: number;
	/** It has come to rest at a place. */
	stop: number;
	/** A part was pressed, or nothing was. */
	part: P | null;
	/** After each drawn frame: plates are placed here. */
	frame: undefined;
	/** A finger has taken hold of it. */
	grab: undefined;
	/** It is now drawn in 3D, or on paper. */
	kind: 'solid' | 'flat';
}

export interface Through<P extends string = string> {
	/** The place it is at, and the one it is on its way to. */
	readonly here: number;
	readonly to: number;
	/** The part it is near to, or null. */
	readonly close: P | null;
	/** True while it is drawn on paper. */
	readonly flat: boolean;
	/** Where the sun is: see `Subject.hour`. With one stop alone a finger moves it, and lets it go back. */
	readonly hour: number;
	/** Each promise is kept when it has got there, or never will: sent elsewhere, out of sight or freed. 0 ms is at once. */
	go(place: number, ms?: number): Promise<void>;
	/** Follows a finger on the ruler: no spring, no stop. End it with `go`. */
	track(place: number): void;
	near(part: P | null, ms?: number): Promise<void>;
	/** What the page's words and cards cover, in px; the picture composes itself in the rest. */
	fit(pad: Partial<WorldPad>, ms?: number): void;
	/** Where a part, or a place's mark on the rim, is, in px of the host. */
	at(part: P | number): { x: number; y: number; front: boolean };
	/** Where the island's middle is and how wide it is from there, in px. */
	foot(): { x: number; y: number; r: number };
	light(parts: readonly P[] | null): void;
	hide(on: boolean): void;
	night(on: boolean): void;
	/** The subject has changed what it draws (a What if). */
	redraw(ms?: number): void;
	arrive(ms?: number): Promise<void>;
	on<K extends keyof ThroughEvents<P>>(event: K, f: (said: ThroughEvents<P>[K]) => void): () => void;
	free(): void;
}

export interface ThroughOptions {
	host: HTMLElement;
	night: boolean;
	/** Reduce Motion: every move lands at once. It is read each time something moves, so a getter follows the setting. */
	calm: boolean;
	hidden: boolean;
	pad?: Partial<WorldPad>;
	/** The place it opens at; `dial.now` when left out. */
	place?: number;
}

/* ---------- the page's parts ---------- */

/** `Scene.svelte`: the picture's box. It opens the engine, follows its props and frees it. It fills its parent, which is
 * positioned. A new `subject` object is a new picture, built again: a What if changes the one there is and calls `redraw`. */
export interface SceneProps<P extends string = string> {
	subject: Subject<P>;
	/** What a screen reader hears for the picture; the ruler, the plates and the words say the rest. */
	label: string;
	hidden: boolean;
	pad?: Partial<WorldPad>;
	lit?: readonly P[] | null;
	/** The part gone near to, or null; bound, Escape puts it back to null. Left out, the page calls `near` itself. */
	near?: P | null;
	/** Escape, from anywhere on the page, has left what was near. */
	onleave?: () => void;
	/** False: it is simply there. Left out, the first subject arrives, once; one that takes its place is simply there. */
	arrive?: boolean;
	/** The engine, as soon as it is there, and null when it goes. */
	onready: (through: Through<P> | null) => void;
	/** Over the picture, in its own box, so that a finger that starts there still turns it. */
	children?: Snippet;
}

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
export type Hour = 'noon' | 'dawn' | 'gold';

/** `Sky.svelte`: the sky behind, what is given as `children` (the scene) in it, and the near ground before it. It fills its
 * parent, which is positioned. Nothing in it is read out. */
export interface SkyProps {
	/** 0 the first day, 0.4 today, 1 the last. */
	hour: number;
	season: Season;
	/** The season it is turning into, and how far, 0 to 1. Left out, a change of `season` is faded in by itself. */
	next?: Season;
	turned?: number;
	/** How far along the dial, 0 to 1: the clouds go by. */
	along: number;
	/** How high the near ground stands, in px; the ruler lies on it. */
	ground: number;
	/** The words stand beside the picture, on a quiet ground of their own (a laptop), or over it. */
	beside: boolean;
	/** How much of its top lies behind a page's own heading, in px: the sun and the clouds keep below it. */
	lead?: number;
	/** What no star may stand behind, in px. */
	words?: readonly Box[];
	/** What stands on the horizon in place of the far hills, drawn once for each hour's colours. */
	horizon?: Snippet<[HorizonView]>;
	children?: Snippet;
}
/** It is drawn in the sky's own px, from its top left corner, in the hour's colours `var(--far)`, `var(--far-shade)` and
 * `var(--shore)`. The near ground's highest point is `height - ground`; its ends lie `sag` lower, so the shore goes to there. */
export interface HorizonView {
	hour: Hour;
	width: number;
	height: number;
	ground: number;
	/** How far the edge of the near ground falls away at its ends, in px. */
	sag: number;
}

export interface RulerMark {
	/** Its place on the dial. */
	at: number;
	/** Written under it; a mark with no words is a mark alone. */
	short?: string;
	sub?: string;
	done: boolean;
	/** Whose words win where two would touch; 1 when left out. */
	weight?: number;
}
/** `Ruler.svelte`: the slider along the edge of the near ground. It fills its parent, which is positioned. */
export interface RulerProps {
	/** The last place. */
	max: number;
	at: number;
	/** Where "Today" stands: on `scale` where there is one, else a place. */
	today: number;
	marks: readonly RulerMark[];
	label: string;
	valuetext: (place: number) => string;
	/** How far Page Up and Page Down go: 12 for months; 4 when left out. */
	jump?: number;
	/** `ms` of 0 while it is dragged (`track`), else how long the way there takes (`go`). */
	onmove: (place: number, ms: number) => void;
	/** Where each place 0 to `max` lies along the line, rising, where they are not evenly apart (days). */
	scale?: readonly number[];
	/** The ends of the line, where it goes beyond its places. On `scale` where there is one. */
	from?: number;
	to?: number;
	/** Money in and out on the way, small marks on `scale` where there is one. */
	flows?: readonly { at: number; out?: boolean }[];
	/** What has gone is not known: its line is dotted too. */
	blank?: boolean;
	/** The room kept at each end, in px. */
	pad?: number;
	/** Small words under the short ones, and the payments: there is room for them (a laptop). */
	roomy?: boolean;
}

export interface ShareSide {
	label: string;
	/** In place of `label` where there is little room. */
	short?: string;
	fig?: Fig;
	text?: string;
}
/** `ShareBar.svelte`: in the ruler's place where there is one date, how much of a whole this is. */
export interface ShareBarProps {
	/** 0 to 1; left out (a viewer's copy), or with amounts hidden, there is no part drawn. */
	part?: number;
	mine: ShareSide;
	rest: ShareSide;
	pad?: number;
}

/** `Reel.svelte`: the large figure. A digit is a reel that turns to the next; with amounts hidden it is the mask. */
export interface ReelProps {
	fig?: Fig;
	/** In place of a figure: "The keys", "4.1%". Digits in it turn too. */
	text?: string;
	/** No turning: it is simply there. */
	still?: boolean;
	/** The picture has come to rest: what stands there is read out, once. */
	rested?: boolean;
	/** False: another line of the page reads it out. */
	live?: boolean;
}

/** One label on the picture, its line ending at the part it names. */
export interface PartPlate<P extends string = string> {
	id: string;
	/** A part, or a place on the rim. */
	part: P | number;
	text?: string;
	fig?: Fig;
	sub?: string;
	/** Which side of the part it stands on; the left when left out. */
	side?: 'left' | 'right';
	/** Without room there, over its part sooner than across the picture on the other side. */
	above?: boolean;
	/** In place of what it says, for a screen reader. */
	say?: string;
	/** A press; left out, it is words alone. */
	go?: () => void;
}
/** `Plates.svelte`: the labels, over the scene. It fills its parent, which is positioned. */
export interface PlatesProps<P extends string = string> {
	items: readonly PartPlate<P>[];
	through: Through<P> | null;
	/** What lies over the picture already, in px: no label lies on it. */
	keep?: () => readonly Box[];
	hide?: boolean;
}

/* ---------- for the two components that are given `P` ---------- */

/** The linter takes a component's own `P` for the default of these types, so they have names with none. */
export type SubjectOf<P extends string> = Subject<P>;
export type ThroughOf<P extends string> = Through<P>;
export type ScenePropsOf<P extends string> = SceneProps<P>;
export type PlatesPropsOf<P extends string> = PlatesProps<P>;
export type PartPlateOf<P extends string> = PartPlate<P>;
