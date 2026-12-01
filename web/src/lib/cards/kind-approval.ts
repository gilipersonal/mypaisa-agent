/** The new-kind approval card (MA-197, MA-254; board Web v4 · Register in the chat 1a, section 6): when a sentence names
 * a kind MyPaisa does not know, the agent proposes one from the templates (`propose_kind`, ARCHITECTURE §4.8). The card
 * shows the kind's lines and its generated checks updating in place: running with a meter and the four groups, passed
 * with each group's count, or failed with each failing case named. Approve is live only once all 24 have passed, and
 * asks for the second check (§4.5, MA-76); the card then edits in place to approved, saying how it was checked. A kind
 * whose checks fail cannot be approved: Change it runs them again. Shared by both doors: no framework, no Intl. MA-174
 * owns the schema and may rename a field; MA-352 carries any such change over. */
import type { TechRow } from './draft.ts';
import type { CardEnvelope } from './types.ts';

/** A group of generated cases: phrasings, the four currencies, dates in several forms, a missing field (§21.5). */
export interface CheckGroup {
	name: string;
	total: number;
	run: number;
	passed: number;
}

/** A failing case: the words it was tried with, what the draft did and what it should have done. */
export interface CheckFail {
	group: string;
	words: string;
	did: string;
}

export interface KindChecks {
	state: 'running' | 'passed' | 'failed';
	groups: CheckGroup[];
	fails: CheckFail[];
	/** ISO 8601, when the last case ran. */
	at?: string;
}

export interface KindBody {
	over: string;
	title: string;
	/** What approving means: "A kind is data: …". */
	about: string;
	lines: { label: string; value: string }[];
	checks: KindChecks;
	state: 'open' | 'approved' | 'rejected';
	/** What the second check names: the change, and who asked for it when. */
	change: string;
	asked: string;
	/** How the second check was answered: "your passkey, Face ID". */
	checked_with?: string;
	/** A line once approved: what can be done now. */
	note?: string;
	at?: string;
	tech: TechRow[];
}

export type KindCard = CardEnvelope<'kind', KindBody>;

export const totalOf = (c: KindChecks): number => c.groups.reduce((n, g) => n + g.total, 0);
export const runOf = (c: KindChecks): number => c.groups.reduce((n, g) => n + g.run, 0);
export const passedOf = (c: KindChecks): number => c.groups.reduce((n, g) => n + g.passed, 0);

/** Approve is live only when every case has run and passed, and the kind is still to approve. */
export function canApprove(body: KindBody): boolean {
	return body.state === 'open' && body.checks.state === 'passed';
}

/** The checks' heading: "Its checks · 9 of 24 run", "· 24 of 24 passed", "· 3 of 24 failed". */
export function checksTitle(c: KindChecks): string {
	const total = totalOf(c);
	if (c.state === 'running') return `Its checks · ${String(runOf(c))} of ${String(total)} run`;
	if (c.state === 'passed') return `Its checks · ${String(total)} of ${String(total)} passed`;
	return `Its checks · ${String(c.fails.length)} of ${String(total)} failed`;
}

/** Beside the running heading: "all 9 passed so far", or how many failed so far. */
export function soFar(c: KindChecks): string {
	const run = runOf(c);
	const failed = run - passedOf(c);
	return failed === 0 ? `all ${String(run)} passed so far` : `${String(failed)} failed so far`;
}

/** A group's line while running: "8 of 8 passed", "1 of 4 run, passed", "waiting". */
export function groupLine(g: CheckGroup): { state: 'done' | 'run' | 'wait'; text: string } {
	if (g.run === 0) return { state: 'wait', text: 'waiting' };
	const failed = g.run - g.passed;
	const how = failed === 0 ? 'passed' : `${String(failed)} failed`;
	if (g.run < g.total) return { state: 'run', text: `${String(g.run)} of ${String(g.total)} run, ${how}` };
	const done = `${String(g.passed)} of ${String(g.total)} passed`;
	return { state: 'done', text: failed === 0 ? done : `${done}, ${how}` };
}

/** "Phrasings 8 of 8 · Currencies 4 of 4 · …", or, after a failure, "phrasings 8 of 8, currencies 3 of 4, …". */
export function groupCounts(c: KindChecks, sentence = false): string {
	return c.groups
		.map((g) => `${sentence ? g.name.toLowerCase() : g.name} ${String(g.passed)} of ${String(g.total)}`)
		.join(sentence ? ', ' : ' · ');
}

/** The second check in a browser (§4.5, MA-76): the member's passkey first, then Apple (or Google) again, bound to this
 * one change for five minutes. A failed passkey offers it again and Apple instead; a check left five minutes is spent,
 * and Start the check again binds a new one. Neither approves anything, and neither closes the approval card. */
export type CheckStep = 'ask' | 'failed' | 'timedout' | 'passed' | 'closed';
export interface CheckState {
	step: CheckStep;
	/** Passkey attempts made, so a stub that fails once passes the next. */
	tries: number;
	way?: 'passkey' | 'apple';
}
export type CheckEvent = 'passkey' | 'apple' | 'timeout' | 'again' | 'cancel';

export const SECOND_CHECK_MS = 5 * 60 * 1000;

/** One step of the second check. `failFirst`: the stub's first passkey attempt does not pass (`?second=fail`). */
export function stepCheck(s: CheckState, e: CheckEvent, failFirst = false): CheckState {
	if (s.step === 'passed' || s.step === 'closed') return s;
	if (e === 'cancel') return { ...s, step: 'closed' };
	if (e === 'timeout') return s.step === 'ask' || s.step === 'failed' ? { ...s, step: 'timedout' } : s;
	if (e === 'again') return { ...s, step: 'ask' };
	if (s.step === 'timedout') return s; // a spent check answers nothing until it is started again
	if (e === 'apple') return { ...s, step: 'passed', way: 'apple' };
	const tries = s.tries + 1;
	return failFirst && tries === 1 ? { step: 'failed', tries } : { step: 'passed', tries, way: 'passkey' };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isText = (v: unknown): v is string => typeof v === 'string';

function isChecks(v: unknown): v is KindChecks {
	return (
		isObject(v) &&
		(v.state === 'running' || v.state === 'passed' || v.state === 'failed') &&
		Array.isArray(v.groups) &&
		v.groups.every(
			(g) =>
				isObject(g) &&
				isText(g.name) &&
				typeof g.total === 'number' &&
				typeof g.run === 'number' &&
				typeof g.passed === 'number'
		) &&
		Array.isArray(v.fails) &&
		v.fails.every((f) => isObject(f) && isText(f.group) && isText(f.words) && isText(f.did))
	);
}

export function isKindCard(card: CardEnvelope): card is KindCard {
	const b = card.body;
	return (
		card.type === 'kind' &&
		isObject(b) &&
		isText(b.over) &&
		isText(b.title) &&
		isText(b.about) &&
		Array.isArray(b.lines) &&
		b.lines.every((l) => isObject(l) && isText(l.label) && isText(l.value)) &&
		isChecks(b.checks) &&
		(b.state === 'open' || b.state === 'approved' || b.state === 'rejected') &&
		isText(b.change) &&
		isText(b.asked) &&
		Array.isArray(b.tech)
	);
}
