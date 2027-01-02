import { describe, expect, it } from 'vitest';
import { ApiError } from '#lib/api/client.ts';
import type { KeyValue } from '#lib/chat/outbox.ts';
import { adminOf } from '#lib/stub/oracle.ts';
import { CorrectionOutbox, refusalWords, type PendingCorrection } from './correct-outbox.ts';

/** The member who saved each correction: the household's admin. */
const ADMIN = adminOf().id;

function memory(): KeyValue & { data: Map<string, string> } {
	const data = new Map<string, string>();
	return {
		data,
		getItem: (k) => data.get(k) ?? null,
		setItem: (k, v) => void data.set(k, v),
		removeItem: (k) => void data.delete(k)
	};
}

const blocked: KeyValue = {
	getItem: () => {
		throw new Error('blocked');
	},
	setItem: () => {
		throw new Error('blocked');
	},
	removeItem: () => {
		throw new Error('blocked');
	}
};

const plan = (id: string, value = '220', at = '2026-10-26T10:05:00.000Z', member = ADMIN): PendingCorrection => ({
	id,
	member,
	key: 'budget:plan:Eating out',
	at,
	words: '£180 → £220 a month',
	what: 'the plan',
	send: { to: 'budget', correction: { target: 'budget', id: 'plan:Eating out', value, seen: '180' } }
});

const value = (id: string): PendingCorrection => ({
	id,
	member: ADMIN,
	key: 'record:home:value',
	at: '2026-10-26T10:06:00.000Z',
	words: '£415,000 → £428,000',
	what: 'the value',
	send: { to: 'record', correction: { recordId: 'home', field: 'value', value: '428000', seen: '415000', id } }
});

