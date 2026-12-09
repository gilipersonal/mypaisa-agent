/** MA-37 (board Web v4 · A file in the chat, c2, cs and cdraw): what the chat draws for a file, rendered from the
 * scripted chat's own messages on the stub household (its day Wed 2 Dec, on the household's clock). */
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { FileDetail } from '#lib/api/audit.ts';
import { isDraftCard } from '#lib/cards/draft.ts';
import { FakeTransport, type Clock } from '#lib/chat/fake.ts';
import { NOT_SENT_OFFLINE, NOT_SENT_STOPPED } from '#lib/chat/file-chat.ts';
import { revealed, showTapped } from '#lib/chat/files.ts';
import {
	applyFrame,
	emptyTimeline,
	secretAsked,
	type ChatMessage,
	type SecretAsk,
	type Timeline
} from '#lib/chat/timeline.ts';
import { MASK } from '#lib/privacy/mask.ts';
import { StubAuditSource } from '#lib/stub/audit.ts';
import { HouseholdClock } from '#lib/stub/clock.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { TestIDs } from '#lib/test-ids.ts';
import FileCardCase from '../audit/FileCardCase.svelte';
import Composer from './Composer.svelte';
import FileCase from './FileCase.svelte';

const NOW = new Date(Date.UTC(2026, 11, 2, 9, 52));

/** Removes every match, again and again until none is left. */
function stripAll(s: string, pattern: RegExp, by = ''): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, by);
	}
	return out;
}
/** Svelte's comments, then every tag, gone: the words alone. */
const bare = (html: string): string => stripAll(stripAll(html, /<!--[^>]*-->/g), /<[^>]*>/g);
const draw = (messages: ChatMessage[], hidden = false) => render(FileCase, { props: { messages, hidden } }).body;

/** The scripted chat on the stub household, its clock run when told: what the conversation shows, step by step. */
function live() {
	let queue: (() => void)[] = [];
	const clock: Clock = {
		now: () => NOW,
		later: (fn) => {
			queue.push(fn);
			return () => undefined;
		}
	};
	const household = new StubHousehold();
	const days = new HouseholdClock(household.today, NOW);
	const fake = new FakeTransport(clock, 1, 1, household, undefined, undefined, {
		days,
		files: new StubAuditSource({ household, days, now: () => NOW })
	});
	let t: Timeline = emptyTimeline();
	fake.connect((f) => (t = applyFrame(t, f, () => NOW)));
	const run = () => {
		while (queue.length > 0) {
			const jobs = queue;
			queue = [];
			for (const job of jobs) job();
		}
	};
	return {
		fake,
		/** Does `act`, then lets the chat answer it. */
		async step(act: (fake: FakeTransport) => Promise<void>) {
			await act(fake);
			run();
		},
		get messages(): ChatMessage[] {
			return t.messages;
		}
	};
}

async function conversation(
	send: (fake: FakeTransport) => Promise<void>,
	then?: (fake: FakeTransport) => Promise<void>
): Promise<ChatMessage[]> {
	const c = live();
	await c.step(send);
	if (then) await c.step(then);
	return c.messages;
}

const upload = (name: string, type: string, kb: number) => new File([new Uint8Array(kb * 1024)], name, { type });

describe('MA-37 AC2: the member’s file bubble', () => {
	const file = { name: 'Balanced-factsheet.pdf', meta: 'PDF · 2 pages · 486 KB' };
	const own = (over: Partial<ChatMessage>): ChatMessage => ({
		id: 'm',
		role: 'member',
		at: NOW.toISOString(),
		text: 'Add this one to my holdings',
		file,
		...over
	});

	it('MA-37 AC2: sending shows the upload’s bar and “Sending”', () => {
		const html = draw([own({ delivery: 'sending' })]);
		expect(html).toContain(`data-testid="${TestIDs.chatFile}"`);
		expect(html).toContain('role="progressbar"');
		expect(bare(html)).toContain('Sending');
	});

	it('MA-37 AC2: kept, with where it is kept; offline and stopped each say why, with Try again', () => {
		expect(bare(draw([own({ delivery: 'sent', meta: '09:30 · kept in Files', metaIcon: 'check' })]))).toContain(
			'09:30 · kept in Files'
		);
		const off = draw([own({ delivery: 'failed', failure: 'offline' })]);
		expect(bare(off)).toContain(NOT_SENT_OFFLINE);
		expect(off).toContain(`data-testid="${TestIDs.chatFileRetry}"`);
		expect(off).not.toContain('role="progressbar"');
		expect(bare(draw([own({ delivery: 'failed', failure: 'stopped' })]))).toContain(NOT_SENT_STOPPED);
	});

	it('MA-37 AC4: a password sent shows only that it was sent and not kept', () => {
		const html = bare(draw([{ id: 's', role: 'member', at: NOW.toISOString(), text: '', secretSent: true }]));
		expect(html).toContain('Password sent · not kept');
	});
});

