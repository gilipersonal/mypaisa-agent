/** A record's key details on its sheet (MA-452, board Web v4 · Key details; decision.md, the pick): the rows the api
 * composes, always in one order, each Not applicable where the record has none. What the section decides at the door:
 * Copy beside the account number, which puts its digits on the clipboard with the spaces put in for reading taken out,
 * and answers "Copied" for a moment; Hide amounts, which hides a `private` row's value behind the system's dots and its
 * Copy and pencil with it (the owner: "Hide Copy too"), and swaps the line under the section that says the number shows in
 * full; and the aside while a row is being corrected. No door's framework but Svelte's runes for Copy's state. */
import { MASK } from '#lib/privacy/mask.ts';
import type { KeyDetail } from '#lib/wealth/records.ts';

/** What the api writes under the section while the record holds an account number (`wealth/key_details.py`). */
export const SHOWN_IN_FULL =
	'The account number shows in full to everyone who can open this record; Hide amounts hides it.';
/** The same line while Hide amounts is on (the board's Privacy on). */
export const HIDDEN_FOOT =
	'Amounts are hidden, and the account number with them. The other details stay: none of them is money.';
/** The same on a pension whose details hold an amount (what it may pay later, a lump sum; MA-471): it is hidden too. */
export const HIDDEN_FOOT_MONEY = 'Amounts are hidden, and the account number with them. The other details stay.';
/** That line whatever the number is called ("The pension number shows in full…"), its name in the first group. */
const SHOWS = /The ([\w ]+) shows in full to everyone who can open this record; Hide amounts hides it\./;
/** Under a hidden account number. */
export const HIDDEN_NOTE = 'hidden while amounts are hidden';
/** How long Copy reads "Copied". */
export const COPIED_MS = 2000;

/** The value Copy puts on the clipboard: the digits as the record keeps them, the reading spaces taken out. */
export function copyValue(value: string): string {
	return value.replace(/\s+/g, '');
}

/** A row's value is hidden: it is private and Hide amounts is on. Its Copy and pencil go with it. */
export function hiddenRow(row: Pick<KeyDetail, 'private'>, privacy: boolean): boolean {
	return privacy && row.private === true;
}

/** The api did not send the value: a viewer gets the system's dots in its place, Hide amounts on or off (MA-499). */
export function withheld(row: Pick<KeyDetail, 'private' | 'value'>): boolean {
	return row.private === true && row.value === MASK;
}

/** The pencil a row shows: its edit, unless the row is hidden. */
export function pencilOf(row: KeyDetail, privacy: boolean): KeyDetail['edit'] {
	return hiddenRow(row, privacy) ? undefined : row.edit;
}

/** Copy shows beside a private value on record (an account number), unless it is hidden or was never sent. */
export function copies(row: KeyDetail, privacy: boolean): boolean {
	return row.private === true && row.blank !== true && !hiddenRow(row, privacy) && !withheld(row);
}

/** Read from opens its kept file when the api names one. */
export function opensFrom(row: KeyDetail): row is KeyDetail & { documentId: string } {
	return row.blank !== true && typeof row.documentId === 'string' && row.documentId !== '';
}

const lowerFirst = (s: string) => `${s.charAt(0).toLowerCase()}${s.slice(1)}`;

/** The section's aside: the api's, or, while a row is open in the editor, which ("correcting the account number"). */
export function detailsAside(
	aside: string,
	rows: readonly KeyDetail[],
	editing: string | undefined,
	privacy: boolean
): string {
	const row = editing === undefined ? undefined : rows.find((r) => pencilOf(r, privacy)?.field === editing);
	return row ? `correcting the ${lowerFirst(row.label)}` : aside;
}

/** The line under the section and its icon: the eye while it speaks of the record's number, else the note's. Under Hide
 * amounts, the number's sentence becomes the one that says it is hidden, by the same name. */
export function detailsFoot(
	foot: string | undefined,
	rows: readonly KeyDetail[],
	privacy: boolean
): { text: string; icon: 'eye' | 'info' } | undefined {
	if (foot === undefined || foot === '') return undefined;
	const name = SHOWS.exec(foot)?.[1];
	const speaks = name !== undefined;
	const hides = privacy && rows.some((r) => r.private === true);
	const hidden = rows.some((r) => r.fig !== undefined) ? HIDDEN_FOOT_MONEY : HIDDEN_FOOT;
	const text = speaks && hides ? foot.replace(SHOWS, hidden.replace('account number', name)) : foot;
	return { text, icon: speaks ? 'eye' : 'info' };
}

export type CopyPhase = 'idle' | 'copied' | 'failed';

/** Copy's own name, by what it last did. */
export function copyLabel(phase: CopyPhase, label: string): string {
	if (phase === 'copied') return `${label} copied`;
	if (phase === 'failed') return `${label} not copied; copy it again`;
	// "Copy the PRAN": a name in capitals keeps them
	return `Copy the ${/^[A-Z]{2}/.test(label) ? label : lowerFirst(label)}`;
}

/** What a screen reader hears once Copy answers. */
export function copySaid(phase: CopyPhase, label: string): string {
	if (phase === 'copied') return `${label} copied`;
	if (phase === 'failed') return `The ${/^[A-Z]{2}/.test(label) ? label : lowerFirst(label)} was not copied`;
	return '';
}

export interface CopyParts {
	/** Puts the text on the clipboard; rejects when the browser refuses. */
	write: (text: string) => Promise<void>;
	/** A timer, so a test runs it at once. */
	later: (run: () => void, ms: number) => unknown;
	cancel: (handle: unknown) => void;
}

/** Copy beside the account number: "Copied" for a moment after the digits reach the clipboard, "Not copied" when the
 * browser refuses, then Copy again. */
export class CopyState {
	phase = $state<CopyPhase>('idle');
	#parts: CopyParts;
	#timer: unknown;

	constructor(parts: CopyParts) {
		this.#parts = parts;
	}

	async copy(value: string): Promise<void> {
		let phase: CopyPhase;
		try {
			await this.#parts.write(copyValue(value));
			phase = 'copied';
		} catch {
			phase = 'failed';
		}
		this.phase = phase;
		if (this.#timer !== undefined) this.#parts.cancel(this.#timer);
		this.#timer = this.#parts.later(() => {
			this.phase = 'idle';
			this.#timer = undefined;
		}, COPIED_MS);
	}

	/** What a screen reader hears once Copy answers. */
	get said(): string {
		return copySaid(this.phase, 'Account number');
	}

	dispose(): void {
		if (this.#timer !== undefined) this.#parts.cancel(this.#timer);
		this.#timer = undefined;
	}
}

/** The browser's clipboard and timers. */
export function browserCopy(): CopyParts {
	return {
		write: async (text) => {
			if (typeof navigator === 'undefined' || !('clipboard' in navigator)) throw new Error('no clipboard');
			await navigator.clipboard.writeText(text);
		},
		later: (run, ms) => setTimeout(run, ms),
		cancel: (handle) => {
			clearTimeout(handle as ReturnType<typeof setTimeout>);
		}
	};
}