describe('MA-201 AC3: a correction saved offline waits in this browser and is sent once', () => {
	it('MA-201 AC3: kept with its clock across a reload; a second word for the same figure replaces the first', () => {
		const store = memory();
		const box = new CorrectionOutbox(store);
		box.add(plan('a'));
		box.add(value('b'));
		box.add(plan('c', '240'));
		const again = new CorrectionOutbox(store).list();
		expect(again.map((p) => p.id)).toEqual(['b', 'c']);
		expect(again[1]?.at).toBe('2026-10-26T10:05:00.000Z');
		box.remove('b');
		box.remove('c');
		expect(store.data.size).toBe(0);
	});

	it('MA-201 AC3: sent oldest first, each once, even when the connection comes back twice', async () => {
		const box = new CorrectionOutbox(memory());
		box.add(plan('a'));
		box.add(value('b'));
		const sent: string[] = [];
		let release: () => void = () => undefined;
		const slow = new Promise<void>((r) => (release = r));
		const first = box.flush(
			ADMIN,
			async (p) => {
				sent.push(p.id);
				if (p.id === 'a') await slow;
				return undefined;
			},
			() => false
		);
		expect(
			await box.flush(
				ADMIN,
				() => Promise.resolve(undefined),
				() => false
			)
		).toEqual([]);
		release();
		const done = await first;
		expect(sent).toEqual(['a', 'b']);
		expect(done.map((o) => ('sent' in o ? o.pending.id : 'refused'))).toEqual(['a', 'b']);
		expect(box.list()).toEqual([]);
		expect(
			await box.flush(
				ADMIN,
				() => Promise.reject(new Error('never')),
				() => false
			)
		).toEqual([]);
	});

	it('MA-201 AC3: refused if the record moved meanwhile: it leaves with the reason and the rest still go', async () => {
		const box = new CorrectionOutbox(memory());
		box.add(plan('a'));
		box.add(value('b'));
		const done = await box.flush(
			ADMIN,
			(p) =>
				p.id === 'a'
					? Promise.reject(new Error('the figure changed while this waited. It is £200 a month now.'))
					: Promise.resolve(undefined),
			() => false
		);
		expect(done).toEqual([
			{ pending: plan('a'), refused: 'the figure changed while this waited. It is £200 a month now.' },
			{ pending: value('b'), sent: true }
		]);
		expect(box.list()).toEqual([]);
		const odd = new CorrectionOutbox(memory());
		odd.add(plan('x'));
		expect(
			await odd.flush(
				ADMIN,
				() => Promise.reject(new Error('plain')),
				() => false
			)
		).toMatchObject([{ refused: 'plain' }]);
		odd.add(plan('y'));
		expect(
			await odd.flush(
				ADMIN,
				// eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- a reason that is not an Error
				() => Promise.reject('a bare reason'),
				() => false
			)
		).toMatchObject([{ refused: 'a bare reason' }]);
	});

	it('MA-201 AC3: when the connection goes again mid-send, nothing is refused and the rest waits', async () => {
		const box = new CorrectionOutbox(memory());
		box.add(plan('a'));
		box.add(value('b'));
		const done = await box.flush(
			ADMIN,
			() => Promise.reject(new TypeError('Failed to fetch')),
			() => true
		);
		expect(done).toEqual([]);
		expect(box.list().map((p) => p.id)).toEqual(['a', 'b']);
	});

	it('MA-201 S1: each member sends and sees only their own; signing out discards only theirs', async () => {
		const store = memory();
		const box = new CorrectionOutbox(store);
		box.add(plan('a'));
		box.add(plan('b', '250', '2026-10-26T10:07:00.000Z', 'priya'));
		// the same figure from another member does not replace the first member's word
		expect(box.list().map((p) => p.id)).toEqual(['a', 'b']);
		expect(box.mine('priya').map((p) => p.id)).toEqual(['b']);
		const sent: string[] = [];
		const done = await box.flush(
			'priya',
			(p) => {
				sent.push(p.id);
				return Promise.resolve(undefined);
			},
			() => false
		);
		expect(sent).toEqual(['b']);
		expect(done).toHaveLength(1);
		expect(box.list().map((p) => p.id)).toEqual(['a']);
		box.add(plan('c', '260', '2026-10-26T10:08:00.000Z', 'priya'));
		box.discard(ADMIN);
		expect(box.list().map((p) => p.id)).toEqual(['c']);
		box.discard('priya');
		expect(store.data.size).toBe(0);
	});

	it('MA-201 S1: a waiting correction that names no member is never read, so never sent', () => {
		const store = memory();
		const { member: _gone, ...unowned } = plan('a');
		store.setItem('mp.correct.outbox', JSON.stringify([unowned, { ...plan('b'), member: '' }, plan('c')]));
		expect(new CorrectionOutbox(store).list().map((p) => p.id)).toEqual(['c']);
	});

	it('reads nothing it cannot trust, and lives for the page when storage is missing or blocked', () => {
		const store = memory();
		store.setItem('mp.correct.outbox', 'not json');
		expect(new CorrectionOutbox(store).list()).toEqual([]);
		store.setItem('mp.correct.outbox', JSON.stringify({ id: 'a' }));
		expect(new CorrectionOutbox(store).list()).toEqual([]);
		store.setItem(
			'mp.correct.outbox',
			JSON.stringify([plan('a'), { ...plan('b'), send: { to: 'elsewhere', correction: {} } }, null, { id: 'c' }])
		);
		expect(new CorrectionOutbox(store).list().map((p) => p.id)).toEqual(['a']);
		store.setItem('mp.correct.outbox', JSON.stringify([{ ...plan('d'), send: { to: 'budget', correction: null } }]));
		expect(new CorrectionOutbox(store).list()).toEqual([]);
		const none = new CorrectionOutbox(undefined);
		none.add(plan('a'));
		expect(none.list()).toEqual([]);
		const shut = new CorrectionOutbox(blocked);
		shut.add(plan('a'));
		shut.remove('a');
		expect(shut.list()).toEqual([]);
	});
});

const CODES: [number, string][] = [
	[400, 'not_correctable'],
	[400, 'figure_follows'],
	[400, 'does_not_fit_kind'],
	[403, 'not_a_writer'],
	[403, 'not_a_member'],
	[403, 'paused'],
	[403, 'origin_refused'],
	[404, 'not_found'],
	[409, 'figure_moved'],
	[409, 'stale_version'],
	[409, 'audit_chain_moved'],
	[415, 'unsupported_media'],
	[422, 'http_422']
];

