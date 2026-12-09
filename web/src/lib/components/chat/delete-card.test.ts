import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { RowDetail } from '#lib/api/audit.ts';
import { CARD_SCHEMA_VERSION } from '#lib/cards/types.ts';
import type { DeleteBody, DeleteCard as Card } from '#lib/cards/delete.ts';
import { isDeleteCard } from '#lib/cards/delete.ts';
import { TestIDs } from '#lib/test-ids.ts';
import RowDetailCase from '../audit/RowDetailCase.svelte';
import DeleteCard from './DeleteCard.svelte';

/** Removes every match, again and again until none is left. */
function stripAll(s: string, pattern: RegExp, by = ''): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, by);
	}
	return out;
}
const bare = (html: string) => stripAll(stripAll(stripAll(html, /<!--[^>]*-->/g), /<[^>]*>/g, ' '), /\s{2,}/g, ' ');

const OPEN: DeleteBody = {
	mode: 'delete',
	state: 'open',
	over: 'Delete · not done yet',
	tag: 'delete',
	title: 'A loan',
	sub: 'Someone’s · £8,644 owed, 21 of 48 paid',
	goesTitle: 'What goes',
	goes: [
		{ label: 'The loan', value: 'off Debts, Home and every total' },
		{ label: 'Its autopay', value: '£347 on the 20th; Sun 20 Dec leaves What’s due' }
	],
	moves: [
		{
			label: 'Net worth',
			before: '£457,951',
			after: '£466,595',
			sub: '▲ £8,644: the loan stops counting, it is not paid'
		},
		{ label: 'Debt-free', before: '', after: 'Oct 2045', sub: 'as before' }
	],
	kept: 'Its 21 payments and every audit row stay for good.',
	info: 'Added by mistake, as you said.',
	asks: 'Confirm asks you to sign in again: a passkey, or Apple once more',
	check: { change: 'Delete: A loan', asked: 'you, Wed 2 Dec, 10:31', thing: 'the loan' },
	tech: [{ label: 'Tool', value: 'propose_change → delete_record' }]
};

const card = (body: Partial<DeleteBody>): Card => ({
	type: 'delete',
	version: CARD_SCHEMA_VERSION,
	id: 'c1',
	fallback: 'A loan',
	body: { ...OPEN, ...body }
});
const draw = (body: Partial<DeleteBody>, privacy = false) =>
	render(DeleteCard, { props: { card: card(body), privacy, onTap: () => undefined } }).body;

