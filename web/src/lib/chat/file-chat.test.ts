/** MA-37 (board Web v4 · A file in the chat, c2, cs and cdraw): a file in the chat, on the stub household, through the
 * scripted transport. Times are the household's clock (Europe/London on household-v5's Wed 2 Dec), never the machine's;
 * figures are the stub household's own, read from it here, never written in. */
import { describe, expect, it } from 'vitest';
import type { StreamFrame } from '#lib/api/stream.ts';
import { isDraftCard, type DraftBody, type DraftCard } from '#lib/cards/draft.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { StubAuditSource, UNREAD_LINE } from '#lib/stub/audit.ts';
import { cardTarget } from '#lib/components/shell/nav.ts';
import { HouseholdClock } from '#lib/stub/clock.ts';
import { dayLabel } from '#lib/stub/dates.ts';
import { FileInbox } from '#lib/stub/file-inbox.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { totalsWithout } from '#lib/stub/flows.ts';
import { HOUSEHOLD, totals } from '#lib/stub/sums.ts';
import type { FlowScenario } from '#lib/stub/flows.ts';
import { openPrompt } from '#lib/cards/draft.ts';
import type { KeyValue } from './outbox.ts';
import { STUB_PASSWORD } from './test-fixtures.ts';
import { FakeTransport, NET_WORTH_REPLY, dueReply, liquidReply, type Clock } from './fake.ts';
import {
	CANNOT_READ,
	CANNOT_READ_PDF,
	NOTHING_TO_READ,
	PASSWORD_ASK,
	PASSWORD_WRONG,
	READ_ADMINS,
	READ_ALREADY,
	READ_GONE,
	READ_LOCKED,
	READ_OPEN,
	filesPage,
	keptMeta,
	sizeKb
} from './file-chat.ts';
import { ADD_ANYTHING_REPLY } from './register.ts';
import { factsheetRecord, grownTo, knownFile, lastSaturday, monthEnd, opens } from './reader.ts';
import { applyFrame, emptyTimeline, secretAsked, type ChatMessage, type Timeline } from './timeline.ts';

/** 09:30 in London on the household's day. */
const NOW = new Date(Date.UTC(2026, 11, 2, 9, 30));
const ALL = { who: null, record: null, range: { kind: 'all' } } as const;

function manual(): Clock & { run(): void } {
	let queue: { fn: () => void; live: boolean }[] = [];
	return {
		now: () => NOW,
		later(fn) {
			const job = { fn, live: true };
			queue.push(job);
			return () => (job.live = false);
		},
		run() {
			while (queue.length > 0) {
				const jobs = queue;
				queue = [];
				for (const job of jobs) if (job.live) job.fn();
			}
		}
	};
}

function memory(): KeyValue & { map: Map<string, string> } {
	const map = new Map<string, string>();
	return {
		map,
		getItem: (k) => map.get(k) ?? null,
		setItem: (k, v) => void map.set(k, v),
		removeItem: (k) => void map.delete(k)
	};
}

function rig(
	options: { me?: string; store?: KeyValue; uploadStops?: boolean; seed?: 'told'; flow?: FlowScenario } = {}
) {
	const clock = manual();
	const household = new StubHousehold(options.me ? { me: options.me } : {});
	const days = new HouseholdClock(household.today, NOW);
	const inbox = new FileInbox(options.store ?? memory());
	const ledger = new StubAuditSource({
		household,
		me: household.me,
		days,
		now: () => NOW,
		inbox,
		...(options.seed ? { seed: options.seed } : {})
	});
	const fake = new FakeTransport(clock, 1, 1, household, undefined, options.flow, {
		days,
		files: ledger,
		...(options.uploadStops ? { uploadStops: true } : {})
	});
	const frames: StreamFrame[] = [];
	let timeline: Timeline = emptyTimeline();
	fake.connect((f) => {
		frames.push(f);
		timeline = applyFrame(timeline, f, () => NOW);
	});
	clock.run();
	return {
		clock,
		household,
		ledger,
		fake,
		frames,
		get timeline() {
			return timeline;
		}
	};
}

type Rig = ReturnType<typeof rig>;

const bytes = (kb: number) => new Uint8Array(kb * 1024);

async function sendFile(r: Rig, id: string, name: string, type: string, kb: number, text = '') {
	const upload = new File([bytes(kb)], name, { type });
	const kind = type === 'application/pdf' ? 'PDF' : type === 'image/png' ? 'Screenshot' : 'Photo';
	await r.fake.send({ id, text, file: { name, meta: `${kind} · ${String(kb)} KB` }, upload });
	r.clock.run();
}

const cardOf = (r: Rig, turn: string): DraftCard | undefined => {
	const card = r.timeline.messages.find((m) => m.role === 'agent' && m.id === turn)?.cards?.[0];
	return card && isDraftCard(card) ? card : undefined;
};
const bodyOf = (r: Rig, turn: string): DraftBody => {
	const card = cardOf(r, turn);
	if (!card) throw new Error(`no card for ${turn}`);
	return card.body;
};
const line = (b: DraftBody, key: string) => b.lines.find((l) => l.key === key);
const agent = (r: Rig, id: string): ChatMessage | undefined =>
	r.timeline.messages.find((m) => m.role === 'agent' && m.id === id);
const member = (r: Rig, id: string): ChatMessage | undefined =>
	r.timeline.messages.find((m) => m.role === 'member' && m.id === id);
const pounds = (n: number) => formatMoney(String(Math.round(n)), 'GBP', { whole: true });

/** Words typed and sent, and the chat's answer to them run. */
async function say(r: Rig, id: string, text: string) {
	await r.fake.send({ id, text });
	r.clock.run();
}

/** The factsheet's card, read and asking for the account (its mix kept), or for the value (its account tapped). */
async function factsheetAsking(r: Rig, at: 'account' | 'value', turn = 'f1') {
	await sendFile(r, turn, 'Balanced-factsheet.pdf', 'application/pdf', 486, 'Add this one to my holdings');
	await r.fake.choose(turn, 'keep');
	if (at === 'value') await r.fake.choose(turn, factsheetRecord(r.household)?.account ?? '');
	expect(bodyOf(r, turn).question?.key).toBe(at);
}

/** The card's line still waits for its answer, and its question is still the one asked. */
function stillAsks(r: Rig, at: 'account' | 'value', turn = 'f1') {
	const b = bodyOf(r, turn);
	expect(line(b, at)).toMatchObject({ value: 'not given', mark: 'needed' });
	expect(b.question?.key).toBe(at);
}

