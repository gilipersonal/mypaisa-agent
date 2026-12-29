/** What stands round a debt's picture and where it comes from (MA-496): which section of the sheet each part is, so that
 * nothing the page of before showed, corrected or opened is dropped. No amount is worked out here. */
import type { DebtDrawn, LoanYear } from '#lib/wealth/debt-drawn.ts';
import type { FileRow, History, RecordEdit, RecordSheet, SheetSection } from '#lib/wealth/records.ts';
import { editTitle } from '#lib/components/records/picture/page.ts';
import { endsStat } from '../bits/ends.ts';
import type { DrawnSheet } from './picture.ts';

export { editTitle };

type Of<K extends SheetSection['kind']> = Extract<SheetSection, { kind: K }>;

export interface Note {
	icon: string;
	title?: string;
	text: string;
	warn: boolean;
}

export interface DebtParts {
	stats: Of<'stats'>[];
	events: Of<'events'> | undefined;
	details: Of<'details'> | undefined;
	/** Details that are not on record. */
	missing: Of<'details'>['rows'];
	detailFields: string[];
	files: { title: string; said: string; why: string; rows: FileRow[] } | undefined;
	notes: Note[];
	bars: Of<'bars'>[];
	whatifs: Of<'whatifs'>[];
	/** Every figure that may be corrected or added. */
	edits: RecordEdit[];
}

const count = (n: number, one: string) => `${String(n)} ${one}${n === 1 ? '' : 's'}`;

/** "No files yet. A statement sent in the chat is kept here." as its first sentence and the rest. */
function sentences(text: string): [first: string, rest: string] {
	const at = text.indexOf('. ');
	return at < 0 ? [text, ''] : [text.slice(0, at), text.slice(at + 2)];
}

export function partsOf(sheet: Pick<RecordSheet, 'sections' | 'valueEdit'>): DebtParts {
	const all = <K extends SheetSection['kind']>(kind: K) => sheet.sections.filter((s): s is Of<K> => s.kind === kind);
	const stats = all('stats');
	const details = all('details')[0];
	const files = all('files')[0];
	const [said, why] = sentences(files?.empty ?? 'No files yet');
	return {
		stats,
		// a debt with none has no list of them, and no empty half of the page where it would be
		events: all('events').find((s) => s.rows.length > 0),
		details,
		missing: details?.rows.filter((r) => r.blank === true) ?? [],
		detailFields: details?.rows.flatMap((r) => (r.edit ? [r.edit.field] : [])) ?? [],
		files: files && {
			title: files.title ?? 'Files',
			said: files.rows.length > 0 ? count(files.rows.length, 'file') : said,
			why,
			rows: files.rows
		},
		notes: [
			...all('callout').map((s) => ({
				icon: s.tone === 'warn' ? 'clock' : 'circle-question-mark',
				title: s.title,
				text: s.text,
				warn: s.tone === 'warn'
			})),
			...all('single').map((s) => ({ icon: 'chart-line', title: s.title, text: s.text, warn: false })),
			...stats.flatMap((s) => (s.note ? [{ icon: s.noteIcon ?? 'info', text: s.note, warn: false }] : []))
		],
		bars: all('bars'),
		whatifs: all('whatifs'),
		edits: [
			sheet.valueEdit,
			...stats.flatMap((s) => s.stats.map((x) => x.edit)),
			...(details?.rows ?? []).map((r) => r.edit)
		].filter((e) => e !== undefined)
	};
}

/** What the record's own figure is. One of a loan that is over is not left to pay: it may be the last on a record that
 * was closed. Hidden, neither is told from the other. */
export function noteOf(sheet: Pick<DrawnSheet, 'value' | 'valueNote' | 'drawn'>, hidden: boolean): string {
	const { draw } = sheet.drawn;
	const note = sheet.valueNote ?? '';
	if (draw.kind !== 'loan' || draw.way !== 'clear') return note;
	if (hidden) return 'on its record';
	return Number(sheet.value.amount) === 0 ? note : 'the last figure on record';
}

/** What is said only of a loan that has something left: the interest to come, what its end will free, the payment that is
 * next and a payoff that is planned. */
const TO_COME = new Set(['interest', 'frees', 'next', 'payoff']);

/** The parts as the picture has the loan: one that is paid off speaks of nothing to come, whether the api still does or
 * not, and its end is said as the drawing has it. Whatever may be corrected stays. */
export function toldOf(parts: DebtParts, { draw, end }: Pick<DebtDrawn, 'draw' | 'end'>): DebtParts {
	const over = draw.kind === 'loan' && draw.way === 'clear';
	const stays = (row: { id: string; edit?: RecordEdit | undefined }) =>
		!over || row.edit !== undefined || !TO_COME.has(row.id);
	const rows = parts.events?.rows.filter(stays) ?? [];
	const all = rows.length === parts.events?.rows.length;
	return {
		...parts,
		stats: parts.stats
			.map((s) => ({ ...s, stats: s.stats.filter(stays).map((stat) => endsStat(stat, end)) }))
			.filter((s) => s.stats.length > 0),
		events:
			parts.events && (rows.length > 0 || parts.events.history !== undefined)
				? { ...parts.events, rows, aside: all ? parts.events.aside : count(rows.length, 'event') }
				: undefined
	};
}

const splitOf = (y: LoanYear): History['years'][number]['said'] =>
	y.interest
		? [{ text: ' · ' }, { fig: y.off }, { text: ' off the loan, ' }, { fig: y.interest }, { text: ' interest' }]
		: [];

/** Every payment by year, each year's line also saying what came off the loan and what was interest, where the drawing
 * knows. */
export function splitYears(history: History | undefined, { draw }: Pick<DebtDrawn, 'draw'>): History | undefined {
	if (!history || draw.kind !== 'loan') return history;
	const years = new Map((draw.years ?? []).filter((y) => y.made === y.payments).map((y) => [String(y.year), y]));
	return {
		...history,
		years: history.years.map((y) => {
			const split = years.get(y.label);
			return split ? { ...y, said: [...y.said, ...splitOf(split)] } : y;
		})
	};
}