describe('MA-309 AC1: the delete card as g1 draws it', () => {
	it('MA-309 AC1: a delete’s Confirm is the red one, with the bin, and says it asks for the check; a close’s is coral with Edit', () => {
		const html = draw({});
		expect(html).toMatch(/class="mp-btn mp-btn-small dl-alert"[^>]*data-testid="mp\.chat\.delete\.confirm"/);
		expect(bare(html)).toContain('What goes The loan off Debts, Home and every total');
		expect(bare(html)).toContain('What moves Net worth £457,951 becomes £466,595');
		expect(bare(html)).toContain('Confirm asks you to sign in again: a passkey, or Apple once more');
		const { check: _check, ...noCheck } = OPEN;
		const close = render(DeleteCard, {
			props: {
				card: { ...card({}), body: { ...noCheck, mode: 'close', tag: 'close', asks: 'Confirm closes it at once' } },
				onTap: () => undefined
			}
		}).body;
		expect(close).toContain('mp-btn mp-btn-small mp-btn-primary');
		expect(close).not.toContain('dl-alert');
		expect(bare(close)).toContain('Edit');
		const restore = draw({ mode: 'restore', tag: 'restore' });
		expect(restore).not.toContain('dl-alert');
	});

	it('MA-309 AC1: the question, the refusal, working, could not, cancelled and done each draw their own state', () => {
		expect(bare(draw({ state: 'asking', lead: 'Nothing is drafted until you answer.' }))).toMatch(
			/Nothing is drafted until you answer\. .*Paid off: close it .*Added by mistake .*Cancel/
		);
		const refused = bare(
			draw({
				state: 'refused',
				over: 'Not deleted',
				lead: 'The loan stays on every page, as it was.',
				refusal: { admin: 'The admin', show: { label: 'Show the loan', page: 'debts/x' } }
			})
		);
		expect(refused).toContain('Tell The admin');
		expect(refused).toContain('Show the loan');
		expect(refused).not.toContain('Confirm');
		expect(bare(draw({ state: 'working', lead: 'Working out what moves, with the engine…' }))).toContain(
			'Working out what moves'
		);
		expect(bare(draw({ state: 'failed', lead: 'The engine didn’t answer.' }))).toContain('Try again');
		expect(bare(draw({ state: 'cancelled' }))).toContain('Cancelled · nothing was deleted');
		const done = bare(
			draw({
				state: 'done',
				over: 'Deleted · not erased',
				at: '2026-12-02T10:31:00Z',
				done: {
					rows: [{ label: 'Status', value: 'deleted, restorable' }],
					foot: 'Deleted · in the audit log',
					restore: 'asks you to sign in again'
				}
			})
		);
		expect(done).toContain('Status deleted, restorable');
		expect(done).toContain('Restore asks you to sign in again');
		const closed = draw({
			mode: 'close',
			state: 'done',
			done: { rows: [], foot: 'Closed · in the audit log', undo: 'until the loan next changes' }
		});
		expect(closed).toContain(TestIDs.chatDeleteUndo);
		expect(bare(draw({ mode: 'close', state: 'undone' }))).toContain('Undone · it counts again');
	});

	it('MA-309 AC1: a card the door cannot read is not drawn as one', () => {
		expect(isDeleteCard(card({}))).toBe(true);
		expect(isDeleteCard({ ...card({}), body: { ...OPEN, state: 'gone' } })).toBe(false);
		expect(isDeleteCard({ ...card({}), body: { ...OPEN, check: { change: 'x', asked: 'y' } } })).toBe(false);
		expect(isDeleteCard({ ...card({}), body: { ...OPEN, moves: [{ label: 'x', before: 1 }] } })).toBe(false);
		expect(isDeleteCard({ ...card({}), type: 'confirm' })).toBe(false);
	});
});

describe('MA-309 AC2: Hide amounts', () => {
	it('MA-309 AC2: Hide amounts masks every amount on the card, and Show amounts is on it', () => {
		const html = bare(draw({}, true));
		expect(html).not.toMatch(/£\s?\d/);
		expect(html).toContain('Show amounts');
		expect(html).toContain('Net worth');
		expect(html).toContain('Oct 2045');
	});
});

describe('MA-309 AC3: Audit offers an admin “Restore it in the chat”', () => {
	const detail: RowDetail = {
		id: 1850,
		heading: 'Record deleted',
		about: 'A loan · Someone',
		fields: [{ field: 'Status', before: 'Open', after: 'Deleted' }],
		facts: [],
		run: { id: 'r-1245', title: 'Run r-1245', line: ['x'] },
		restore: 'restore A loan'
	};

	it('MA-309 AC3: the deleted row has Restore it in the chat, which drafts the restore; never a Restore button', () => {
		const html = render(RowDetailCase, { props: { detail } }).body;
		expect(html).toContain(TestIDs.auditRestore);
		expect(bare(html)).toContain('Restore it in the chat For admins: opens the chat with “restore A loan” drafted');
		const { restore: _restore, ...plain } = detail;
		const member = render(RowDetailCase, { props: { detail: plain } }).body;
		expect(member).not.toContain(TestIDs.auditRestore);
		expect(render(RowDetailCase, { props: { detail, shell: false } }).body).not.toContain(TestIDs.auditRestore);
	});
});