describe('MA-37 AC2: sending: the file is kept in Files first', () => {
	it('MA-37 AC2: the bubble says “kept in Files” at the household’s time, with the file’s pages, and Files lists it', async () => {
		const r = rig();
		await sendFile(r, 'f1', 'Balanced-factsheet.pdf', 'application/pdf', 486, 'Add this one to my holdings');
		expect(member(r, 'f1')).toMatchObject({
			file: { name: 'Balanced-factsheet.pdf', meta: 'PDF · 2 pages · 486 KB' },
			text: 'Add this one to my holdings',
			meta: '09:30 · kept in Files',
			metaIcon: 'check',
			delivery: 'sent'
		});
		const files = await r.ledger.files('household', ALL);
		const kept = files.days[0]?.items[0];
		expect(kept).toMatchObject({ name: 'Balanced-factsheet.pdf', time: '09:30' });
		expect(r.frames.some((f) => f.event === 'files.changed')).toBe(true);
	});

	it('MA-37 AC2: the upload that stops keeps nothing: the send fails and the next one goes', async () => {
		const r = rig({ uploadStops: true });
		const file = { name: 'Balanced-factsheet.pdf', meta: 'PDF · 486 KB' };
		await expect(r.fake.send({ id: 'f1', text: '', file })).rejects.toThrow('the upload stopped');
		expect((await r.ledger.files('household', ALL)).days[0]?.items.map((f) => f.name)).not.toContain(file.name);
		await r.fake.send({ id: 'f1', text: '', file });
		r.clock.run();
		expect(member(r, 'f1')?.meta).toBe('09:30 · kept in Files');
	});

	it('MA-37 AC2: the kept description and size read back', () => {
		expect(keptMeta('PDF · 486 KB', knownFile('Balanced-factsheet.pdf'))).toBe('PDF · 2 pages · 486 KB');
		expect(keptMeta('Screenshot · 1170 × 2532 · 391 KB', knownFile('Home-estimate.png'))).toBe(
			'Screenshot · 1170 × 2532 · 391 KB'
		);
		expect(keptMeta('Photo · 2.1 MB', undefined)).toBe('Photo · 2.1 MB');
		expect(sizeKb('PDF · 486 KB')).toBe(486);
		expect(sizeKb('Photo · 2.0 MB')).toBe(2048);
		expect(sizeKb('PDF · 900 bytes')).toBe(1);
		expect(sizeKb('PDF')).toBe(0);
	});
});

