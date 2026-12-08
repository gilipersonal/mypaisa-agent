import { describe, expect, it } from 'vitest';
import type { StreamFrame } from '#lib/api/stream.ts';
import { isDraftCard } from '#lib/cards/draft.ts';
import { APP_HOSTS, isAddressCard, isAppAddress, isConfirmCard, isFigureCard } from '#lib/cards/kinds.ts';
import type { CardEnvelope } from '#lib/cards/types.ts';
import { cardTarget } from '#lib/components/shell/nav.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { adminOf, assetOf, nameOf } from '#lib/stub/oracle.ts';
import { FakeTransport, PREVIEW_REPLY, RECORD_REPLY, WEB_ADDRESS, WEB_REPLY, type Clock } from './fake.ts';
import { applyFrame, emptyTimeline, type Timeline } from './timeline.ts';

/** A clock that runs only when told. */
function manual(): Clock & { run(): void } {
	let queue: { fn: () => void; live: boolean }[] = [];
	return {
		now: () => new Date('2026-12-02T09:40:00Z'),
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

/** The chat over the stub household, or with none (`null`), as the tests of the bare transport run it. */
function rig(household: StubHousehold | null = new StubHousehold()) {
	const clock = manual();
	const fake = new FakeTransport(clock, 1, 1, household ?? undefined, undefined, undefined);
	let timeline: Timeline = emptyTimeline();
	fake.connect((f: StreamFrame) => {
		timeline = applyFrame(timeline, f, () => clock.now());
	});
	const ask = async (text: string) => {
		await fake.send({ id: `m${String(timeline.messages.length)}`, text });
		clock.run();
		return timeline.messages.at(-1);
	};
	return { clock, fake, ask, timeline: () => timeline };
}

/** Where a card's foot row goes, as the shell reads it. */
const goesTo = (card: CardEnvelope | undefined) => {
	const link = card && (isConfirmCard(card) || isFigureCard(card) || isDraftCard(card)) ? card.body.link : undefined;
	return link ? { label: link.label, to: cardTarget(link.page) } : undefined;
};

describe('MA-80 AC2: a card about a record opens its page at that record', () => {
	it('the saved card opens the new savings on Assets; the card waiting for Confirm has no row yet', async () => {
		const h = new StubHousehold();
		const r = rig(h);
		await r.ask('£5,000 in Monzo savings');
		await r.fake.choose('m0', adminOf().id);
		r.clock.run();
		const draft = () =>
			r
				.timeline()
				.messages.flatMap((m) => m.cards ?? [])
				.findLast(isDraftCard);
		expect(goesTo(draft())).toBeUndefined();
		await r.fake.tap(draft()?.id ?? '', 'confirm');
		r.clock.run();
		expect(draft()?.body.state).toBe('saved');
		expect(goesTo(draft())).toEqual({ label: 'Open it on Assets', to: { page: 'assets', id: 'monzo_savings' } });
		expect(h.assets.some((a) => a.id === 'monzo_savings')).toBe(true);
	});

	it('so does the bare transport’s Confirm card, once saved', async () => {
		const r = rig(null);
		await r.ask('£5,000 in Monzo savings');
		await r.fake.choose('m0', adminOf().id);
		r.clock.run();
		const open = r.timeline().messages.at(-1)?.cards?.[0];
		expect(goesTo(open)).toBeUndefined();
		await r.fake.tap(open?.id ?? '', 'confirm');
		r.clock.run();
		const saved = r.timeline().messages.find((m) => m.cards)?.cards?.[0];
		expect(goesTo(saved)).toEqual({ label: 'Open it on Assets', to: { page: 'assets', id: 'monzo_savings' } });
	});

	it('the answer a record’s Ask gets is its figure, with the row that opens it at the record', async () => {
		const r = rig();
		const fund = await r.ask('How is Parag Parikh Flexi Cap doing?');
		expect(fund?.text).toBe(RECORD_REPLY);
		const card = fund?.cards?.[0];
		expect(card && isFigureCard(card) ? card.body : undefined).toMatchObject({
			over: `Mutual fund · India · ${nameOf(assetOf('ppfas').owners[0]?.[0] ?? '')}’s`,
			title: 'Parag Parikh Flexi Cap',
			value: { currency: 'INR' }
		});
		expect(goesTo(card)).toEqual({ label: 'Open it on Assets', to: { page: 'assets', id: 'ppfas' } });

		const loan = await r.ask('How much is left on Home loan · HDFC, and when does it end?');
		expect(goesTo(loan?.cards?.[0])).toEqual({ label: 'Open it on Debts', to: { page: 'debts', id: 'hdfc' } });
	});

	it('MA-380 AC2: a record three members hold reads with all three names, a third each, never as halves', async () => {
		const flat = assetOf('property_1');
		expect(flat.owners).toHaveLength(3);
		const card = (await rig().ask(`How is ${flat.name} doing?`))?.cards?.[0];
		const names = flat.owners.map(([id]) => nameOf(id));
		const over = card && isFigureCard(card) ? card.body.over : '';
		expect(over.endsWith(` · ${names[0] ?? ''}, ${names[1] ?? ''} and ${names[2] ?? ''}, a third each`)).toBe(true);
		expect(over).not.toContain('half');
	});

	it('a figure about a page opens that page: net worth and what is liquid are Home’s', async () => {
		const r = rig();
		expect(goesTo((await r.ask('What moved our net worth today?'))?.cards?.[0])).toEqual({
			label: 'Open it on Home',
			to: { page: 'home' }
		});
		expect(goesTo((await r.ask('What can we get at quickly now?'))?.cards?.[0])?.to).toEqual({ page: 'home' });
	});

	it('a name it does not know, or no household to read, gets the preview’s answer and no card', async () => {
		expect((await rig().ask('How is the moon doing?'))?.text).toBe(PREVIEW_REPLY);
		const none = await rig(null).ask('How is Parag Parikh Flexi Cap doing?');
		expect(none?.text).toBe(PREVIEW_REPLY);
		expect(none?.cards ?? []).toHaveLength(0);
	});

	it('tapping the row says nothing in the conversation: the door goes to the page', async () => {
		const r = rig();
		const msg = await r.ask('How is Parag Parikh Flexi Cap doing?');
		const before = r.timeline().messages.length;
		await r.fake.tap(msg?.cards?.[0]?.id ?? '', 'go.assets/ppfas');
		r.clock.run();
		expect(r.timeline().messages).toHaveLength(before);
	});
});

describe('MA-80 AC3: /web, typed in the web chat, replies with the web app’s address and a way to copy it', () => {
	it('answers with the address card, its foot row copying the address', async () => {
		const reply = await rig().ask('/web');
		expect(reply?.text).toBe(WEB_REPLY);
		const card = reply?.cards?.[0];
		expect(card && isAddressCard(card)).toBe(true);
		expect(card?.body).toEqual({
			over: 'The web app',
			address: WEB_ADDRESS,
			text: 'You are on it now. On a laptop or another phone, open this address and sign in with your passkey or Google.',
			note: 'The same household, the same chat and the same Hide amounts.',
			copy: 'Copy the address'
		});
		expect(WEB_ADDRESS).toBe('dashboard.mypaisapp.com');
		expect((await rig(null).ask('/WEB'))?.text).toBe(WEB_REPLY);
	});

	it('refuses an address card it cannot draw safely: a missing field, or an address that is not a host', () => {
		const env = (body: unknown): CardEnvelope => ({ type: 'address', version: 1, id: 'a', fallback: '', body });
		const good = { over: 'The web app', address: 'dashboard.mypaisapp.com', text: 't', note: 'n', copy: 'c' };
		expect(isAddressCard(env(good))).toBe(true);
		expect(isAddressCard(env({ ...good, copy: undefined }))).toBe(false);
		expect(isAddressCard(env({ ...good, address: 'javascript:alert(1)' }))).toBe(false);
		expect(isAddressCard(env({ ...good, address: 'evil.com/x' }))).toBe(false);
		expect(isAddressCard(env(null))).toBe(false);
		expect(isAddressCard({ ...env(good), type: 'figure' })).toBe(false);
	});

	it('shows only the web app’s own hosts, so a card cannot send the member to sign in somewhere else', () => {
		const env = (address: unknown): CardEnvelope => ({
			type: 'address',
			version: 1,
			id: 'a',
			fallback: '',
			body: { over: 'The web app', address, text: 't', note: 'n', copy: 'c' }
		});
		expect(APP_HOSTS).toEqual(['dashboard.mypaisapp.com', 'dashboard-dev.mypaisapp.com']);
		expect(isAddressCard(env('dashboard.mypaisapp.com'))).toBe(true);
		expect(isAddressCard(env('dashboard-dev.mypaisapp.com'))).toBe(true);
		for (const address of [
			'mypaisapp-signin.com',
			'dashboard.mypaisapp.com.evil.com',
			'mypaisapp.com.evil.com',
			'dashboard.mypaisapp.co',
			'dashboard-mypaisapp.com',
			'evil.mypaisapp.com',
			'mypaisapp.com',
			'api.mypaisapp.com',
			'login.dashboard.mypaisapp.com',
			'DASHBOARD.mypaisapp.com.evil.com',
			'dashboard.mypaisapp.com/x',
			'dashboard.mypaisapp.com:443',
			'dashboard.mypaisapp.com.',
			' dashboard.mypaisapp.com',
			'dashboard.mypaisapp.com\n',
			'user@dashboard.mypaisapp.com',
			'https://dashboard.mypaisapp.com',
			'',
			42
		])
			expect(isAddressCard(env(address)), String(address)).toBe(false);
	});

	it('shows localhost only in a dev build: a production build refuses it', () => {
		const env = (address: string): CardEnvelope => ({
			type: 'address',
			version: 1,
			id: 'a',
			fallback: '',
			body: { over: 'The web app', address, text: 't', note: 'n', copy: 'c' }
		});
		expect(isAddressCard(env('localhost:5182'))).toBe(false);
		expect(isAddressCard(env('localhost'), false)).toBe(false);
		expect(isAddressCard(env('localhost:5182'), true)).toBe(true);
		expect(isAddressCard(env('localhost'), true)).toBe(true);
		expect(isAddressCard(env('localhost.evil.com'), true)).toBe(false);
		expect(isAddressCard(env('localhost:5182/x'), true)).toBe(false);
		expect(isAddressCard(env('localhost:123456'), true)).toBe(false);
		expect(isAddressCard(env('127.0.0.1:5182'), true)).toBe(false);
		expect(isAppAddress('dashboard.mypaisapp.com', true)).toBe(true);
	});

	it('a figure card with a malformed row or title is refused', () => {
		const env = (body: unknown): CardEnvelope => ({ type: 'figure', version: 1, id: 'f', fallback: '', body });
		const good = { over: 'o', value: { amount: '1', currency: 'GBP' }, source: 's' };
		expect(isFigureCard(env({ ...good, link: { label: 'Open it on Home', page: 'home' }, title: 'T' }))).toBe(true);
		expect(isFigureCard(env({ ...good, link: { label: 'x' } }))).toBe(false);
		expect(isFigureCard(env({ ...good, title: 3 }))).toBe(false);
	});
});
