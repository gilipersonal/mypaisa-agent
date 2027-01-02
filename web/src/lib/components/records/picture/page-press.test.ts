// MA-489 (1a): what an asset's page does once something is pressed, drawn from the backend's own made-up accounts. A pop-up
// is drawn only in a browser, so here one draws what it holds in its place, under its button's words.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { components } from '#lib/api-types.d.ts';
import { sheetSeam } from '#lib/api/wealth-api.ts';
import { CorrectionQueue } from '#lib/components/correct/queue.svelte.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import { TestIDs } from '#lib/test-ids.ts';
import { CorrectionOutbox } from '#lib/wealth/correct-outbox.ts';
import type { Picture } from '#lib/wealth/picture.ts';
import type { RecordSheet } from '#lib/wealth/records.ts';
import { IDS } from '../through/ids.ts';
import PageCases from './page-cases.svelte';

interface Out {
	push: (html: string) => void;
}
type Drawn = (out: Out, props: Record<string, unknown>) => void;
interface Popped {
	label: string;
	children: (out: Out, shut: () => void) => void;
}

const seen = vi.hoisted(() => ({
	/** What the page handed its key details and the pop-up it corrects a figure in. */
	details: undefined as { onEdit: (field: string) => void } | undefined,
	pop: undefined as { title: string; back: () => void } | undefined
}));
vi.mock('#lib/components/lists/Popup.svelte', () => ({
	default: (out: Out, props: Popped) => {
		out.push(`<pop-up name="${props.label}">`);
		props.children(out, () => undefined);
		out.push('</pop-up>');
	}
}));
vi.mock('./Pop.svelte', () => ({
	default: (_: Out, props: { title: string; back: () => void }) => {
		seen.pop = props;
	}
}));
vi.mock('./Details.svelte', async (actual) => {
	const { default: draw } = await actual<{ default: Drawn }>();
	return {
		default: (out: Out, props: Record<string, unknown> & { onEdit: (field: string) => void }) => {
			seen.details = props;
			draw(out, props);
		}
	};
});
beforeEach(() => {
	Object.assign(seen, { details: undefined, pop: undefined });
});

const golden = (file: string): RecordSheet & { picture: Picture } => {
	const path = fileURLToPath(new URL(`../../../../../../backend/tests/golden/${file}.json`, import.meta.url));
	const sheet = sheetSeam(JSON.parse(readFileSync(path, 'utf8')) as components['schemas']['RecordSheet']);
	return { ...sheet, picture: sheet.picture ?? { today: '2026-12-02', rest: [{ text: 'At rest.' }] } };
};
const queueOf = (): CorrectionQueue => {
	const store = new Map<string, string>();
	const net = { online: () => false, addEventListener: () => undefined, removeEventListener: () => undefined };
	const outbox = new CorrectionOutbox({
		getItem: (k) => store.get(k) ?? null,
		setItem: (k, v) => void store.set(k, v),
		removeItem: (k) => void store.delete(k)
	});
	return new CorrectionQueue(outbox, new StubWealthSource(new StubHousehold()), () => undefined, net, 'akash');
};
const page = (sheet: RecordSheet & { picture: Picture }, queue = queueOf(), more: object = {}): string => {
	const { body } = render(PageCases, { props: { sheet, queue, ...more } });
	return body.split(/<!--[^>]*-->/).join('');
};
const count = (html: string, part: string) => html.split(part).length - 1;
/** What a pop-up holds, by its button's words. */
const held = (html: string, name: string) => html.split(`<pop-up name="${name}">`)[1]?.split('</pop-up>')[0] ?? '';
/** The page itself, without what its pop-ups hold. */
const under = (html: string) => html.replace(/<pop-up name="[^"]*">(?:(?!<\/?pop-up)[\s\S])*<\/pop-up>/g, '');

describe('MA-489 1a: an account’s two lists', () => {
	const isa = golden('investments/sheet.isa.GBP');

	it('the button under the payments opens every payment, with its pencils and no second list over it', () => {
		const list = held(page(isa), 'Show all 43 payments');
		expect(list).toContain('Every payment');
		expect(count(list, 'class="hr')).toBe(43);
		expect(count(list, 'aria-label="Correct the amount of the payment')).toBe(43);
		expect(list).not.toMatch(/Show all|<pop-up/);
	});

	it('a figure’s pencil is in one place at a time, and a few payments stand on the page with theirs', () => {
		const html = page(golden('investments/sheet.gia.GBP'));
		expect(html).toMatch(/id="[^"]*-e-event\.\d+\.day"/);
		const ids = [...html.matchAll(/id="([^"]*-e-event[^"]*)"/g)].map((m) => m[1]);
		expect(new Set(ids).size).toBe(ids.length);
	});
});