describe('MA-37 AC3: reading a factsheet into the c2 card', () => {
	async function factsheet() {
		const r = rig();
		await r.fake.send({
			id: 'f1',
			text: 'Add this one to my holdings',
			file: { name: 'Balanced-factsheet.pdf', meta: 'PDF · 486 KB' },
			upload: new File([bytes(486)], 'Balanced-factsheet.pdf', { type: 'application/pdf' })
		});
		return r;
	}

	it('MA-37 AC3: “Reading it” first, then the card from the file, the mix not sure and asked with the file’s words', async () => {
		const r = await factsheet();
		// the upload and the reader take their time: run the clock one step at a time
		r.clock.run();
		const b = bodyOf(r, 'f1');
		expect(b.over).toBe('New holding · from your file');
		expect(b.state).toBe('asking');
		expect(b.title).toBe(factsheetRecord(r.household)?.name);
		expect(b.lines.map((l) => [l.label, l.value, l.mark])).toEqual([
			['Fund', 'BlackRock MyMap 5 Fund', 'file'],
			['Kind', 'UK fund (OEIC)', 'file'],
			['Currency', 'Pounds (GBP)', 'file'],
			['Holds', 'about 66% shares, 34% bonds', 'unsure'],
			['Account', 'not given', 'needed'],
			['Value', 'not given', 'needed']
		]);
		expect(line(b, 'account')?.note).toBe('the factsheet doesn’t say');
		expect(line(b, 'value')?.note).toBe('what you hold isn’t on a factsheet');
		expect(b.question).toMatchObject({
			q: 'Is the mix right?',
			words: { where: 'Page 2, the allocation chart:', text: 'Equity 66% · Fixed income 34%' },
			chips: [
				{ id: 'keep', label: 'Yes, keep it' },
				{ id: 'leave', label: 'Leave it out' }
			],
			hint: 'I read it from a chart, so I’m not sure of it. Leave it out and the holding is saved without a mix.'
		});
		expect(b.left).toBe(3);
		expect(b.source).toMatchObject({ name: 'Balanced-factsheet.pdf', count: '4 lines · pages 1 and 2' });
		expect(b.source?.lines.map((l) => [l.label, l.words, l.where])).toEqual([
			['Fund', 'BlackRock MyMap 5 Fund', 'Page 1, the title'],
			['Kind', 'Fund type: OEIC, UK domiciled', 'Page 1, Key facts'],
			['Currency', 'Base currency: GBP', 'Page 1, Key facts'],
			['Holds', 'Equity 66% · Fixed income 34%', 'Page 2, read from the chart · not sure']
		]);
		// the reading state came first, then the card in place
		const reading = r.frames.find(
			(f) => f.event === 'message' && (f.data as { id?: string }).id === 'f1' && 'cards' in (f.data as object)
		);
		const first = (reading?.data as { cards: DraftCard[] }).cards[0];
		expect(first?.body.state).toBe('reading');
		expect(first?.body.over).toBe('From your file');
	});

	it('MA-37 AC3: answers fill the card; nothing is saved until Confirm, which saves exactly the lines and names the file', async () => {
		const r = await factsheet();
		r.clock.run();
		const record = factsheetRecord(r.household);
		if (!record) throw new Error('the stub household holds the fund the factsheet names');
		await r.fake.choose('f1', 'keep');
		let b = bodyOf(r, 'f1');
		expect(line(b, 'holds')).toMatchObject({ mark: 'answer', note: 'you kept the mix as read' });
		expect(b.question?.q).toBe('Which account is it in?');
		expect(b.question?.chips.map((c) => c.label)).toContain(record.account);
		expect(b.left).toBe(2);
		await r.fake.choose('f1', record.account ?? '');
		b = bodyOf(r, 'f1');
		expect(b.question?.q).toBe('What is it worth today?');
		expect(b.left).toBeUndefined();
		expect(b.question?.prompt).toBe('Type what it’s worth');
		// words that are not an amount are left to the rest of the chat
		await r.fake.send({ id: 'w0', text: 'not sure yet' });
		r.clock.run();
		expect(bodyOf(r, 'f1').question?.key).toBe('value');
		await r.fake.send({ id: 'w1', text: pounds(record.value) });
		r.clock.run();
		b = bodyOf(r, 'f1');
		expect(b.state).toBe('ready');
		expect(b.lines.slice(4).map((l) => [l.label, l.value, l.mark])).toEqual([
			['Account', record.account, 'answer'],
			['Value', pounds(record.value), 'answer'],
			['As of', `today, ${dayLabel(r.household.today)}`, 'worked'],
			['Whose', `${r.household.member(r.household.me)?.name ?? ''}, all of it`, 'worked']
		]);
		expect(line(b, 'whose')?.note).toBe('an ISA has one owner');
		expect(b.hint).toBe(
			'Nothing is saved until you tap Confirm. Confirm saves exactly these lines, and the change names the file.'
		);
		// nothing written yet
		expect(r.frames.some((f) => f.event === 'records.changed')).toBe(false);
		await r.fake.tap('f1.file', 'confirm');
		b = bodyOf(r, 'f1');
		expect(b.state).toBe('saved');
		expect(b.over).toBe('New holding');
		expect(b.lines.map((l) => l.label)).toEqual([
			'Fund',
			'Kind',
			'Currency',
			'Holds',
			'Account',
			'Value',
			'As of',
			'Whose'
		]);
		const saved = r.household.assets.find((a) => a.id === record.id);
		expect(saved).toMatchObject({ value: record.value, account: record.account });
		expect(b.note).toBe(
			`In Assets under ${record.account ?? ''}. Net worth ${pounds(totalsWithout(r.household, record.id).net)} → ${pounds(totals(r.household, HOUSEHOLD).net)}, on every open door.`
		);
		expect(r.frames.some((f) => f.event === 'records.changed')).toBe(true);
		// AC7: Audit's row names the file; Files says what it fed
		const changes = await r.ledger.changes('household', ALL);
		const row = changes.days[0]?.items[0];
		expect(row).toMatchObject({ title: `${record.name} · added`, how: 'file', time: '09:30' });
		const detail = await r.ledger.row(row?.id ?? 0);
		expect(detail.file?.name).toBe('Balanced-factsheet.pdf');
		const files = await r.ledger.files('household', ALL);
		const fed = files.days[0]?.items.find((f) => f.name === 'Balanced-factsheet.pdf');
		expect(fed?.fed).toBe(`Fed: ${record.name} added to ${record.account ?? ''}`);
		const file = await r.ledger.file(fed?.id ?? '');
		expect(file.facts2.find((f) => f.label === 'Read by')?.value).toBe('The file reader · no tools');
		expect(file.fed.row).toBe(row?.id);
		// the reply a confirmed change gets
		expect(agent(r, 'f1.file.done')?.follow?.[0]?.label).toBe('What changed');
	});

	it('MA-37 AC3: Leave it out saves it without a mix; an account that is not an ISA asks whose; Edit reopens a line', async () => {
		const r = await factsheet();
		r.clock.run();
		await r.fake.choose('f1', 'leave');
		expect(line(bodyOf(r, 'f1'), 'holds')).toMatchObject({ value: 'left out', note: 'saved without a mix' });
		await r.fake.send({ id: 'a1', text: 'GIA' });
		r.clock.run();
		await r.fake.send({ id: 'v1', text: '£1,000' });
		r.clock.run();
		let b = bodyOf(r, 'f1');
		expect(b.question?.q).toBe('Whose is it?');
		expect(line(b, 'whose')).toMatchObject({ value: 'not given', mark: 'needed' });
		// a name that is not a member's is not an answer
		await r.fake.send({ id: 'x1', text: 'the neighbours' });
		r.clock.run();
		const other = r.household.members.find((m) => !m.admin);
		await r.fake.send({ id: 'o1', text: other?.name ?? '' });
		r.clock.run();
		b = bodyOf(r, 'f1');
		expect(b.state).toBe('ready');
		expect(line(b, 'whose')).toMatchObject({ value: `${other?.name ?? ''}, all of it`, mark: 'answer' });
		await r.fake.tap('f1.file', 'edit');
		b = bodyOf(r, 'f1');
		expect(b.state).toBe('editing');
		expect(line(b, 'value')?.edit).toBe(true);
		expect(line(b, 'fund')?.edit).toBeUndefined();
		await r.fake.tap('f1.file', 'draft.line.fund');
		expect(bodyOf(r, 'f1').state).toBe('editing');
		await r.fake.tap('f1.file', 'draft.line.value');
		b = bodyOf(r, 'f1');
		expect(b.question).toMatchObject({ key: 'value', again: true });
		await r.fake.send({ id: 'v2', text: '£1,200' });
		r.clock.run();
		expect(line(bodyOf(r, 'f1'), 'value')?.value).toBe('£1,200');
		await r.fake.tap('f1.file', 'edit');
		await r.fake.tap('f1.file', 'draft.done');
		expect(bodyOf(r, 'f1').state).toBe('ready');
		await r.fake.tap('f1.file', 'cancel');
		expect(bodyOf(r, 'f1').state).toBe('cancelled');
		expect(r.frames.some((f) => f.event === 'records.changed')).toBe(false);
		// a finished card takes nothing more
		await r.fake.tap('f1.file', 'confirm');
		expect(bodyOf(r, 'f1').state).toBe('cancelled');
		await r.fake.choose('f1', 'keep');
		expect(bodyOf(r, 'f1').question).toBeUndefined();
	});

	it('MA-37 AC3: “What changed this week?” while the card asks for the account gets What changed, and the card is not filled (R1-f4)', async () => {
		const r = await factsheet();
		r.clock.run();
		await r.fake.choose('f1', 'keep');
		expect(bodyOf(r, 'f1').question?.key).toBe('account');
		await r.fake.send({ id: 'q1', text: 'What changed this week?' });
		r.clock.run();
		expect(agent(r, 'q1')?.cards?.[0]?.type).toBe('changes');
		const b = bodyOf(r, 'f1');
		expect(line(b, 'account')).toMatchObject({ value: 'not given', mark: 'needed' });
		expect(b.question?.key).toBe('account');
	});

	it('MA-37 AC3: “Show my portfolio” while the card asks for the account gets the Portfolio card, and the card is not filled (R1-f4)', async () => {
		const r = await factsheet();
		r.clock.run();
		await r.fake.choose('f1', 'keep');
		await r.fake.send({ id: 'q2', text: 'Show my portfolio' });
		r.clock.run();
		expect(agent(r, 'q2')?.cards?.[0]?.type).toBe('portfolio');
		expect(line(bodyOf(r, 'f1'), 'account')?.value).toBe('not given');
		// the card's own answer still goes to it
		await r.fake.send({ id: 'a1', text: 'GIA' });
		r.clock.run();
		expect(line(bodyOf(r, 'f1'), 'account')).toMatchObject({ value: 'GIA', mark: 'answer' });
	});

	it('MA-37 AC3: “Net worth” while the card asks for the account gets the net worth, and the card is not filled (R1-f4)', async () => {
		const r = rig();
		await factsheetAsking(r, 'account');
		await say(r, 'n1', 'Net worth');
		await say(r, 'n2', 'What’s our net worth?');
		for (const id of ['n1', 'n2']) {
			expect(agent(r, id)?.text).toBe(NET_WORTH_REPLY);
			expect(agent(r, id)?.cards?.[0]?.type).toBe('figure');
		}
		stillAsks(r, 'account');
	});

	it('MA-37 AC3: “/add” and “Add a holding” while the card asks for the account get Add anything, and the card is not filled (R1-f4)', async () => {
		const r = rig();
		await factsheetAsking(r, 'account');
		await say(r, 'a1', '/add');
		await say(r, 'a2', 'Add a holding');
		expect(agent(r, 'a1')?.text).toBe(ADD_ANYTHING_REPLY);
		expect(agent(r, 'a2')?.text).toBe(ADD_ANYTHING_REPLY);
		stillAsks(r, 'account');
	});

	it('MA-37 AC3: the follow chips “What’s due this week?” and “What can we get at quickly now?” get their answers, and the card is not filled (R1-f4)', async () => {
		const r = rig();
		await factsheetAsking(r, 'account');
		await say(r, 'd1', 'What’s due this week?');
		await say(r, 'q1', 'What can we get at quickly now?');
		expect(agent(r, 'd1')?.text).toBe(dueReply(r.household));
		expect(agent(r, 'q1')?.text).toBe(liquidReply(r.household));
		stillAsks(r, 'account');
	});

	it('MA-37 AC3: “£5,000 in Monzo savings” while the card asks what it is worth starts its own draft, and the card is not filled (R1-f4)', async () => {
		const r = rig();
		await factsheetAsking(r, 'value');
		await say(r, 'm1', '£5,000 in Monzo savings');
		expect(cardOf(r, 'm1')?.body.title).toBe('Instant access savings · Monzo');
		stillAsks(r, 'value');
	});

	it('MA-37 AC3: with a guided flow left asking, the newer card from a file takes “GIA” as its account (R1-f4)', async () => {
		const r = rig();
		await say(r, 'l1', 'Log money');
		const asked = agent(r, 'l1')?.cards?.at(-1);
		expect(asked).toMatchObject({ type: 'question', body: { state: 'open' } });
		await factsheetAsking(r, 'account');
		await say(r, 'g1', 'GIA');
		expect(line(bodyOf(r, 'f1'), 'account')).toMatchObject({ value: 'GIA', mark: 'answer' });
		// the flow said nothing to it, and still asks its question
		expect(agent(r, 'g1')).toBeUndefined();
		expect(agent(r, 'l1')?.cards?.at(-1)).toEqual(asked);
	});

	it('MA-37 AC3: a flow resumed from yesterday leaves “£1,000”, typed for the newer card from a file, to that card (R1-f4)', async () => {
		const r = rig({ flow: 'resumed' });
		const resumed = r.timeline.messages.flatMap((m) => m.cards ?? []).findLast((c) => c.type === 'question');
		expect(resumed).toMatchObject({ body: { state: 'open' } });
		await factsheetAsking(r, 'value');
		expect(openPrompt(r.timeline.messages)).toBe('Type what it’s worth');
		await say(r, 'v1', '£1,000');
		expect(line(bodyOf(r, 'f1'), 'value')).toMatchObject({ value: '£1,000', mark: 'answer' });
		expect(agent(r, 'v1')).toBeUndefined();
		expect(r.timeline.messages.flatMap((m) => m.cards ?? []).find((c) => c.id === resumed?.id)).toEqual(resumed);
	});

	it('MA-37 AC3: with an older card from a file still asking, a newer draft takes the words typed for it (R1-f4)', async () => {
		const r = rig();
		await factsheetAsking(r, 'account');
		await say(r, 'm1', '£5,000 in Monzo savings');
		expect(bodyOf(r, 'm1').question?.key).toBe('whose');
		await say(r, 'w1', 'Joint');
		expect(bodyOf(r, 'm1').question?.key).toBe('shares');
		stillAsks(r, 'account');
	});

	it('MA-37 AC3: with an older draft still asking, the newer card from a file takes the words typed for it (R1-f4)', async () => {
		const r = rig();
		await say(r, 'm1', '£5,000 in Monzo savings');
		await factsheetAsking(r, 'account');
		await say(r, 'w1', 'Joint');
		expect(line(bodyOf(r, 'f1'), 'account')).toMatchObject({ value: 'Joint', mark: 'answer' });
		expect(bodyOf(r, 'm1').question?.key).toBe('whose');
	});

	it('MA-37 AC3: a newer draft cancelled leaves the older card from a file asking its value, and “£1,000” fills it (R2-f2)', async () => {
		const r = rig();
		await factsheetAsking(r, 'value');
		await say(r, 'm1', '£5,000 in Monzo savings');
		await r.fake.tap('m1.draft', 'cancel');
		expect(bodyOf(r, 'm1').state).toBe('cancelled');
		expect(openPrompt(r.timeline.messages)).toBe('Type what it’s worth');
		await say(r, 'v1', '£1,000');
		expect(line(bodyOf(r, 'f1'), 'value')).toMatchObject({ value: '£1,000', mark: 'answer' });
	});
});

