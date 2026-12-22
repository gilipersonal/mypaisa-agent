/** The files behind a record's figures (MA-463): the sheet gives them to every mark on it, so a payment in the list, in
 * the whole history or under an XIRR opens the picture it was read from. A page with no sheet gives none, and a mark
 * there says "From a file" and opens nothing. */
import { createContext } from 'svelte';
import type { FileRow, RowSource } from '#lib/wealth/records.ts';
import { opensFile } from './open-file.ts';
import type { ViewerFile, ViewerParts } from './viewer.svelte.ts';

export interface KeptFiles {
	/** The record's own name, for With. */
	record: string;
	rows: readonly FileRow[];
	parts: ViewerParts;
	/** Opens the file full size, over the page. */
	open: (file: ViewerFile, opener: HTMLElement) => void;
}

const [read, provide] = createContext<() => KeptFiles>();
export const provideKeptFiles = provide;

export function useKeptFiles(): (() => KeptFiles) | undefined {
	try {
		return read();
	} catch {
		return undefined;
	}
}

/** What the viewer needs to open a source's file, with the line the figure `figure` names lit; undefined when the
 * sheet does not list the file, or the reader may not open it. */
export function viewerFileOf(
	kept: KeptFiles | undefined,
	source: RowSource | undefined,
	figure?: string
): ViewerFile | undefined {
	const id = source?.file;
	const row = id === undefined ? undefined : kept?.rows.find((f) => f.id === id);
	return kept && row ? fromRow(kept, row, figure) : undefined;
}

export function fromRow(kept: KeptFiles, row: FileRow, figure?: string): ViewerFile | undefined {
	if (!opensFile(row)) return undefined;
	const mark = figure === undefined ? undefined : row.marks?.find((m) => m.id === figure);
	return {
		id: row.id,
		name: row.name,
		note: row.note,
		record: kept.record,
		...(row.label ? { label: row.label } : {}),
		...(row.gave ? { gave: row.gave } : {}),
		...(mark?.top !== undefined && mark.height !== undefined ? { lit: { top: mark.top, height: mark.height } } : {})
	};
}

/** "picture 3 of 5", for a mark's name read aloud. */
export function fileWords(file: ViewerFile): string {
	const label = file.label ?? file.name;
	return file.label ? `${label.charAt(0).toLowerCase()}${label.slice(1)}` : label;
}