describe('MA-489 1a: a correction that waits, or was refused, is on the page', () => {
	const bare = golden('assets/asset.akash.savings_account_2.GBP');
	const account = golden('investments/sheet.gia.GBP');
	const paid = account.sections.flatMap((s) => (s.kind === 'ledger' ? (s.payments?.runs ?? []) : []))[0];
	const PAYMENT = paid?.edits?.amount.field ?? '';
	const waiting = (id: string, field: string) => {
		const queue = queueOf();
		const correction = { recordId: id, field, value: '2', seen: '1', id: 'save1' };
		queue.queue(`record:${id}:${field}`, { to: 'record', correction }, 'Lotus Bank', 'the figure');
		return queue;
	};
	const refused = (id: string, field: string) => {
		const queue = queueOf();
		queue.settled = { [`record:${id}:${field}`]: { refused: 'it moved.' } };
		return queue;
	};

	it.each([
		['a record with no detail on record', bare, 'held_with'],
		['a payment, corrected in an account’s list', account, PAYMENT],
		['a record with details', golden('assets/asset.akash.mis_1.GBP'), 'nominee']
	])('%s: once, and for good', (_, sheet, field) => {
		expect(field).not.toBe('');
		const waits = under(page(sheet, waiting(sheet.id, field)));
		expect(count(waits, 'Waiting to send')).toBe(1);
		const no = under(page(sheet, refused(sheet.id, field)));
		expect(count(no, 'Not saved: it moved.')).toBe(1);
		expect(under(page(sheet))).not.toContain(TestIDs.correctWaiting);
	});

	it('and the first of these has no detail on record', () => {
		expect(page(bare)).not.toContain('class="pg-det');
	});
});

describe('MA-489 1a: what a press hands back', () => {
	const sheet = golden('investments/sheet.gia.GBP');

	it('once a correction closes, the focus goes back to the pencil it was opened from', () => {
		const back: string[] = [];
		page(sheet, queueOf(), { editing: 'held_with', onBack: (field: string) => back.push(field) });
		expect(seen.pop?.title).toBe('Correct who it is held with');
		seen.details?.onEdit('held_with');
		seen.pop?.back();
		expect(back).toEqual(['held_with']);
	});

	it('there is no What if to try once amounts are hidden', () => {
		expect(page(sheet)).toContain(TestIDs.pictureTryRange);
		expect(page(sheet, queueOf(), { hidden: true })).not.toContain(TestIDs.pictureTry);
	});

	it('MA-501 R1-f311: a date that an event happened on takes the picture there, and the one in front is the current one', () => {
		const fd = golden('assets/asset.akash.sbi_fd.GBP');
		const events = fd.sections.find((s) => s.kind === 'events')?.rows ?? [];
		const day =
			events.map((r) => / ((?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d+ \w+ \d{4})/.exec(r.title)?.[1]).find(Boolean) ?? '';
		const stop = (label: string, at: number) => ({
			id: `s${String(at)}`,
			mark: 'value' as const,
			name: 'Value',
			label,
			day: at === 0 ? '2026-01-01' : '2026-06-01',
			short: 'Value',
			fig: fd.value,
			text: [{ text: 'That day.' }],
			at
		});
		const time = { shows: 'plain' as const, here: 1, today: 1, stops: [stop(day, 0), stop('Mon 1 Jun 2026', 1)] };
		const html = page({ ...fd, picture: { ...fd.picture, time } });
		expect(day).not.toBe('');
		const rows = (now: string) => [...now.matchAll(new RegExp(`<button[^>]*data-testid="${IDS.event}"[^>]*>`, 'g'))];
		expect(rows(html).map(([row]) => /aria-(pressed|current)/.test(row))).toEqual([false]);
		const there = page({ ...fd, picture: { ...fd.picture, time: { ...time, here: 0 } } });
		expect(rows(there)[0]?.[0]).toContain('aria-current="date"');
	});
});