describe('MA-37 AC3: a screenshot answers a valuation, before → after', () => {
	it('MA-37 AC3: matched by the town only, it asks which record with the file’s words; Yes makes it ready; Confirm writes it', async () => {
		const r = rig();
		await sendFile(r, 's1', 'Home-estimate.png', 'image/png', 391, 'Here’s this week’s online estimate');
		const home = r.household.assets.find((a) => a.id === r.household.scenes.correction.record);
		if (!home) throw new Error('the scenes correct a record the household holds');
		const after = r.household.scenes.correction.to;
		let b = bodyOf(r, 's1');
		expect(b.over).toBe('New value · from your screenshot');
		expect(b.title).toBe(`${home.name} · value`);
		expect(line(b, 'record')).toMatchObject({ mark: 'unsure', note: 'the best match: the town and the kind' });
		expect(b.question).toMatchObject({
			q: `Is this ${home.name}?`,
			words: { where: 'The top of the screenshot:', text: `…${home.name.split(', ')[1] ?? ''}` },
			hint: 'The street is cut off, so I matched it by the town.'
		});
		expect(b.question?.chips[0]).toEqual({ id: home.id, label: `Yes, ${home.name}` });
		expect(b.question?.chips.at(-1)).toEqual({ id: 'none', label: 'Neither: leave it out' });
		expect(line(b, 'value')?.change).toEqual({
			before: { amount: String(home.value), currency: home.ccy },
			after: { amount: String(after), currency: home.ccy }
		});
		expect(line(b, 'valued')).toMatchObject({ value: dayLabel(lastSaturday(r.household.today)), mark: 'file' });
		expect(line(b, 'change')).toMatchObject({ value: `${pounds(after - home.value)} more`, mark: 'worked' });
		expect(b.source?.count).toBe('3 lines · one screenshot');
		expect(b.source?.lines[0]).toMatchObject({ label: 'Record', unsure: true });
		await r.fake.choose('s1', home.id);
		b = bodyOf(r, 's1');
		expect(b.state).toBe('ready');
		expect(line(b, 'record')).toMatchObject({ mark: 'answer' });
		const net = totals(r.household, HOUSEHOLD).net;
		await r.fake.tap('s1.file', 'confirm');
		expect(r.household.assets.find((a) => a.id === home.id)?.value).toBe(after);
		expect(bodyOf(r, 's1')).toMatchObject({ state: 'saved', over: 'New value' });
		expect(bodyOf(r, 's1').note).toBe(
			`Net worth ${pounds(net)} → ${pounds(totals(r.household, HOUSEHOLD).net)}, on every open door.`
		);
		const row = (await r.ledger.changes('household', ALL)).days[0]?.items[0];
		expect(row).toMatchObject({ title: `${home.name} · value`, how: 'file' });
		expect(row?.change?.after).toEqual({ amount: String(after), currency: home.ccy });
	});

	it('MA-37 AC3: words that name the record make the match theirs, ready at once; Neither leaves it out', async () => {
		const r = rig();
		const home = r.household.assets.find((a) => a.id === r.household.scenes.correction.record);
		await sendFile(r, 's1', 'Home-estimate.png', 'image/png', 391, `Here’s ${home?.name ?? ''}’s estimate`);
		const b = bodyOf(r, 's1');
		expect(b.state).toBe('ready');
		expect(line(b, 'record')?.mark).toBe('answer');
		await sendFile(r, 's2', 'Home-estimate.png', 'image/png', 420, 'this week');
		await r.fake.choose('s2', 'none');
		expect(bodyOf(r, 's2')).toMatchObject({ state: 'cancelled', note: 'Left out: nothing was saved.' });
	});

	it('MA-37 AC3: another record picked takes the file’s figure at the day’s rate, worked out', async () => {
		const r = rig();
		await sendFile(r, 's1', 'Home-estimate.png', 'image/png', 391);
		const other = bodyOf(r, 's1').question?.chips[1];
		if (!other || other.id === 'none') throw new Error('the household has another record due a valuation today');
		await r.fake.choose('s1', other.id);
		const b = bodyOf(r, 's1');
		expect(line(b, 'record')).toMatchObject({ value: other.label, mark: 'answer' });
		expect(line(b, 'value')?.change?.after.currency).toBe(r.household.assets.find((a) => a.id === other.id)?.ccy);
	});
});