describe('MA-37 AC3: the c2 card as drawn', () => {
	it('MA-37 AC3: the factsheet asks the mix with the file’s words, and its fold lists each line’s words and page', async () => {
		const messages = await conversation((fake) =>
			fake.send({
				id: 'f1',
				text: 'Add this one to my holdings',
				file: { name: 'Balanced-factsheet.pdf', meta: 'PDF · 486 KB' },
				upload: upload('Balanced-factsheet.pdf', 'application/pdf', 486)
			})
		);
		const html = draw(messages);
		const words = bare(html);
		expect(words).toContain('New holding · from your file · not saved yet');
		expect(words).toContain('3 to answer');
		expect(words).toContain('from the file');
		expect(words).toContain('not sure');
		expect(words).toContain('Page 2, the allocation chart: Equity 66% · Fixed income 34%');
		expect(words).toContain('3 things to answer, then Confirm');
		expect(words).toContain('What the file says4 lines · pages 1 and 2');
		expect(words).toContain('Page 2, read from the chart · not sure');
		expect(html).toContain(`data-testid="${TestIDs.chatFileOpen}"`);
		expect(words).toContain('Open the file');
		expect(words).toContain('Balanced-factsheet.pdf · kept in Files');
		expect(words).toContain('read from your file, with its page');
		expect(words).not.toContain('Unmarked: from your message');
	});

	it('MA-37 AC3: Hide amounts masks every amount, the file’s own words included', async () => {
		const messages = await conversation((fake) =>
			fake.send({
				id: 's1',
				text: 'Here’s this week’s online estimate',
				file: { name: 'Home-estimate.png', meta: 'Screenshot · 391 KB' },
				upload: upload('Home-estimate.png', 'image/png', 391)
			})
		);
		const shown = bare(draw(messages));
		expect(shown).toMatch(/Estimated value £\d/);
		expect(shown).toMatch(/£[\d,]+ more/);
		const hidden = bare(draw(messages, true));
		expect(hidden).not.toMatch(/[£₹]\d/);
		expect(hidden).toContain(`Estimated value £${MASK}`);
		expect(hidden).toContain(MASK);
	});

	it('MA-372 AC2: the quoted words, the file’s and the question’s, hide a bare amount too, drawn so a screen reader hears “hidden” (R1-f6)', async () => {
		const messages = await conversation((fake) =>
			fake.send({
				id: 'f1',
				text: 'Add this one to my holdings',
				file: { name: 'Balanced-factsheet.pdf', meta: 'PDF · 486 KB' },
				upload: upload('Balanced-factsheet.pdf', 'application/pdf', 486)
			})
		);
		// the factsheet's quoted words, with a bare count of units and a figure in rupees in words put in their place
		const quoted = messages.map((m) => ({
			...m,
			...(m.cards
				? {
						cards: m.cards.map((c) => {
							if (!isDraftCard(c) || !c.body.source || !c.body.question?.words) return c;
							const [first, ...rest] = c.body.source.lines;
							if (!first) return c;
							return {
								...c,
								body: {
									...c.body,
									question: { ...c.body.question, words: { ...c.body.question.words, text: 'Units 6,437.512 units' } },
									source: { ...c.body.source, lines: [{ ...first, words: 'Valued at 4500 rupees' }, ...rest] }
								}
							};
						})
					}
				: {})
		}));
		const shown = bare(draw(quoted));
		expect(shown).toContain('Units 6,437.512 units');
		expect(shown).toContain('Valued at 4500 rupees');
		const html = stripAll(draw(quoted, true), /<!--[^>]*-->/g);
		const hidden = bare(html);
		expect(hidden).toContain(`Units ${MASK} units`);
		expect(hidden).toContain(`Valued at ${MASK} rupees`);
		expect(html).toContain(`<q>Units <span role="img" aria-label="hidden">${MASK}</span> units</q>`);
		expect(html).toContain(`<q>Valued at <span role="img" aria-label="hidden">${MASK}</span> rupees</q>`);
	});

	it('MA-37 AC7: saved, Source opens the file you sent, and the card says it is in the audit log', async () => {
		const estimate = (fake: FakeTransport) =>
			fake.send({
				id: 's1',
				text: 'Here’s Home’s estimate',
				file: { name: 'Home-estimate.png', meta: 'Screenshot · 391 KB' },
				upload: upload('Home-estimate.png', 'image/png', 391)
			});
		const ready = bare(draw(await conversation(estimate)));
		expect(ready).toContain('Details and technical');
		expect(ready).toContain('ready');
		const saved = draw(await conversation(estimate, (fake) => fake.tap('s1.file', 'confirm')));
		const words = bare(saved);
		expect(words).toContain('New value · saved');
		expect(words).toContain('Source opens the file you sent');
		expect(words).toMatch(/Value £[\d,]+became£[\d,]+/);
		expect(words).not.toMatch(/Value (£[\d,]+)became\1/);
		expect(words).toContain('Saved · in the audit log');
		expect(saved).toContain(`data-testid="${TestIDs.chatFileOpen}"`);
		expect(words).not.toContain('What the file says');
	});
});

