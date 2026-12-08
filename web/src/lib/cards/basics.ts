/** The chat basics' two cards (MA-35, picked b1; board Web v4 · Chat basics): Help, every command a row grouped by who
 * may use it, each row a button that runs it; and the notice, a short card saying what a command did at once (pause,
 * resume, Hide amounts) or why it did nothing (a member's pause refused, a pause that did not go through), with its
 * buttons and the audit line under it. Shared by both doors: no framework, no Intl. MA-174 owns the card schema and may
 * rename a field; MA-352 carries any such change. */
import type { CardEnvelope } from './types.ts';

/** The icons a row or a line may draw; each door maps a name to its own glyph. */
export const BASICS_ICONS = [
	'help',
	'chart',
	'calendar',
	'flask',
	'eye-off',
	'eye',
	'sliders',
	'bell-off',
	'plus',
	'pencil',
	'file',
	'pause',
	'play',
	'users',
	'user',
	'message',
	'lifebuoy',
	'lock',
	'alert',
	'clock',
	'check',
	'trending',
	'rotate',
	'history',
	'bell',
	'clipboard'
] as const;
export type BasicsIcon = (typeof BASICS_ICONS)[number];

/** One command on the Help card. A tap sends `run`, as if typed ("What's our net worth?", "/pause"), or `chat.<what>`
 * when it is the door's own (`chat.file` opens the file picker). */
export interface HelpRow {
	id: string;
	label: string;
	/** A quiet line under the label: "the next 30 days". */
	note?: string;
	/** The command as typed, drawn at the right: "/pause". */
	command?: string;
	icon: BasicsIcon;
	run: string;
}

export interface HelpGroup {
	/** "Ask · everyone", "The owner". */
	head: string;
	rows: HelpRow[];
}

export interface HelpBody {
	over: string;
	title: string;
	text: string;
	/** In the order drawn: the first column's groups, then the second's. */
	groups: HelpGroup[];
	/** For a member who is not an admin: who does the rest. */
	others?: string;
	foot: string;
}

/** A button on a notice. A tap sends `basics.<id>`. */
export interface NoticeAction {
	id: string;
	label: string;
	icon?: BasicsIcon;
	/** Drawn as a plain text button beside the tinted ones (b1: "Quiet hours for me"). */
	plain?: boolean;
}

export interface NoticeBody {
	/** "Paused · at once", "Not paused". */
	over: string;
	/** The over line's glyph, in the accent, or the warning's for a refusal or a failure. */
	icon: BasicsIcon;
	title: string;
	/** Plain words under the title. */
	text?: string;
	/** Ruled lines, each with its glyph: what stopped, what still works, who is told. */
	lines?: { icon: BasicsIcon; text: string }[];
	actions?: NoticeAction[];
	/** The audit line under the card: "Audit · Paused · Akash · Wed 2 Dec 21:10". */
	audit?: string;
	/** Drawn as the agent's plain words with its buttons under them, not as a card (b1: a member's resume refused). */
	bare?: boolean;
}

export type HelpCard = CardEnvelope<'help', HelpBody>;
export type NoticeCard = CardEnvelope<'notice', NoticeBody>;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isString = (v: unknown): v is string => typeof v === 'string';
const optional = (v: unknown, test: (x: unknown) => boolean) => v === undefined || test(v);
const isIcon = (v: unknown) => BASICS_ICONS.includes(v as BasicsIcon);
const listOf = (test: (x: unknown) => boolean) => (v: unknown) => Array.isArray(v) && v.every(test);

const isRow = (v: unknown) =>
	isObject(v) &&
	isString(v.id) &&
	isString(v.label) &&
	isString(v.run) &&
	isIcon(v.icon) &&
	optional(v.note, isString) &&
	optional(v.command, isString);
const isGroup = (v: unknown) => isObject(v) && isString(v.head) && listOf(isRow)(v.rows);

export function isHelpCard(card: CardEnvelope): card is HelpCard {
	const b = card.body;
	return (
		card.type === 'help' &&
		isObject(b) &&
		isString(b.over) &&
		isString(b.title) &&
		isString(b.text) &&
		isString(b.foot) &&
		listOf(isGroup)(b.groups) &&
		optional(b.others, isString)
	);
}

const isAction = (v: unknown) =>
	isObject(v) &&
	isString(v.id) &&
	isString(v.label) &&
	optional(v.icon, isIcon) &&
	optional(v.plain, (x) => typeof x === 'boolean');
const isLine = (v: unknown) => isObject(v) && isIcon(v.icon) && isString(v.text);

export function isNoticeCard(card: CardEnvelope): card is NoticeCard {
	const b = card.body;
	return (
		card.type === 'notice' &&
		isObject(b) &&
		isString(b.over) &&
		isIcon(b.icon) &&
		isString(b.title) &&
		optional(b.text, isString) &&
		optional(b.lines, listOf(isLine)) &&
		optional(b.actions, listOf(isAction)) &&
		optional(b.audit, isString) &&
		optional(b.bare, (x) => typeof x === 'boolean')
	);
}