describe('MA-459: only a refusal drops a waiting correction', () => {
	/** What stays and what is said when the api answers a waiting record correction with `error`, the browser online. */
	async function after(error: unknown) {
		const box = new CorrectionOutbox(memory());
		box.add(value('a'));
		const done = await box.flush(
			ADMIN,
			// eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- whatever the case throws
			() => Promise.reject(error),
			() => false
		);
		return { left: box.list().map((p) => p.id), refused: done.map((o) => ('refused' in o ? o.refused : 'sent')) };
	}

	it('MA-459 AC27: kept on no answer, on a 5xx and on a 401, though the browser says it is online', async () => {
		for (const error of [
			new TypeError('Failed to fetch'),
			new Error('MyPaisa could not be reached.'),
			new SyntaxError('Unexpected token <'),
			new ApiError(500, 'http_500', ''),
			new ApiError(503, 'http_503', ''),
			new ApiError(401, 'session_ended', '')
		])
			expect(await after(error), String(error)).toEqual({ left: ['a'], refused: [] });
	});

	it('MA-459 AC27: dropped on every other 4xx, with its reason', async () => {
		for (const [status, code] of CODES) {
			const { left, refused } = await after(new ApiError(status, code, 'the api’s own words'));
			expect(left, code).toEqual([]);
			expect(refused, code).toEqual([refusalWords(new ApiError(status, code, ''), 'value')]);
		}
	});

	it('MA-459 AC27: a 409 is an answer even if the connection goes straight after it', async () => {
		const box = new CorrectionOutbox(memory());
		box.add(value('a'));
		const done = await box.flush(
			ADMIN,
			() => Promise.reject(new ApiError(409, 'figure_moved', '')),
			() => true
		);
		expect(done).toHaveLength(1);
		expect(box.list()).toEqual([]);
	});

	it('MA-459 AC27: a 5xx on one lets the rest go; no answer at all leaves the rest', async () => {
		const run = async (error: Error) => {
			const box = new CorrectionOutbox(memory());
			box.add(value('a'));
			box.add(plan('b'));
			const sent: string[] = [];
			await box.flush(
				ADMIN,
				(p) => {
					sent.push(p.id);
					return p.id === 'a' ? Promise.reject(error) : Promise.resolve(undefined);
				},
				() => false
			);
			return { sent, left: box.list().map((p) => p.id) };
		};
		expect(await run(new ApiError(502, 'http_502', ''))).toEqual({ sent: ['a', 'b'], left: ['a'] });
		expect(await run(new TypeError('Failed to fetch'))).toEqual({ sent: ['a'], left: ['a', 'b'] });
	});

	it('MA-459 AC27: a title that is not words is not read', () => {
		const store = memory();
		store.setItem(
			'mp.correct.outbox',
			JSON.stringify([
				{ ...value('a'), title: 7 },
				{ ...value('b'), title: 'Home' }
			])
		);
		expect(new CorrectionOutbox(store).list().map((p) => p.id)).toEqual(['b']);
	});
});

describe('MA-459: each refusal said plainly', () => {
	const say = (status: number, code: string, field = 'value') =>
		refusalWords(new ApiError(status, code, 'it was £415,000 and is £420,000'), field);

	it('MA-459 AC27: no refusal holds a figure, nor repeats the api’s words', () => {
		for (const [status, code] of CODES)
			for (const field of ['value', 'units', 'rate', 'opened', 'maturity_date', 'event.17.day'])
				expect(say(status, code, field), `${code} ${field}`).not.toMatch(/\d|[£₹$€]/);
	});

	it('MA-459 AC27: a moved figure is to be read again; one that others follow says why', () => {
		expect(say(409, 'figure_moved')).toContain(
			'changed somewhere else after this page read it, so it must be read again'
		);
		expect(say(400, 'figure_follows', 'units')).toContain('the value follows the number held');
		expect(say(400, 'figure_follows', 'principal')).toContain('other figures on this record follow this one');
		expect(say(403, 'not_a_writer')).toBe('only an admin can correct a figure. Nothing has changed.');
	});

	it('MA-459 AC27: a day that does not fit says what a day there must be', () => {
		expect(say(400, 'does_not_fit_kind', 'event.17.day')).toContain('two balances cannot share a day');
		expect(say(400, 'does_not_fit_kind', 'opened')).toContain('cannot be after today, or after the maturity');
		expect(say(400, 'does_not_fit_kind', 'maturity_date')).toContain('cannot be before the opening day');
		expect(say(400, 'does_not_fit_kind', 'form')).toContain('a house, a flat, a villa or a plot');
		expect(say(400, 'does_not_fit_kind')).toContain('MyPaisa does not take this value');
	});

	it('MA-459 AC27: no answer says saving again is safe; the stub’s own reason passes through', () => {
		for (const e of [new TypeError('Failed to fetch'), new ApiError(502, 'http_502', '')])
			expect(refusalWords(e)).toBe(
				'MyPaisa did not answer. Save again: if the first one did get through, it is not saved twice.'
			);
		expect(refusalWords(new Error('the plan has moved.'))).toBe('the plan has moved.');
		expect(refusalWords('bare')).toBe('bare');
		expect(say(401, 'session_ended')).toContain('you are signed out');
	});
});