describe('MA-37 AC5 and AC6: replies when a file is not read', () => {
	it('MA-37 AC5: a file sent before: the reply’s amount is masked with Hide amounts', async () => {
		const messages = await conversation((fake) =>
			fake.send({
				id: 'd1',
				text: '',
				file: { name: 'Aviva-pension-Sep-2026.pdf', meta: 'PDF · 148 KB' },
				upload: upload('Aviva-pension-Sep-2026.pdf', 'application/pdf', 148)
			})
		);
		expect(bare(draw(messages))).toMatch(/at £[\d,]+ at/);
		const hidden = bare(draw(messages, true));
		expect(hidden).toContain(`at £${MASK} at`);
		expect(hidden).toContain('Same file · nothing saved');
		expect(hidden).toContain('Open it in Files');
	});

	const unread = (canRead: boolean): FileDetail => ({
		id: 'told',
		name: 'SIPP-Vanguard-Nov.png',
		tile: '',
		picture: true,
		facts: 'Screenshot · 1170 × 2532 · 402 KB',
		sent: 'Sent by Mashu in the chat · Wed 2 Dec, 10:12',
		kind: 'Screenshot',
		pages: [],
		shape: '1170 × 2532',
		facts2: [{ label: 'Read by', value: 'Not read yet · Mashu is not an admin' }],
		fed: { title: 'What it fed', text: 'Nothing yet' },
		openings: [],
		openingsTitle: 'Not opened yet',
		read: { by: 'not read yet', lines: [] },
		viewerFacts: '',
		unread: { text: 'Only an admin reads a file into a card.', canRead }
	});

	it('MA-37 AC6: Read it into a card is an admin’s alone: a member never sees it', () => {
		const admin = render(FileCardCase, { props: { file: unread(true) } }).body;
		expect(admin).toContain(`data-testid="${TestIDs.auditFileRead}"`);
		expect(bare(admin)).toContain('Read it into a card');
		expect(bare(admin)).toContain('The chat opens with a card from this file. Nothing is saved until you tap Confirm.');
		const member = render(FileCardCase, { props: { file: unread(false) } }).body;
		expect(member).not.toContain(TestIDs.auditFileRead);
		expect(bare(member)).toContain('Nothing yet');
		expect(bare(member)).toContain('Only an admin reads a file into a card.');
		// what a file fed names its amount: masked under Hide amounts
		const fed = {
			...unread(true),
			unread: undefined,
			fed: { title: 'What it fed', text: 'Home valued at £428,000', row: 9 }
		};
		expect(bare(render(FileCardCase, { props: { file: fed } }).body)).toContain('£428,000');
		const masked = bare(render(FileCardCase, { props: { file: fed, hidden: true } }).body);
		expect(masked).toContain(`Home valued at £${MASK}`);
		expect(masked).not.toContain('428');
		// a page with no Read it into a card to give draws no button either
		expect(render(FileCardCase, { props: { file: unread(true), read: false } }).body).not.toContain(
			TestIDs.auditFileRead
		);
	});
});