describe('MA-37 AC4: a PDF with a password, asked once, used once, never kept', () => {
	it('MA-37 AC4: the ask, a wrong password, then the right one reads the statement', async () => {
		const r = rig();
		await sendFile(r, 'p1', 'SBI-PPF-statement.pdf', 'application/pdf', 96);
		expect(member(r, 'p1')?.file?.meta).toBe('PDF · locked · 96 KB');
		expect(agent(r, 'p1')).toMatchObject({
			text: PASSWORD_ASK,
			meta: 'Kept, locked, as you sent it',
			metaIcon: 'lock',
			secret: 'SBI-PPF-statement.pdf'
		});
		expect(secretAsked(r.timeline.messages)).toEqual({ turn: 'p1', file: 'SBI-PPF-statement.pdf' });
		await r.fake.unlock('p1', 'not-it');
		r.clock.run();
		const wrong = agent(r, 'p1.wrong.1');
		expect(wrong).toMatchObject({ text: PASSWORD_WRONG, meta: 'Nothing read', secret: 'SBI-PPF-statement.pdf' });
		expect(wrong?.chips).toEqual([{ id: 'file.leave', label: 'Leave it locked' }]);
		await r.fake.unlock('p1', 'stale turn');
		await r.fake.unlock('p1.wrong.1', STUB_PASSWORD);
		r.clock.run();
		const b = bodyOf(r, 'p1.wrong.1.open');
		const ppf = r.household.assets.find((a) => a.kind === 'ppf');
		expect(b.over).toBe('New value · from your file');
		expect(b.title).toBe(`${ppf?.name ?? ''} · value`);
		expect(b.source?.count).toBe('3 lines · page 1');
		expect(secretAsked(r.timeline.messages)).toBeUndefined();
		// no frame, and so no timeline, ever carried the password
		expect(JSON.stringify(r.frames)).not.toContain(STUB_PASSWORD);
		expect(JSON.stringify(r.frames)).not.toContain('not-it');
	});

	it('MA-37 AC4: Don’t read it leaves it locked: the ask is answered and the composer is its own again', async () => {
		const r = rig();
		await sendFile(r, 'p1', 'SBI-PPF-statement.pdf', 'application/pdf', 96);
		await r.fake.choose('p1', 'file.leave');
		expect(agent(r, 'p1')?.chosen).toBe('file.leave');
		expect(secretAsked(r.timeline.messages)).toBeUndefined();
	});

	it('MA-37 AC4: only the right password opens it, and the app holds only its hash', () => {
		expect(opens(STUB_PASSWORD)).toBe(true);
		expect(opens('PPF-STUB-2026')).toBe(false);
		expect(opens('')).toBe(false);
	});
});

describe('MA-37 AC5: a file that is not read', () => {
	it('MA-37 AC5: a photo it cannot read is kept, nothing guessed, with Send another and Type it instead', async () => {
		const r = rig();
		await sendFile(r, 'i1', 'IMG_2041.jpg', 'image/jpeg', 2150);
		expect(agent(r, 'i1')).toMatchObject({
			text: CANNOT_READ,
			meta: 'Nothing read · nothing saved',
			metaIcon: 'file-x'
		});
		expect(agent(r, 'i1')?.chips).toEqual([
			{ id: 'chat.file', label: 'Send another' },
			{ id: 'chat.type', label: 'Type it instead' }
		]);
		// an action, not an answer: it is never marked chosen, so it can be tapped again (R1-f51)
		await r.fake.choose('i1', 'chat.type');
		expect(agent(r, 'i1')?.chosen).toBeUndefined();
		await r.fake.choose('i1', 'chat.file');
		expect(agent(r, 'i1')?.chosen).toBeUndefined();
		await sendFile(r, 'i2', 'notes.pdf', 'application/pdf', 20);
		expect(agent(r, 'i2')?.text).toBe(CANNOT_READ_PDF);
		// a PDF it does not know has no pages counted: “PDF · 20 KB”, never “PDF · PDF · 20 KB”
		const notes = (await r.ledger.files('household', ALL)).days
			.flatMap((d) => d.items)
			.find((f) => f.name === 'notes.pdf');
		expect(notes?.facts).toBe('PDF · 20 KB');
		expect(r.frames.some((f) => f.event === 'records.changed')).toBe(false);
	});

	it('MA-37 AC5: the same file sent before is kept once and not read again, with what it fed', async () => {
		const r = rig();
		const pension = r.household.assets.find((a) => a.id === 'pension_arun');
		await sendFile(r, 'd1', 'Aviva-pension-Sep-2026.pdf', 'application/pdf', 148);
		expect(member(r, 'd1')).toMatchObject({ metaIcon: 'copy', file: { meta: 'PDF · 2 pages · 148 KB' } });
		expect(member(r, 'd1')?.meta).toMatch(/ · already in Files$/);
		const said = agent(r, 'd1');
		expect(said?.text).toMatch(/^You sent this same file on \w{3} \d{1,2} \w{3} at \d\d:\d\d\. /);
		expect(said?.text).toContain(
			`It valued ${pension?.name ?? ''} at ${formatMoney(String(pension?.value ?? 0), 'GBP', { whole: true })} at `
		);
		expect(said?.text.endsWith(NOTHING_TO_READ)).toBe(true);
		expect(said).toMatchObject({ meta: 'Same file · nothing saved', metaIcon: 'copy' });
		expect(said?.chips?.[0]?.label).toBe('Open it in Files');
		expect(said?.chips?.[0]?.id).toBe(filesPage('aviva'));
	});
});

