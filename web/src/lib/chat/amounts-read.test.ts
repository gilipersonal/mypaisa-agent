/** MA-372 AC2 (R1-f2, R1-f4): with Hide amounts on, a member's own message hides every amount the chat read in it, where it
 * stands, through the real fake transport: each reader's own accepted forms are typed, the reader itself says which it
 * accepts, and the member's bubble as the chat draws it must show no digit of the figure. */
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { isQuestionCard } from '#lib/cards/flow.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { nonAdmins } from '#lib/stub/oracle.ts';
import { amountIn } from '#lib/stub/register.ts';
import MessageCase from '#lib/components/chat/MessageCase.svelte';
import { FakeTransport, PREVIEW_REPLY, type Clock } from './fake.ts';
import { amountOf } from './flows.ts';
import { applyFrame, emptyTimeline, type ChatMessage, type Timeline } from './timeline.ts';
import type { CardAction } from './transport.ts';

/** A clock that moves only when told: `flush` lets the short waits pass. */
function clock(): Clock & { flush(): void } {
	let now = Date.UTC(2026, 11, 2, 9, 40);
	let jobs: { at: number; fn: () => void; live: boolean }[] = [];
	return {
		now: () => new Date(now),
		later(fn, ms) {
			const job = { at: now + ms, fn, live: true };
			jobs.push(job);
			return () => (job.live = false);
		},
		flush() {
			for (;;) {
				const due = jobs.filter((j) => j.live && j.at <= now + 60_000).sort((a, b) => a.at - b.at)[0];
				if (!due) break;
				due.live = false;
				now = Math.max(now, due.at);
				due.fn();
			}
			jobs = jobs.filter((j) => j.live);
		}
	};
}

function rig(me?: string) {
	const c = clock();
	const fake = new FakeTransport(c, 1, 1, new StubHousehold(me ? { me } : {}));
	let timeline: Timeline = emptyTimeline();
	fake.connect((f) => {
		timeline = applyFrame(timeline, f, () => c.now());
	});
	let n = 0;
	const r = {
		get timeline() {
			return timeline;
		},
		async say(text: string) {
			n += 1;
			const id = `m${String(n)}`;
			await fake.send({ id, text });
			c.flush();
			return id;
		},
		/** Taps an answer on the newest open guided question. */
		async tap(answer: string) {
			const card = timeline.messages
				.flatMap((m) => m.cards ?? [])
				.filter(isQuestionCard)
				.findLast((q) => q.body.state === 'open');
			if (!card) throw new Error('no open question');
			await fake.tap(card.id, `flow.${answer}` as CardAction);
			c.flush();
		},
		async chip(turn: string, chip: string) {
			await fake.choose(turn, chip);
			c.flush();
		},
		member: (id: string) => timeline.messages.find((m) => m.role === 'member' && m.id === id),
		/** The agent's answer to a message: its words and how many cards it holds. */
		reply: (id: string) => timeline.messages.find((m) => m.role === 'agent' && m.id === id)
	};
	return r;
}

/** Removes every match, again and again until none is left. */
function stripAll(s: string, pattern: RegExp): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, '');
	}
	return out;
}
/** The member's bubble as the chat draws it, Hide amounts on or off: its words, tags taken out. */
function bubble(m: ChatMessage | undefined, hidden: boolean): string {
	if (!m) throw new Error('no such message');
	const html = render(MessageCase, { props: { message: m, hidden } }).body;
	const me = /<div class="me">(.*?)<\/div>/s.exec(html)?.[1] ?? '';
	return stripAll(stripAll(me, /<!--[^>]*-->/g), /<[^>]+>/g).trim();
}
/** Every pairing of the parts, as one form each. */
const forms = (...parts: readonly (readonly string[])[]): string[] =>
	parts.reduce<string[]>((all, part) => all.flatMap((a) => part.map((p) => a + p)), ['']);

/** The figure a reader read, its digits alone: none of them may show. */
const digitsOf = (text: string) => /\d/.test(text);

