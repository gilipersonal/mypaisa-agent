import { describe, expect, it } from 'vitest';
import type { StreamFrame } from '#lib/api/stream.ts';
import { isQuestionCard } from '#lib/cards/flow.ts';
import { isConfirmCard, type ConfirmCard } from '#lib/cards/kinds.ts';
import type { CardEnvelope } from '#lib/cards/types.ts';
import { holdsOffline } from '#lib/components/chat/thread.ts';
import { SCENES } from '#lib/stub/figures-v5.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { FlowScript } from './flows.ts';
import { applyFrame, emptyTimeline, type Timeline } from './timeline.ts';
import type { CardAction } from './transport.ts';

/** The scenes' today (household-v5's clock, Wed 2 Dec), at a time of day. */
const [Y = 0, M = 1, D = 1] = SCENES.clock.today.split('-').map(Number);
const clockAt = (h: number, m: number) => new Date(Y, M - 1, D, h, m);

/** The guided flows on a manual clock, folded into a timeline as the chat does (MA-34, e1's additions). */
function rig(options: { household?: StubHousehold; member?: string } = {}) {
	const household = options.household ?? new StubHousehold();
	let now = clockAt(9, 31);
	let queue: (() => void)[] = [];
	let timeline: Timeline = emptyTimeline();
	const frames: StreamFrame[] = [];
	let seq = 0;
	const script = new FlowScript({
		emit: (event, data) => {
			seq += 1;
			const frame = { id: seq, event, data };
			frames.push(frame);
			timeline = applyFrame(timeline, frame, () => now);
		},
		after: (_key, fn) => {
			queue.push(fn);
		},
		now: () => now,
		household: () => household,
		...(options.member ? { member: () => options.member ?? '' } : {})
	});
	const run = () => {
		for (let i = 0; i < 50 && queue.length > 0; i += 1) {
			const jobs = queue;
			queue = [];
			for (const job of jobs) job();
		}
	};
	let n = 0;
	const cards = (): CardEnvelope[] => timeline.messages.flatMap((m) => m.cards ?? []);
	return {
		household,
		frames,
		cards,
		confirm: (): ConfirmCard | undefined => cards().filter(isConfirmCard).at(-1),
		confirms: (): ConfirmCard[] => cards().filter(isConfirmCard),
		get timeline() {
			return timeline;
		},
		at(h: number, m: number) {
			now = clockAt(h, m);
		},
		say(text: string) {
			n += 1;
			const id = `m${String(n)}`;
			timeline = applyFrame(timeline, {
				id: undefined,
				event: 'message',
				data: { id, role: 'member', text, at: now.toISOString() }
			});
			script.answer({ id, text });
			run();
		},
		tap(id: string, action: CardAction) {
			script.tap(id, action);
			run();
		}
	};
}

const balanced = (h: StubHousehold) => h.assets.find((a) => a.id === 'balanced')?.value;

describe('MA-34 AC1: a transaction to check, e1', () => {
	it('MA-34 AC1: the one unsure field carries the amber “not exact yet” and its reason under it', () => {
		const r = rig();
		r.say('I put £200 into Balanced today');
		const card = r.confirm();
		expect(card?.body).toMatchObject({ over: 'Log a transaction · check it', title: 'Bought £200 of Balanced' });
		const units = card?.body.rows.find((row) => row.label === 'Units');
		expect(units).toEqual({
			label: 'Units',
			value: 'about 10.8, at Tuesday’s NAV of 18.57',
			unsure: { mark: 'not exact yet', reason: 'Exact with Monzo’s contract note' }
		});
		// exactly one field is unsure, and only where a contract note will bring the exact figure
		expect(card?.body.rows.filter((row) => row.unsure)).toHaveLength(1);
		expect(card?.body.hint).toBe(
			'Nothing is saved until you tap Confirm. The exact units come with Monzo’s contract note.'
		);
		const p = rig();
		p.say('I put ₹10,000 into Parag Parikh today');
		expect(p.confirm()?.body.rows.some((row) => row.unsure)).toBe(false);
	});
});