describe('MA-37 AC6: a member who is not an admin', () => {
	it('MA-37 AC6: her file is kept, not read, nothing written; the admin on this browser is told, and reads it from Files', async () => {
		const store = memory();
		const asMember = rig({ me: 'mashu', store });
		const her = asMember.household.member('mashu');
		const admin = asMember.household.members.find((m) => m.admin);
		await sendFile(asMember, 'm1', 'SIPP-Vanguard-Nov.png', 'image/png', 402, 'My SIPP’s value this month');
		const reply = agent(asMember, 'm1');
		expect(reply?.text).toBe(
			`I’ve kept it in Files. Only an admin adds or changes records, so I haven’t read it into a card, and nothing was written. I’ve told ${admin?.name ?? ''}, the household’s admin: they can read it into a card from Files.`
		);
		expect(reply).toMatchObject({ meta: 'Kept · nothing saved' });
		expect(reply?.chips?.[0]?.label).toBe('Open it in Files');
		expect(asMember.frames.some((f) => f.event === 'records.changed')).toBe(false);
		expect(reply?.cards).toBeUndefined();
		// in her Files: not read yet, and no Read it into a card
		const listed = (await asMember.ledger.files(her?.id ?? '', ALL)).days[0]?.items[0];
		expect(listed?.fed).toBe(UNREAD_LINE);
		const mine = await asMember.ledger.file(listed?.id ?? '');
		expect(mine.unread?.canRead).toBe(false);
		expect(mine.facts2.find((f) => f.label === 'Read by')?.value).toBe(
			`Not read yet · ${her?.name ?? ''} is not an admin`
		);
		expect(asMember.ledger.unread()).toEqual([]);

		// the admin, on the same browser: told in his chat, at the time she sent it
		const asAdmin = rig({ store });
		const told = asAdmin.timeline.messages.find((m) => m.id.startsWith('told.'));
		expect(told?.text).toBe(
			`${her?.name ?? ''} sent a screenshot: “My SIPP’s value this month”. It’s kept in Files and not read, because only an admin adds or changes records. You can read it into a card from Files.`
		);
		expect(told).toMatchObject({ meta: `From ${her?.name ?? ''} · 09:30`, metaIcon: 'shield' });
		const id = told?.chips?.[0]?.id.replace(/^go\.audit\?view=files&file=/, '') ?? '';
		expect(told?.chips?.[0]).toEqual({ id: filesPage(id), label: 'Open it in Files' });
		await asAdmin.fake.choose(told?.id ?? '', told?.chips?.[0]?.id ?? '');
		const detail = await asAdmin.ledger.file(id);
		expect(detail.unread).toEqual({
			text: 'Only an admin reads a file into a card. You were told in your chat at 09:30.',
			canRead: true
		});
		expect(detail.fed.text).toBe('Nothing yet');

		// Read it into a card: his act as his own message, then the c2 card from her file
		await asAdmin.fake.send({ id: 'r1', text: 'Read it into a card', read: id });
		asAdmin.clock.run();
		expect(member(asAdmin, 'r1')).toMatchObject({
			text: 'Read it into a card',
			file: { name: 'SIPP-Vanguard-Nov.png', meta: 'Screenshot · 1170 × 2532 · 402 KB' },
			meta: `09:30 · from Files, sent by ${her?.name ?? ''}`,
			metaIcon: 'folder'
		});
		const sipp = asAdmin.household.assets.find((a) => a.kind === 'sipp' && a.owners.some(([m]) => m === her?.id));
		if (!sipp) throw new Error('her SIPP is the household’s');
		const day = monthEnd(asAdmin.household.today);
		const after = grownTo(sipp, day, asAdmin.household.today);
		const b = bodyOf(asAdmin, 'r1');
		expect(b.over).toBe(`New value · from ${her?.name ?? ''}’s screenshot`);
		expect(b.state).toBe('ready');
		expect(line(b, 'record')).toMatchObject({
			value: sipp.name,
			mark: 'file',
			note: `${her?.name ?? ''}’s, all of it`
		});
		expect(line(b, 'value')?.value).toBe(`${pounds(sipp.value)} → ${pounds(after)}`);
		expect(b.hint).toBe(
			`Nothing is saved until you tap Confirm. Confirm saves this value to ${her?.name ?? ''}’s ${sipp.name}, and the change names ${her?.name ?? ''}’s file.`
		);
		await asAdmin.fake.tap('r1.file', 'confirm');
		expect(asAdmin.household.assets.find((a) => a.id === sipp.id)?.value).toBe(after);
		// read and fed: it no longer waits, on this browser either
		expect(asAdmin.ledger.unread()).toEqual([]);
		expect(new FileInbox(store).list()).toEqual([]);
		const fed = await asAdmin.ledger.file(id);
		expect(fed.unread).toBeUndefined();
		expect(fed.fed.text).toBe(`${sipp.name} valued at ${pounds(after)} on ${dayLabel(day)}`);
	});

	it('MA-37 AC6: ?files=told seeds her screenshot for the admin; an unknown file to read says it is not in Files', async () => {
		const r = rig({ seed: 'told' });
		const told = r.timeline.messages.find((m) => m.id === 'told.told');
		expect(told?.meta).toMatch(/ · 10:12$/);
		expect(told?.text).toContain('My SIPP’s value this month');
		await r.fake.send({ id: 'r0', text: 'Read it into a card', read: 'no-such-file' });
		r.clock.run();
		// his message is answered, not left sending (R2-f3)
		expect(member(r, 'r0')).toMatchObject({ text: 'Read it into a card', delivery: 'sent' });
		expect(agent(r, 'r0')).toMatchObject({ text: READ_GONE, meta: 'Nothing read · nothing saved' });
		expect(agent(r, 'r0')?.cards).toBeUndefined();
	});
});