describe('MA-37 AC4: the composer as a password field for one ask', () => {
	/** The composer while `secret` is the ask (its turn and its file), Show left on for the ask `shownFor`. */
	const field = (secret: SecretAsk | undefined, shownFor?: string) => {
		const html = render(Composer, {
			props: {
				placeholder: 'Ask MyPaisa',
				streaming: false,
				attachment: undefined,
				onSend: () => undefined,
				onStop: () => undefined,
				secret,
				shownFor
			}
		}).body;
		return { input: tagWith(html, TestIDs.chatFilePassword), show: tagWith(html, TestIDs.chatFileShow) };
	};
	const ask = (file: string, turn: string): SecretAsk => ({ turn, file });
	/** The opening tag of the element with the test id, as rendered. */
	const tagWith = (html: string, id: string): string | undefined => {
		const at = html.indexOf(`data-testid="${id}"`);
		return at === -1 ? undefined : html.slice(html.lastIndexOf('<', at), html.indexOf('>', at) + 1);
	};
	const typeOf = (input: string | undefined) => /\btype="(\w+)"/.exec(input ?? '')?.[1];

	it('MA-37 AC4: asked, revealed, left, then the next locked PDF asked: its password is dots again (R1-f50)', () => {
		// asked: dots
		expect(typeOf(field(ask('SBI-PPF-statement.pdf', 'p1')).input)).toBe('password');
		// Show, for this ask: the words
		const shown = field(ask('SBI-PPF-statement.pdf', 'p1'), 'p1');
		expect(typeOf(shown.input)).toBe('text');
		expect(shown.show).toContain('aria-pressed="true"');
		// Don't read it: the composer is its own again
		expect(field(undefined, 'p1').input).toBeUndefined();
		// the next locked PDF: Show was for the last ask, so this one is dots
		const next = field(ask('HDFC-statement.pdf', 'p2'), 'p1');
		expect(typeOf(next.input)).toBe('password');
		expect(next.show).toContain('aria-pressed="false"');
	});

	it('MA-37 AC4: a wrong password asks again on its own turn: dots, even for the same file (R1-f50)', () => {
		expect(typeOf(field(ask('SBI-PPF-statement.pdf', 'p1.wrong.1'), 'p1').input)).toBe('password');
	});

	it('MA-37 AC4: the same statement asked, shown, left, then sent again: its new ask is dots, as the chat gives it (R1-f50)', async () => {
		// the chat as ChatPanel reads it: the ask from the conversation, given to the composer whole
		const c = live();
		const statement = (kb: number) => (fake: FakeTransport) =>
			fake.send({
				id: `p${String(kb)}`,
				text: '',
				file: { name: 'SBI-PPF-statement.pdf', meta: `PDF · ${String(kb)} KB` },
				upload: upload('SBI-PPF-statement.pdf', 'application/pdf', kb)
			});
		await c.step(statement(96));
		const first = secretAsked(c.messages);
		expect(first).toEqual({ turn: 'p96', file: 'SBI-PPF-statement.pdf' });
		expect(typeOf(field(first).input)).toBe('password');
		// Show, as its button does
		const shownFor = showTapped(first, undefined);
		expect(typeOf(field(first, shownFor).input)).toBe('text');
		// Don't read it: a chip, which sends no password, so Show is left on for the ask it answered
		await c.step((fake) => fake.choose('p96', 'file.leave'));
		expect(secretAsked(c.messages)).toBeUndefined();
		expect(field(secretAsked(c.messages), shownFor).input).toBeUndefined();
		// the same statement again, saved at another size: kept, and asked for once more, on its own turn
		await c.step(statement(120));
		const again = secretAsked(c.messages);
		expect(again).toEqual({ turn: 'p120', file: first?.file });
		const next = field(again, shownFor);
		expect(typeOf(next.input)).toBe('password');
		expect(next.show).toContain('aria-pressed="false"');
		expect(revealed(again, shownFor)).toBe(false);
	});

	it('MA-37 AC4: Show is one fixed name, pressed or not', () => {
		for (const shownFor of [undefined, 'p1']) {
			const { show } = field(ask('SBI-PPF-statement.pdf', 'p1'), shownFor);
			expect(show).toContain('aria-label="Show the password"');
			expect(show).toContain(`aria-pressed="${String(shownFor !== undefined)}"`);
		}
	});
});
