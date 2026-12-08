import { describe, expect, it } from 'vitest';
import { isPortfolioCard } from '#lib/cards/portfolio.ts';
import type { CardEnvelope } from '#lib/cards/types.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { FakeTransport, type Clock } from './fake.ts';
import { PORTFOLIO_ASK, portfolioCard } from './portfolio.ts';
import { applyFrame, emptyTimeline, type Timeline } from './timeline.ts';

/** A clock that runs only when told. */
function manual(): Clock & { run(): void } {
	let queue: (() => void)[] = [];
	return {
		now: () => new Date('2026-12-02T09:40:00Z'),
		later(fn) {
			queue.push(fn);
			return () => undefined;
		},
		run() {
			for (let i = 0; i < 50 && queue.length > 0; i += 1) {
				const jobs = queue;
				queue = [];
				for (const job of jobs) job();
			}
		}
	};
}

const env = (type: string, body: unknown): CardEnvelope => ({ type, version: 1, id: 'c', fallback: 'x', body });

describe('MA-36 AC5: the Portfolio card in the chat', () => {
	it('MA-36 AC5: the chip’s question or a typed “portfolio” brings the card, and nothing else does', async () => {
		expect(PORTFOLIO_ASK.test('How are our investments doing?')).toBe(true);
		expect(PORTFOLIO_ASK.test('portfolio')).toBe(true);
		expect(PORTFOLIO_ASK.test('Show me my Portfolio')).toBe(true);
		expect(PORTFOLIO_ASK.test('How are my holdings now')).toBe(true);
		expect(PORTFOLIO_ASK.test('I put £200 into Balanced today')).toBe(false);
		expect(PORTFOLIO_ASK.test('What’s our net worth?')).toBe(false);

		const clock = manual();
		const fake = new FakeTransport(clock, 1, 1, new StubHousehold());
		let timeline: Timeline = emptyTimeline();
		fake.connect((f) => {
			timeline = applyFrame(timeline, f, () => clock.now());
		});
		clock.run();
		await fake.send({ id: 'm1', text: 'portfolio' });
		clock.run();
		const reply = timeline.messages.at(-1);
		expect(reply).toMatchObject({ role: 'agent', text: '' });
		const card = reply?.cards?.[0];
		expect(card && isPortfolioCard(card)).toBe(true);
		expect(card?.fallback).toBe(
			'Portfolio, Tue 1 Dec close: £181,267 across 32 holdings, down £7 on Tuesday. Open Assets for each one.'
		);
		// Open Assets is the door's (MA-80): the conversation says nothing
		await fake.tap(card?.id ?? '', 'go.assets');
		clock.run();
		expect(timeline.messages).toHaveLength(2);
	});

	it('MA-36 AC5: the card carries no figure of its own: the agent names the holdings, the door reads them', () => {
		const card = portfolioCard('t1', undefined);
		expect(card).toMatchObject({ type: 'portfolio', id: 't1.portfolio', body: { holdings: 'investments' } });
		expect(card.fallback).toBe('Portfolio: the holdings, valued at the day’s close.');
		expect(isPortfolioCard(env('portfolio', { holdings: 'investments' }))).toBe(true);
		expect(isPortfolioCard(env('portfolio', { holdings: 'pensions' }))).toBe(false);
		expect(isPortfolioCard(env('portfolio', null))).toBe(false);
		expect(isPortfolioCard(env('figure', { holdings: 'investments' }))).toBe(false);
	});
});