describe('MA-37 AC6: a member’s file is hers, kept once each time she sends it', () => {
	const ids = (r: Rig) => r.ledger.unread().map((f) => f.id);

	it('MA-37 AC6: a member who sends the same file as the admin is not told of his: hers is kept, not read, and the admin told (R1-f1)', async () => {
		const store = memory();
		const asMember = rig({ me: 'mashu', store });
		const admin = asMember.household.members.find((m) => m.admin);
		// the admin's pension statement, in Files, which she may not see
		await expect(asMember.ledger.file('aviva')).rejects.toThrow();
		await sendFile(asMember, 'm1', 'Aviva-pension-Sep-2026.pdf', 'application/pdf', 148);
		expect(member(asMember, 'm1')).toMatchObject({ meta: '09:30 · kept in Files', metaIcon: 'check' });
		const reply = agent(asMember, 'm1');
		expect(reply?.text).not.toContain('sent this same file');
		expect(reply?.text).not.toContain(admin?.name ? `${admin.name} sent` : 'sent this');
		expect(reply?.meta).toBe('Kept · nothing saved');
		// Open it in Files leads to her own copy, which she may see
		const id = reply?.chips?.[0]?.id.replace(/^go\.audit\?view=files&file=/, '') ?? '';
		expect(id).not.toBe('aviva');
		const hers = await asMember.ledger.file(id);
		expect(hers.name).toBe('Aviva-pension-Sep-2026.pdf');
		expect(hers.unread?.canRead).toBe(false);
		// the admin is told of it, and the ledger's own copy is untouched
		const asAdmin = rig({ store });
		expect(ids(asAdmin)).toEqual([id]);
	});

	it('MA-37 AC6: the same file again from the admin is still “already in Files” for him (R1-f1)', async () => {
		const r = rig();
		await sendFile(r, 'd1', 'Aviva-pension-Sep-2026.pdf', 'application/pdf', 148);
		expect(member(r, 'd1')?.meta).toMatch(/ · already in Files$/);
		expect(agent(r, 'd1')?.chips?.[0]?.id).toBe(filesPage('aviva'));
	});

	it('MA-37 AC6: two members each paste “Pasted image.png” on one browser: both are kept, and the admin is told of both (R1-f3)', async () => {
		const store = memory();
		const first = rig({ me: 'mashu', store });
		await sendFile(first, 'm1', 'Pasted image.png', 'image/png', 120, 'My SIPP');
		const second = rig({ me: 'mani', store });
		await sendFile(second, 'm1', 'Pasted image.png', 'image/png', 120, 'My ISA');
		expect(new FileInbox(store).list().map((f) => f.words)).toEqual(['My SIPP', 'My ISA']);
		const asAdmin = rig({ store });
		const told = asAdmin.timeline.messages.filter((m) => m.id.startsWith('told.'));
		expect(told.map((m) => m.text)).toEqual([
			expect.stringContaining('“My SIPP”'),
			expect.stringContaining('“My ISA”')
		]);
		expect(new Set(ids(asAdmin)).size).toBe(2);
	});

	it('MA-37 AC6: one member pastes on two page loads: the first file is still hers in Files, and waits for the admin (R1-f3)', async () => {
		const store = memory();
		const before = rig({ me: 'mashu', store });
		await sendFile(before, 'm1', 'Pasted image.png', 'image/png', 100);
		const after = rig({ me: 'mashu', store });
		await sendFile(after, 'm1', 'Pasted image.png', 'image/png', 200);
		const her = await after.ledger.files('mashu', ALL);
		const listed = her.days.flatMap((d) => d.items).filter((f) => f.name === 'Pasted image.png');
		expect(listed).toHaveLength(2);
		expect(new FileInbox(store).list().map((f) => f.kb)).toEqual([100, 200]);
	});

	it('MA-37 AC6: the admin reads a member’s factsheet into an ISA: Whose is hers, and Confirm saves her as its owner (R1-f2)', async () => {
		const store = memory();
		const asMember = rig({ me: 'mashu', store });
		const her = asMember.household.member('mashu');
		await sendFile(asMember, 'm1', 'Balanced-factsheet.pdf', 'application/pdf', 486, 'Add this to my holdings');
		const asAdmin = rig({ store });
		const [waiting] = asAdmin.ledger.unread();
		if (!waiting) throw new Error('her factsheet waits for the admin');
		await asAdmin.fake.send({ id: 'r1', text: 'Read it into a card', read: waiting.id });
		asAdmin.clock.run();
		expect(bodyOf(asAdmin, 'r1').over).toBe(`New holding · from ${her?.name ?? ''}’s file`);
		await asAdmin.fake.choose('r1', 'keep');
		const isa = bodyOf(asAdmin, 'r1').question?.chips.find((c) => /\bISA\b/.test(c.label));
		if (!isa) throw new Error('the household holds an ISA to offer');
		await asAdmin.fake.choose('r1', isa.id);
		await asAdmin.fake.send({ id: 'v1', text: '£1,000' });
		asAdmin.clock.run();
		const b = bodyOf(asAdmin, 'r1');
		expect(b.state).toBe('ready');
		expect(line(b, 'whose')).toMatchObject({
			value: `${her?.name ?? ''}, all of it`,
			mark: 'worked',
			note: 'an ISA has one owner'
		});
		await asAdmin.fake.tap('r1.file', 'confirm');
		const saved = asAdmin.household.assets.find((a) => a.id === factsheetRecord(asAdmin.household)?.id);
		expect(saved?.owners).toEqual([['mashu', 100]]);
		expect(saved?.account).toBe(isa.id);
	});

	it('MA-37 AC6: a member’s file is read once: not again while its card is open, nor after Confirm, nor by a member', async () => {
		const store = memory();
		const asMember = rig({ me: 'mashu', store });
		await sendFile(asMember, 'm1', 'SIPP-Vanguard-Nov.png', 'image/png', 402, 'My SIPP’s value this month');
		const id = new FileInbox(store).list()[0]?.id ?? '';
		// she cannot read it herself, whatever the door sends; each refusal says why, and leaves nothing sending (R2-f3)
		await asMember.fake.send({ id: 'x0', text: 'Read it into a card', read: id });
		asMember.clock.run();
		expect(member(asMember, 'x0')?.delivery).toBe('sent');
		expect(agent(asMember, 'x0')).toMatchObject({ text: READ_ADMINS });
		expect(agent(asMember, 'x0')?.cards).toBeUndefined();
		const asAdmin = rig({ store });
		await asAdmin.fake.send({ id: 'r1', text: 'Read it into a card', read: id });
		asAdmin.clock.run();
		await asAdmin.fake.send({ id: 'r2', text: 'Read it into a card', read: id });
		asAdmin.clock.run();
		expect(member(asAdmin, 'r2')?.delivery).toBe('sent');
		expect(agent(asAdmin, 'r2')).toMatchObject({ text: READ_OPEN });
		expect(agent(asAdmin, 'r2')?.cards).toBeUndefined();
		const valued = async () =>
			(await asAdmin.ledger.changes('household', ALL)).days
				.flatMap((d) => d.items)
				.filter((x) => x.title === bodyOf(asAdmin, 'r1').title).length;
		const rows = await valued();
		await asAdmin.fake.tap('r1.file', 'confirm');
		expect(bodyOf(asAdmin, 'r1').state).toBe('saved');
		await asAdmin.fake.send({ id: 'r3', text: 'Read it into a card', read: id });
		asAdmin.clock.run();
		expect(agent(asAdmin, 'r3')).toMatchObject({ text: READ_ALREADY });
		expect(agent(asAdmin, 'r3')?.cards).toBeUndefined();
		// one row from the file, never a second
		expect(await valued()).toBe(rows + 1);
	});

	it('MA-37 AC6: read in two tabs and confirmed in one, the other tab’s Confirm writes nothing', async () => {
		const store = memory();
		const asMember = rig({ me: 'mashu', store });
		await sendFile(asMember, 'm1', 'SIPP-Vanguard-Nov.png', 'image/png', 402, 'My SIPP’s value this month');
		const id = new FileInbox(store).list()[0]?.id ?? '';
		const [one, two] = [rig({ store }), rig({ store })];
		for (const tab of [one, two]) {
			await tab.fake.send({ id: 'r1', text: 'Read it into a card', read: id });
			tab.clock.run();
		}
		await one.fake.tap('r1.file', 'confirm');
		expect(bodyOf(one, 'r1').state).toBe('saved');
		const value = two.household.assets.find((a) => a.name === bodyOf(two, 'r1').title.replace(/ · value$/, ''))?.value;
		await two.fake.tap('r1.file', 'confirm');
		expect(bodyOf(two, 'r1').state).toBe('ready');
		expect(two.frames.some((f) => f.event === 'records.changed')).toBe(false);
		expect(two.household.assets.find((a) => a.name === bodyOf(two, 'r1').title.replace(/ · value$/, ''))?.value).toBe(
			value
		);
	});

	it('MA-37 AC6: a member’s file the reader cannot read says so when the admin reads it from Files', async () => {
		const store = memory();
		await sendFile(rig({ me: 'mashu', store }), 'm1', 'notes.pdf', 'application/pdf', 20);
		const asAdmin = rig({ store });
		await asAdmin.fake.send({ id: 'r1', text: 'Read it into a card', read: new FileInbox(store).list()[0]?.id ?? '' });
		asAdmin.clock.run();
		expect(agent(asAdmin, 'r1')?.text).toBe(CANNOT_READ_PDF);
	});

	it('MA-37 AC6: the admin is told “sent an image”, with its article', async () => {
		const store = memory();
		const asMember = rig({ me: 'mashu', store });
		await asMember.fake.send({ id: 'm1', text: '', file: { name: 'card.gif', meta: 'Image · 20 KB' } });
		asMember.clock.run();
		const told = rig({ store }).timeline.messages.find((m) => m.id.startsWith('told.'));
		expect(told?.text).toMatch(/ sent an image\. /);
	});

	it('MA-37 AC6: the admin reading a member’s locked PDF from Files is asked its password, and the card is from her file', async () => {
		const store = memory();
		const asMember = rig({ me: 'mashu', store });
		const her = asMember.household.member('mashu');
		await sendFile(asMember, 'm1', 'SBI-PPF-statement.pdf', 'application/pdf', 96);
		const id = new FileInbox(store).list()[0]?.id ?? '';
		const asAdmin = rig({ store });
		await asAdmin.fake.send({ id: 'r1', text: 'Read it into a card', read: id });
		asAdmin.clock.run();
		expect(agent(asAdmin, 'r1')).toMatchObject({ text: PASSWORD_ASK, secret: 'SBI-PPF-statement.pdf' });
		await asAdmin.fake.unlock('r1', STUB_PASSWORD);
		asAdmin.clock.run();
		expect(bodyOf(asAdmin, 'r1.open').over).toBe(`New value · from ${her?.name ?? ''}’s file`);
	});

	it('MA-37 AC6: a member’s locked PDF read again while its password is asked for is not asked twice (R2-f5)', async () => {
		const store = memory();
		await sendFile(rig({ me: 'mashu', store }), 'm1', 'SBI-PPF-statement.pdf', 'application/pdf', 96);
		const id = new FileInbox(store).list()[0]?.id ?? '';
		const asAdmin = rig({ store });
		await asAdmin.fake.send({ id: 'r1', text: 'Read it into a card', read: id });
		asAdmin.clock.run();
		await asAdmin.fake.send({ id: 'r2', text: 'Read it into a card', read: id });
		asAdmin.clock.run();
		expect(agent(asAdmin, 'r2')).toMatchObject({ text: READ_LOCKED });
		expect(agent(asAdmin, 'r2')?.secret).toBeUndefined();
		expect(asAdmin.timeline.messages.filter((m) => m.text === PASSWORD_ASK)).toHaveLength(1);
		// the ask still open is the first one, and its password still opens it
		await asAdmin.fake.unlock('r1', STUB_PASSWORD);
		asAdmin.clock.run();
		expect(bodyOf(asAdmin, 'r1.open').state).toBe('ready');
	});
});

describe('MA-37 AC7: Open the file, Source and Open it in Files go to Files at the file', () => {
	it('MA-37 AC7: each is a page the door opens, the viewer over it or not', () => {
		expect(cardTarget(filesPage('chat-1-balanced-factsheet-pdf', true).slice(3))).toEqual({
			page: 'audit',
			query: 'view=files&file=chat-1-balanced-factsheet-pdf&open=chat-1-balanced-factsheet-pdf'
		});
		expect(cardTarget(filesPage('aviva').slice(3))).toEqual({ page: 'audit', query: 'view=files&file=aviva' });
	});
});

describe('MA-37: the reader’s days', () => {
	it('works out the file’s day on the household’s calendar', () => {
		expect(lastSaturday('2026-12-02')).toBe('2026-11-28');
		expect(lastSaturday('2026-11-28')).toBe('2026-11-21');
		expect(monthEnd('2026-12-02')).toBe('2026-11-30');
	});
});