describe('MA-34 AC2: saved with Undo, an admin’s until the record next changes', () => {
	it('MA-34 AC2: the saved card gains Undo with its line; Undo reverses it by a new event and says so', () => {
		const r = rig();
		r.say('I put £200 into Balanced today');
		const id = r.confirm()?.id ?? '';
		r.tap(id, 'confirm');
		expect(balanced(r.household)).toBe(23125);
		expect(r.confirm()?.body).toMatchObject({
			state: 'saved',
			over: 'Log a transaction · saved',
			undo: { until: 'Until Balanced next changes · admins only' },
			link: { label: 'Open it on Assets', page: 'assets/balanced' }
		});
		r.at(9, 33);
		r.tap(id, 'confirm.undo');
		expect(balanced(r.household)).toBe(22925);
		expect(r.frames.at(-1)).toMatchObject({ event: 'records.changed', data: { record_id: 'balanced' } });
		const undone = r.confirm();
		expect(undone?.body).toMatchObject({
			state: 'undone',
			over: 'Log a transaction · undone',
			title: 'Bought £200 of Balanced',
			rows: [],
			undone: { text: 'The purchase is reversed by a new event; both stay in the audit log.' }
		});
		expect(undone?.body.undo).toBeUndefined();
		expect(undone?.body.undone?.at).toBe(clockAt(9, 33).toISOString());
		expect(undone?.fallback).toBe('Bought £200 of Balanced: undone, reversed by a new event.');
		// a second Undo does nothing
		r.tap(id, 'confirm.undo');
		expect(balanced(r.household)).toBe(22925);
	});

	it('MA-34 AC2: once the record changes again, Undo leaves the card; its Saved line stays', () => {
		const r = rig();
		r.say('I put £200 into Balanced today');
		const first = r.confirm()?.id ?? '';
		r.tap(first, 'confirm');
		r.say('I put £100 into Balanced today');
		const second = r.confirm()?.id ?? '';
		r.tap(second, 'confirm');
		expect(balanced(r.household)).toBe(23225);
		const [one, two] = r.confirms();
		expect(one?.body.state).toBe('saved');
		expect(one?.body.undo).toBeUndefined();
		expect(one?.body.saved_at).toBeDefined();
		expect(two?.body.undo).toEqual({ until: 'Until Balanced next changes · admins only' });
		// the newer one still undoes, back to what the first left
		r.tap(second, 'confirm.undo');
		expect(balanced(r.household)).toBe(23125);
	});

	it('MA-34 AC2: a change made elsewhere takes Undo away too, and a tap then says it has gone', () => {
		const r = rig();
		r.say('I put £200 into Balanced today');
		const id = r.confirm()?.id ?? '';
		r.tap(id, 'confirm');
		const asset = r.household.assets.find((a) => a.id === 'balanced');
		if (!asset) throw new Error('no Balanced');
		r.household.add({ ...asset, value: 23300 }, clockAt(9, 40), 'corrected in place');
		r.tap(id, 'confirm.undo');
		expect(balanced(r.household)).toBe(23300);
		expect(r.confirm()?.body.undo).toBeUndefined();
		expect(r.timeline.messages.at(-1)?.text).toBe(
			'Balanced has changed since, so Undo has gone. Say what it should be, and it comes as a correction to confirm.'
		);
	});

	it('MA-34 AC2: a value updated in the chat undoes too; a new holding and a setting carry no Undo', () => {
		const r = rig();
		r.say('Update Home, Reading’s value');
		r.say('£428,000');
		const open = r
			.cards()
			.filter(isQuestionCard)
			.findLast((c) => c.body.state === 'open');
		if (open) r.tap(open.id, 'flow.estimate');
		const id = r.confirm()?.id ?? '';
		r.tap(id, 'confirm');
		expect(r.confirm()?.body.undo).toEqual({ until: 'Until Home, Reading next changes · admins only' });
		r.tap(id, 'confirm.undo');
		expect(r.household.assets.find((a) => a.id === 'home')?.value).toBe(415000);
		expect(r.confirm()?.body.undone?.text).toBe(
			'The valuation is reversed by a new event; both stay in the audit log.'
		);

		const s = rig();
		s.say('add £5,000 in Monzo savings');
		s.tap(s.confirm()?.id ?? '', 'confirm');
		expect(s.confirm()?.body).toMatchObject({ state: 'saved' });
		expect(s.confirm()?.body.undo).toBeUndefined();
	});

	it('MA-34 AC2: an Undo tapped offline is held like a Confirm; nothing is written', () => {
		expect(holdsOffline('confirm.undo', false)).toBe(true);
		expect(holdsOffline('confirm.undo', true)).toBe(false);
	});
});

describe('MA-34 AC3: a member who is not an admin never sees a Confirm card', () => {
	it('MA-34 AC3: her write is refused before anything is asked, “Only an admin confirms.” first', () => {
		// Mashu: household-v5's first member who is not its admin (Akash is), and the NASDAQ ETF's holder.
		const r = rig({ household: new StubHousehold({ me: 'mashu' }) });
		expect(r.household.me).toBe('mashu');
		expect(r.household.member('mashu')?.admin).toBe(false);
		expect(r.household.members.filter((m) => m.admin).map((m) => m.name)).toEqual(['Akash']);
		r.say('I put £200 into the NASDAQ ETF');
		expect(r.confirms()).toEqual([]);
		const refused = r.cards().filter(isQuestionCard).at(-1);
		expect(refused?.body).toMatchObject({
			over: 'Not saved',
			title: 'Records are an admin’s to change',
			text: '£200 into NASDAQ 100 ETF, your words.',
			lock_head: 'Only an admin confirms.',
			lock: 'Akash is the household’s admin. Nothing is saved, and nothing is asked.',
			action: { id: 'tell', label: 'Tell Akash' }
		});
		// nothing she taps reaches a Confirm, and an Undo she could not see does nothing
		r.tap(refused?.id ?? '', 'confirm.undo');
		expect(r.confirms()).toEqual([]);
	});
});
