/** MA-35 AC2 (picked b1): the chips above the composer follow the conversation: four at most, Help always last. */
import { describe, expect, it } from 'vitest';
import { StubHousehold } from '#lib/stub/household.ts';
import { nameOf as partName } from '#lib/stub/record-parts.ts';
import { adminOf, nonAdmins } from '#lib/stub/oracle.ts';
import { HELP_CHIP, MAX_CHIPS, askAboutOf, suggestionsFor } from './chips.ts';
import { applyFrame, emptyTimeline, type ChatMessage } from './timeline.ts';

const agent = (follow?: ChatMessage['follow']): ChatMessage => ({
	id: 'a',
	role: 'agent',
	at: '2026-12-02T09:40:00Z',
	text: 'x',
	phase: 'done',
	...(follow ? { follow } : {})
});
const labels = (m: ChatMessage[], admin: boolean, paused = false, askAbout?: { label: string; run: string }) =>
	suggestionsFor(m, { admin, paused, askAbout }).map((s) => s.label);

describe('MA-35 AC2: the shortcut chips', () => {
	it('MA-35 AC2: an admin’s everyday chips: Net worth, What’s due, Add anything, Help', () => {
		expect(labels([], true)).toEqual(['Net worth', 'What’s due', 'Add anything', 'Help']);
		expect(suggestionsFor([], { admin: true, paused: false }).find((s) => s.label === 'Add anything')?.run).toBe(
			'chat.add'
		);
	});

	it('MA-35 AC2: a member who is not an admin only asks: Ask about one of her holdings in place of Add', () => {
		const ask = { label: 'Ask about X', run: 'How is X doing?' };
		expect(labels([], false, false, ask)).toEqual(['Net worth', 'What’s due', 'Ask about X', 'Help']);
		expect(labels([], false)).toEqual(['Net worth', 'What’s due', 'Help']);
	});

	it('MA-35 AC2: while paused, Resume leads for an admin; a member gets no Resume', () => {
		const chips = suggestionsFor([agent()], { admin: true, paused: true });
		expect(chips.map((s) => [s.label, s.lead ?? false])).toEqual([
			['Resume', true],
			['Net worth', false],
			['What’s due', false],
			['Help', false]
		]);
		expect(labels([agent()], false, true)).toEqual(['Net worth', 'What’s due', 'Help']);
	});

	it('MA-35 AC2: a reply’s own chips lead, four at most with Help last, and a member never gets one that acts', () => {
		const follow = [
			{ label: 'Log money into it', run: 'Log money into Balanced' },
			{ label: 'Update its value', run: "Update Balanced's value", icon: 'pencil' },
			{ label: 'Net worth', run: 'What’s our net worth?' },
			{ label: 'One too many', run: 'x' },
			{ label: 'Help', run: 'Help' }
		];
		const chips = suggestionsFor([agent(follow)], { admin: true, paused: false });
		expect(chips).toHaveLength(MAX_CHIPS);
		expect(chips.map((s) => s.label)).toEqual(['Log money into it', 'Update its value', 'Net worth', 'Help']);
		expect(chips[0]?.icon).toBe('message');
		expect(chips.at(-1)).toEqual(HELP_CHIP);
		expect(labels([agent(follow)], false)).toEqual(['Net worth', 'One too many', 'Help']);
	});

	it('MA-35 AC2: a member’s Ask about is one of the household’s holdings, her own first, from the records', () => {
		const member = nonAdmins()[0] ?? adminOf();
		const h = new StubHousehold({ me: member.id });
		const ask = askAboutOf(h);
		const mine = h.assets.find((a) => ask?.label === `Ask about ${partName(a)}`);
		expect(ask?.run).toBe(`How is ${mine ? partName(mine) : ''} doing?`);
		expect(mine?.owners.some(([id]) => id === member.id)).toBe(true);
		expect(askAboutOf(new StubHousehold({ empty: true }))).toBeUndefined();
	});
});

describe('MA-35 AC2: a reply carries its chips on the stream', () => {
	it('MA-35 AC2: the timeline keeps a reply’s follow chips, dropping any it cannot read', () => {
		const t = applyFrame(emptyTimeline(), {
			id: 1,
			event: 'message',
			data: {
				id: 'a',
				role: 'agent',
				text: 'x',
				follow: [{ label: 'Resume', run: 'Resume', icon: 'play', lead: true }, { label: 'No run' }, 'junk']
			}
		});
		expect(t.messages[0]?.follow).toEqual([{ label: 'Resume', run: 'Resume', icon: 'play', lead: true }]);
		const none = applyFrame(emptyTimeline(), {
			id: 1,
			event: 'message',
			data: { id: 'a', role: 'agent', text: 'x', follow: [{ label: 'No run' }] }
		});
		expect(none.messages[0]?.follow).toBeUndefined();
		const notList = applyFrame(emptyTimeline(), {
			id: 1,
			event: 'message',
			data: { id: 'a', role: 'agent', text: 'x', follow: 'x' }
		});
		expect(notList.messages[0]?.follow).toBeUndefined();
	});
});