describe('MA-372 AC2: the member’s message hides each amount the chat read in it, with Hide amounts on', () => {
	it('MA-372 AC2: “I put / invested / bought / sold / paid in …”: every form the flow starts on is hidden in the message (R1-f2)', async () => {
		const amounts = ['20000 rupees', '20000 rs', '20,000 Rs.', '200 pounds', '20000.50 rs', '£200', '₹20,000'];
		const said = [
			...forms(['I put ', 'I invested ', 'I paid in '], amounts, [' into Balanced', ' into Balanced today']),
			...forms(['I bought ', 'I sold '], amounts, [' of Balanced', ' of Balanced yesterday'])
		];
		expect(said.length).toBeGreaterThan(50);
		for (const words of said) {
			const r = rig();
			const id = await r.say(words);
			// the flow read it (a card asks or confirms), not the preview reply
			expect(r.reply(id)?.text, words).not.toBe(PREVIEW_REPLY);
			expect(r.reply(id)?.cards?.length, words).toBeGreaterThan(0);
			expect(r.member(id)?.amounts?.length, words).toBe(1);
			expect(digitsOf(bubble(r.member(id), true)), `${words} → ${bubble(r.member(id), true)}`).toBe(false);
			expect(bubble(r.member(id), false)).toBe(words);
		}
	});

	it('MA-372 AC2: a member who is not an admin is refused, and the figure in the words is hidden all the same (R1-f2)', async () => {
		const [member] = nonAdmins();
		for (const words of ['I bought 20000 rs of Balanced today', 'I put 200 pounds into Balanced']) {
			const r = rig(member?.id);
			const id = await r.say(words);
			expect(r.reply(id)?.cards?.length).toBeGreaterThan(0);
			expect(r.member(id)?.amounts?.length, words).toBe(1);
			expect(digitsOf(bubble(r.member(id), true)), bubble(r.member(id), true)).toBe(false);
		}
	});

	it('MA-372 AC2: the answer to How much?: every form amountOf reads is hidden, “14805 rs” and the bare figure among them (R1-f2)', async () => {
		const typed = forms(
			['', '£', '₹'],
			['14805', '14,805', '14805.5', '14805.50', '1,48,050'],
			['', ' rs', 'rs', ' Rs.', ' rupees', ' pounds']
		);
		const read = typed.filter((t) => amountOf(t) !== undefined);
		expect(read.length).toBeGreaterThan(50);
		expect(read).toContain('14805 rs');
		expect(read).toContain('14805');
		for (const words of read) {
			const r = rig();
			await r.say('I want to log a transaction');
			await r.tap('bought');
			await r.tap('infosys');
			const id = await r.say(words);
			expect(r.member(id)?.amounts?.length, words).toBe(1);
			expect(digitsOf(bubble(r.member(id), true)), `${words} → ${bubble(r.member(id), true)}`).toBe(false);
			expect(bubble(r.member(id), false)).toBe(words);
		}
	});

	it('MA-372 AC2: a balance in Monzo, said in the words the register reads, is hidden (R1-f2)', async () => {
		const said = forms(
			['', 'I have ', 'Put '],
			['5000', '5,000', '5000.50', '£5,000', '₹5000'],
			[' in Monzo savings', ' in Monzo', ' in monzo']
		);
		for (const words of said) {
			const r = rig();
			const id = await r.say(words);
			expect(r.reply(id)?.text, words).not.toBe(PREVIEW_REPLY);
			expect(digitsOf(bubble(r.member(id), true)), `${words} → ${bubble(r.member(id), true)}`).toBe(false);
		}
	});

	it('MA-372 AC2: the Wise balance: every form amountIn reads is hidden, “it is 2600” among them (R1-f2)', async () => {
		const typed = forms(
			['', 'it is ', 'about ', 'it’s '],
			['2600', '2,600', '2600.50', '$2,600', '2.6k', '2.6 k'],
			['', ' dollars', ' in all']
		);
		const read = typed.filter((t) => amountIn(t) !== undefined);
		expect(read).toContain('it is 2600');
		expect(read.length).toBeGreaterThan(50);
		for (const words of read) {
			const r = rig();
			const turn = await r.say('My dollar account at Wise');
			expect(r.reply(turn)?.cards?.length).toBe(1);
			const id = await r.say(words);
			expect(r.member(id)?.amounts?.length, words).toBe(1);
			expect(digitsOf(bubble(r.member(id), true)), `${words} → ${bubble(r.member(id), true)}`).toBe(false);
			expect(bubble(r.member(id), false)).toBe(words);
		}
	});

	it('MA-372 AC2: a figure the chat did not read as money stays: the rent day “5” (R1-f4)', async () => {
		const r = rig();
		const turn = await r.say(
			'Our flat in Pune, half each. Valued at 1.1 crore in January, bought July 2015 for 65 lakh, rented at 18k a month.'
		);
		expect(r.reply(turn)?.cards?.length).toBe(1);
		const id = await r.say('5');
		expect(JSON.stringify(r.reply(turn)?.cards)).toContain('the 5th of each month');
		expect(r.member(id)?.amounts).toBeUndefined();
		expect(bubble(r.member(id), true)).toBe('5');
	});

	it('MA-372 AC2: the mark is where the figure stands, and with Hide amounts off the words are drawn as typed (R1-f2)', async () => {
		const r = rig();
		const id = await r.say('I bought 20000 rs of Balanced today');
		const read = r.member(id)?.amounts;
		expect(read).toEqual([{ from: 9, to: 14 }]);
		expect(bubble(r.member(id), false)).toBe('I bought 20000 rs of Balanced today');
		expect(bubble(r.member(id), true)).toBe('I bought •••• rs of Balanced today');
	});
});
