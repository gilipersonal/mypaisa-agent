/** What the frame of a debt's own page (`Debt.svelte`) hands to the picture that stands in it (MA-496): `Repays`, `Level`,
 * `Open`, `Clear` or `Card`, whichever its `draw` asks for. The frame keeps the figures, the pencils, the events, the
 * details and the files; a picture draws what is over the page's own colour and says what its sheet's first lines are.
 *
 * A picture's markup is its scene and its sheet, side by side:
 *
 *     <div class="dl-scene">…the range, the island, its labels…</div>
 *     {@render frame.stand({ label, head, body })}
 *
 * The frame gives the scene its box (`.dl-scene` fills the hero's top `height` px) and puts the sheet where the page has
 * room: a card over the scene's right, a card under it, or on a phone the sheet at the foot of the screen. */
import type { Component, Snippet } from 'svelte';
import type { Height } from '#lib/components/sheets/drag.ts';
import type { CardDraw, DebtDrawn, LoanDraw } from '#lib/wealth/debt-drawn.ts';
import type { RecordSheet } from '#lib/wealth/records.ts';
import type { DebtLook } from '../parts.ts';
import type { Reading } from '../reading.svelte.ts';

export type DrawnSheet = RecordSheet & { drawn: DebtDrawn };

/** A part of the page the frame draws under the picture (on a phone, further down the sheet) unless the picture says it
 * has put it in its card: "One balance on record" and the like are `notes`. */
export type Part = 'stats' | 'events' | 'details' | 'files' | 'notes';

/** The sheet that stands beside the picture. */
export interface StandAs {
	/** What a screen reader calls it. */
	label: string;
	/** Its first line; the record's own when left out. `bits/Head.svelte` draws one from a figure and a note. */
	head?: Snippet;
	/** Right under it: what the picture has to say. The parts in `beside`, and on a phone every other, follow it. */
	body?: Snippet;
	/** The first line was swept: 1 on, -1 back. */
	onswipe?: (by: 1 | -1) => void;
}

/** The frame's own parts, for a picture that places them itself (and names them in `beside`). */
export interface Frame {
	/** The sheet's id prefix: `<uid>-e-<field>` is a figure's pencil. */
	uid: string;
	stand: Snippet<[StandAs]>;
	stats: Snippet;
	events: Snippet;
	details: Snippet;
	files: Snippet;
	notes: Snippet;
	/** The record's own figure, counting up the once. */
	value: Snippet;
	/** The record's chips; its Update button, for an admin alone. */
	chips: Snippet;
	update: Snippet;
	/** Opens the one editor over the page on a figure an admin may correct or add; the focus goes back to `from`. */
	edit: (field: string, from: HTMLElement) => void;
	/** Says it aloud once, where a walk has come to rest. */
	say: (words: string) => void;
}

export interface PictureProps<D = LoanDraw | CardDraw> {
	sheet: DrawnSheet;
	/** Already in its hidden form while amounts are hidden. */
	drawn: DebtDrawn & { draw: D };
	/** What stands for it, in its shade: as it does on Debts. */
	look: DebtLook;
	/** `at` is how many months from today is being read: 0 today, less than 0 what is past. It is kept when the picture is
	 * drawn again. */
	reading: Reading;
	hidden: boolean;
	/** The sheet is a card; false on a phone, where it comes up from the foot of the screen. */
	wide: boolean;
	/** The scene's own box, in px. */
	width: number;
	height: number;
	/** What the card covers of the scene's right, with its gap; 0 where it stands under the scene. */
	side: number;
	/** What a phone's sheet covers of the scene's foot; 0 on a wide page. */
	foot: number;
	/** How high a phone's sheet stands. */
	at: Height;
	frame: Frame;
	/** Sends the phone's sheet to a height: the picture is about to move and must be seen. Nothing on a wide page. */
	onsheet: (to: Height) => void;
	/** The rows of the events and the stats the walker stands at, by id: they are ringed. None: []. */
	onstands: (ids: readonly string[]) => void;
}

/** A picture's file. From its `<script module>` it may say how it wants the page. */
export interface PictureModule {
	default: Component<PictureProps>;
	/** The parts the frame puts in the card, under the picture's own lines, in this order. */
	beside?: readonly Part[];
	/** The parts the picture draws itself, by the frame's snippets or its own; the frame leaves them out. */
	own?: readonly Part[];
	/** The least the scene is high on a wide page, in px; 464 when left out. A taller card makes it taller. */
	tall?: number;
}
