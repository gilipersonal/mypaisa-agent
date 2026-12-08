/** MA-35 (picked b1; board Web v4 · Chat basics): Help, the commands typed, pause and resume, Hide amounts, run through
 * the scripted chat as the door receives it. Names come from the figure set, never written here. */
import { describe, expect, it } from 'vitest';
import type { StreamFrame } from '#lib/api/stream.ts';
import { isHelpCard, isNoticeCard, type HelpCard, type NoticeCard } from '#lib/cards/basics.ts';
import type { CardEnvelope } from '#lib/cards/types.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { adminOf, figuresWith, nonAdmins } from '#lib/stub/oracle.ts';
import { StubPause, type PauseFlag } from '#lib/stub/pause.ts';
import type { KeyValue } from './outbox.ts';
import { FOOT, SHOWN_REPLY, WHATIF_REPLY, aliasOf } from './basics.ts';
import { FakeTransport, basicsOptionsOf, type BasicsOptions, type Clock } from './fake.ts';
import { ADD_ANYTHING_REPLY } from './register.ts';
import { applyFrame, emptyTimeline, type ChatMessage, type Timeline } from './timeline.ts';

const ADMIN = adminOf();
const MEMBER = nonAdmins()[0] ?? ADMIN;
const OTHERS = nonAdmins().map((m) => m.name);

function manual(at = '2026-12-02T21:10:00Z'): Clock & { run(): void; set(iso: string): void } {
	let now = new Date(at);
	let queue: { fn: () => void; live: boolean }[] = [];
	return {
		now: () => now,
		set(iso) {
			now = new Date(iso);
		},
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

function store(): KeyValue & { map: Map<string, string> } {
	const map = new Map<string, string>();
	return {
		map,
		getItem: (k) => map.get(k) ?? null,
		setItem: (k, v) => map.set(k, v),
		removeItem: (k) => map.delete(k)
	};
}

function rig(me: string = ADMIN.id, options: BasicsOptions = {}, household?: StubHousehold) {
	const clock = manual();
	const h = household ?? new StubHousehold({ me });
	const pause = options.pause ?? new StubPause(store());
	const fake = new FakeTransport(clock, 1, 1, h, undefined, undefined, { ...options, pause });
	const frames: StreamFrame[] = [];
	let timeline: Timeline = emptyTimeline();
	fake.connect((f) => {
		frames.push(f);
		timeline = applyFrame(timeline, f, () => clock.now());
	});
	clock.run();
	let n = 0;
	return {
		clock,
		fake,
		frames,
		pause,
		h,
		get timeline() {
			return timeline;
		},
		async say(text: string) {
			n += 1;
			await fake.send({ id: `m${String(n)}`, text });
			clock.run();
		},
		last(): ChatMessage | undefined {
			return timeline.messages.findLast((m) => m.role === 'agent');
		},
		signals(event: string) {
			return frames.filter((f) => f.event === event).map((f) => f.data as Record<string, unknown>);
		}
	};
}

const cardOf = (m: ChatMessage | undefined): CardEnvelope | undefined => m?.cards?.[0];
const notice = (m: ChatMessage | undefined): NoticeCard => {
	const c = cardOf(m);
	if (!c || !isNoticeCard(c)) throw new Error('no notice card');
	return c;
};
const help = (m: ChatMessage | undefined): HelpCard => {
	const c = cardOf(m);
	if (!c || !isHelpCard(c)) throw new Error('no help card');
	return c;
};

describe('MA-35 AC6: /help lists what the member may do', () => {
	it('MA-35 AC6: the owner gets the whole list, grouped by who may use it, each row a command', async () => {
		const r = rig();
		await r.say('/help');
		const card = help(r.last());
		expect(card.body.groups.map((g) => g.head)).toEqual([
			'Ask · everyone',
			'Yours',
			'Add and change · admins',
			'The household · admins',
			'The owner'
		]);
		const rows = card.body.groups.flatMap((g) => g.rows);
		expect(rows).toHaveLength(13);
		// What's due asks for this week, so its note says this week, not the next 30 days
		expect(rows.find((x) => x.id === 'due')).toMatchObject({ note: 'this week', run: 'What’s due this week?' });
		expect(rows.map((x) => x.command).filter(Boolean)).toEqual([
			'/whatif',
			'/privacy',
			'/technical',
			'/add',
			'/update',
			'/pause',
			'/resume',
			'/invite',
			'/members'
		]);
		expect(rows.find((x) => x.id === 'statement')?.run).toBe('chat.file');
		expect(card.body.others).toBeUndefined();
		expect(card.body.foot).toBe(FOOT);
	});

	it('MA-35 AC6: typed in any words, “what can you do?” or “help”, it is the same card', async () => {
		const r = rig();
		await r.say('what can you do?');
		expect(help(r.last()).body.title).toBe('What MyPaisa does');
		await r.say('Help');
		expect(help(r.last()).body.title).toBe('What MyPaisa does');
	});

	it('MA-35 AC6: a member who is not an admin sees only what she may do, and who does the rest', async () => {
		const r = rig(MEMBER.id);
		await r.say('what can you do?');
		const card = help(r.last());
		expect(card.body.groups.map((g) => g.head)).toEqual(['Ask · everyone', 'Yours']);
		expect(card.body.others).toBe(
			`Adding, changing, pausing and resuming are for an admin. ${ADMIN.name} is the household’s admin.`
		);
	});

	it('MA-35 AC6: an admin who is not the owner has no owner’s rows', async () => {
		const figures = figuresWith((set) => {
			const m = set.members.find((x) => x.id === MEMBER.id);
			if (m) m.admin = true;
		});
		const r = rig(MEMBER.id, {}, new StubHousehold({ figures, me: MEMBER.id }));
		await r.say('/help');
		const card = help(r.last());
		expect(card.body.groups.map((g) => g.head)).not.toContain('The owner');
		expect(card.body.groups.map((g) => g.head)).toContain('The household · admins');
	});
});

describe('MA-35 AC6: every /command works when typed', () => {
	it('MA-35 AC6: /whatif says how to ask one', async () => {
		const r = rig();
		await r.say('/whatif');
		expect(r.last()?.text).toBe(WHATIF_REPLY);
	});

	it('MA-35 AC6: the owner’s /invite and /members open People in the Admin center', async () => {
		const r = rig();
		await r.say('/invite');
		expect(r.last()?.text).toMatch(/^People, in the Admin center/);
		expect(r.signals('open')).toEqual([{ page: 'admin/people' }]);
		await r.say('/members');
		expect(r.signals('open')).toHaveLength(2);
	});

	it('MA-35 AC6: /invite from anyone but the owner names the owner and opens nothing', async () => {
		const r = rig(MEMBER.id);
		await r.say('/invite');
		expect(r.last()?.text).toBe(
			`Inviting someone and the members list are the owner’s: ${ADMIN.name} is the household’s owner.`
		);
		expect(r.signals('open')).toEqual([]);
	});

	it('MA-35 AC6: /technical is the guided flows’ own command, still answered', async () => {
		const r = rig();
		await r.say('/technical');
		expect(r.last()?.text).toMatch(/^Technical mode is on/);
	});
});

describe('MA-35 AC3: /add and /update start the right guided flow', () => {
	it('MA-35 AC3: /add, typed or from the chip, is Add anything (one question at a time)', async () => {
		expect(aliasOf('/add')).toBe('Add anything');
		expect(aliasOf(' Add a holding ')).toBe('Add anything');
		expect(aliasOf('/update')).toBe('Update a value');
		expect(aliasOf('hello')).toBeUndefined();
		const r = rig();
		await r.say('/add');
		expect(r.timeline.messages.find((m) => m.role === 'member')?.text).toBe('/add');
		expect(r.last()?.text).toBe(ADD_ANYTHING_REPLY);
	});

	it('MA-35 AC3: /update starts Update a value, asking which', async () => {
		const r = rig();
		await r.say('/update');
		const card = cardOf(r.last()) as CardEnvelope<'question', { title: string; over: string }>;
		expect(card.type).toBe('question');
		expect(card.body.over).toMatch(/^Update a value/);
		expect(card.body.title).toBe('Which one?');
	});

	it('MA-35 AC3: a member who is not an admin is refused /add before any question', async () => {
		const r = rig(MEMBER.id);
		await r.say('/add');
		expect(r.last()?.text).toBe(
			`Only an admin can add records here. ${ADMIN.name} is the household’s admin: they can register it from their own chat.`
		);
		expect(r.last()?.cards ?? []).toEqual([]);
	});
});

describe('MA-35 AC4: /privacy turns Hide amounts on at once, no Confirm, no audit row', () => {
	it('MA-35 AC4: /privacy and “hide amounts” set it on this browser, and say so in a card', async () => {
		for (const words of ['/privacy', 'hide amounts']) {
			const r = rig();
			await r.say(words);
			expect(r.signals('privacy')).toEqual([{ on: true }]);
			const card = notice(r.last());
			expect(card.body.title).toBe('Amounts hidden');
			expect(card.body.text).toContain(`Your phone, ${OTHERS.map((n) => `${n}’s`).join(' and ')} screens`);
			expect(card.body.audit).toBeUndefined();
			expect(card.body.actions?.map((a) => a.id)).toEqual(['show']);
			// no row in the ledger: it is this browser's own setting
			expect(r.last()?.follow?.[0]).toMatchObject({ label: 'Show amounts', run: 'Show amounts' });
			expect(r.frames.some((f) => f.event === 'records.changed')).toBe(false);
		}
	});

	it('MA-35 AC4: Show amounts, typed or tapped, turns it off and says so in a line', async () => {
		const r = rig();
		await r.say('hide amounts');
		await r.fake.tap(notice(r.last()).id, 'basics.show');
		r.clock.run();
		expect(r.signals('privacy').at(-1)).toEqual({ on: false });
		expect(r.last()?.text).toBe(SHOWN_REPLY);
		await r.say('show amounts');
		expect(r.signals('privacy')).toHaveLength(3);
	});
});

describe('MA-35 AC5: /pause and /resume set the household’s flag at once', () => {
	it('MA-35 AC5: an admin’s “pause” pauses at once, with no Confirm, and says what stopped', async () => {
		const r = rig();
		await r.say('pause');
		expect(r.pause.get()).toEqual({ by: ADMIN.id, at: '2026-12-02T21:10:00.000Z' });
		const paused = r.signals('household.paused');
		expect(paused).toEqual([
			{ paused: true, by: ADMIN.id, by_name: ADMIN.name, at: '2026-12-02T21:10:00.000Z', prices: 'Tue 1 Dec close' }
		]);
		const card = notice(r.last());
		expect(card.body.over).toBe('Paused · at once');
		expect(card.body.title).toBe('MyPaisa is paused for the household');
		expect(card.body.lines?.map((l) => l.text)).toEqual([
			'Stopped for everyone: check-ins, alerts (red ones too), the digest, and the nightly prices and Projection run.',
			'Still works: the chat and every page and card, with the Tue 1 Dec close.',
			`${OTHERS.join(' and ')} are told in their chats.`
		]);
		expect(card.body.actions?.map((a) => a.id)).toEqual(['resume']);
		expect(card.body.audit).toBe(`Audit · Paused · ${ADMIN.name} · Wed 2 Dec 21:10`);
	});

	it('MA-35 AC5: the pause and the resume take day and time from one clock, so a resume never reads before its pause', async () => {
		// the figure set's day is Wed 2 Dec; the browser's real day is a week on, paused at 23:50 and resumed at 00:10
		const clock = manual('2026-12-09T23:50:00Z');
		const h = new StubHousehold();
		const written: string[] = [];
		const fake = new FakeTransport(clock, 1, 1, h, undefined, undefined, {
			pause: new StubPause(store()),
			audit: (what, by, at) => written.push(`${what} ${by} ${at.toISOString()}`)
		});
		let timeline: Timeline = emptyTimeline();
		fake.connect((f) => (timeline = applyFrame(timeline, f, () => clock.now())));
		await fake.send({ id: 'p', text: 'pause' });
		clock.run();
		clock.set('2026-12-10T00:10:00Z');
		await fake.send({ id: 'r', text: 'resume' });
		clock.run();
		const audits = timeline.messages
			.flatMap((m) => m.cards ?? [])
			.flatMap((c) => (isNoticeCard(c) ? [c.body.audit] : []));
		expect(audits).toEqual([
			`Audit · Paused · ${ADMIN.name} · Wed 2 Dec 23:50`,
			`Audit · Resumed · ${ADMIN.name} · Thu 3 Dec 00:10`
		]);
		// each is a row in the ledger Audit reads
		expect(written).toEqual([
			`paused ${ADMIN.id} 2026-12-09T23:50:00.000Z`,
			`resumed ${ADMIN.id} 2026-12-10T00:10:00.000Z`
		]);
	});

	it('MA-35 AC5: /pause works typed, and a second pause says it is paused already', async () => {
		const r = rig();
		await r.say('/pause');
		expect(r.pause.get()?.by).toBe(ADMIN.id);
		await r.say('pause');
		expect(r.last()?.text).toMatch(new RegExp(`^MyPaisa is paused already: ${ADMIN.name} paused it at`));
	});

	it('MA-35 AC5: the card’s Resume, and “resume” typed, resume at once and say what was missed', async () => {
		const r = rig();
		await r.say('pause');
		r.clock.set('2026-12-03T08:05:00Z');
		await r.fake.tap(notice(r.last()).id, 'basics.resume');
		r.clock.run();
		expect(r.pause.get()).toBeUndefined();
		expect(r.signals('household.paused').at(-1)).toEqual({ paused: false });
		const card = notice(r.last());
		expect(card.body.over).toBe('Resumed · at once');
		// the runs are London's (ARCHITECTURE §5.3), whatever zone the browser is in
		expect(card.body.lines?.[0]?.text).toBe(
			'Missed while paused: Wednesday night’s prices and this morning’s Projection run. Figures stay at the Tue 1 Dec close until the next run.'
		);
		expect(card.body.audit).toBe(`Audit · Resumed · ${ADMIN.name} · Thu 3 Dec 08:05`);
		await r.say('resume');
		expect(r.last()?.text).toBe('MyPaisa isn’t paused: check-ins, alerts and the nightly runs are on.');
	});

	it('MA-35 AC5: any admin may resume a pause another admin made, and the one who paused is told', async () => {
		const figures = figuresWith((set) => {
			const m = set.members.find((x) => x.id === MEMBER.id);
			if (m) m.admin = true;
		});
		const pause = new StubPause(store());
		pause.pause({ by: ADMIN.id, at: '2026-12-02T21:10:00Z' });
		const r = rig(MEMBER.id, { pause }, new StubHousehold({ figures, me: MEMBER.id }));
		// she finds the owner's pause in her chat, with Resume
		const told = notice(r.last());
		expect(told.body.over).toBe('Paused');
		expect(told.body.actions?.map((a) => a.id)).toEqual(['resume']);
		await r.say('resume');
		expect(pause.get()).toBeUndefined();
		expect(notice(r.last()).body.lines?.at(-1)?.text).toBe(`${ADMIN.name} is told in their chat.`);
	});

	it('MA-35 AC5: shown in every member’s chat: a member finds who paused it and who can resume it', () => {
		const pause = new StubPause(store());
		const flag: PauseFlag = { by: ADMIN.id, at: '2026-12-02T21:10:00Z' };
		pause.pause(flag);
		const r = rig(MEMBER.id, { pause });
		expect(r.signals('household.paused')[0]).toMatchObject({ paused: true, by_name: ADMIN.name });
		const card = notice(r.last());
		expect(card.body.title).toMatch(new RegExp(`^${ADMIN.name} paused MyPaisa at \\d\\d:\\d\\d$`));
		expect(card.body.actions).toBeUndefined();
		expect(card.body.lines?.[0]?.text).toBe(`${ADMIN.name}, the household’s admin, can resume it.`);
	});

	it('MA-35 AC5: the one who paused it gets no told line of their own', () => {
		const pause = new StubPause(store());
		pause.pause({ by: ADMIN.id, at: '2026-12-02T21:10:00Z' });
		const r = rig(ADMIN.id, { pause });
		expect(r.signals('household.paused')).toHaveLength(1);
		expect(r.timeline.messages).toEqual([]);
	});

	it('MA-35 AC5: a member who is not an admin who types pause is refused, offered Tell and her quiet hours', async () => {
		const r = rig(MEMBER.id);
		await r.say('pause');
		expect(r.pause.get()).toBeUndefined();
		expect(r.signals('household.paused')).toEqual([]);
		const card = notice(r.last());
		expect(card.body.over).toBe('Not paused');
		expect(card.body.title).toBe('Pausing is for an admin');
		expect(card.body.text).toBe(
			`Pausing stops check-ins and alerts for the whole household, so an admin decides it. ${ADMIN.name} is the household’s admin. Nothing changed.`
		);
		expect(card.body.actions?.map((a) => a.label)).toEqual([`Tell ${ADMIN.name}`, 'Quiet hours for me']);
		// board: Tell is tinted, Quiet hours for me a plain text button
		expect(card.body.actions?.map((a) => a.plain ?? false)).toEqual([false, true]);
		await r.fake.tap(card.id, 'basics.tell');
		r.clock.run();
		expect(r.last()?.text).toMatch(new RegExp(`^${ADMIN.name} will see it in their chat`));
		// Quiet hours for me starts her own setting, MA-39's guided flow
		await r.fake.tap(card.id, 'basics.quiet');
		r.clock.run();
		const q = cardOf(r.last()) as CardEnvelope<'question', { over: string }>;
		expect(q.type).toBe('question');
		expect(q.body.over).toMatch(/^Change a setting/);
	});

	it('MA-35 AC5: a member who is not an admin cannot resume either, and is told who can', async () => {
		const pause = new StubPause(store());
		pause.pause({ by: ADMIN.id, at: '2026-12-02T21:10:00Z' });
		const r = rig(MEMBER.id, { pause });
		await r.say('resume');
		expect(pause.get()).toBeDefined();
		const card = notice(r.last());
		expect(card.body.bare).toBe(true);
		expect(card.body.title).toBe(
			`Resuming is for an admin too. ${ADMIN.name} can resume it from the chat, from You or from the banner.`
		);
		await r.say('pause');
		expect(r.last()?.text).toMatch(/^MyPaisa is paused already/);
	});

	it('MA-35 AC5: a pause that did not go through says nothing changed, and Try again pauses', async () => {
		const r = rig(ADMIN.id, { pauseFails: true });
		await r.say('pause');
		expect(r.pause.get()).toBeUndefined();
		const card = notice(r.last());
		expect(card.body.title).toBe('The pause did not go through');
		expect(card.body.text).toMatch(/nothing changed/);
		expect(card.body.actions).toEqual([{ id: 'again', label: 'Try again', icon: 'rotate' }]);
		await r.fake.tap(card.id, 'basics.again');
		r.clock.run();
		expect(r.pause.get()?.by).toBe(ADMIN.id);
		expect(notice(r.last()).body.over).toBe('Paused · at once');
	});

	it('MA-35 AC5: the check-ins wait while the household is paused (every scheduled run checks the flag)', () => {
		let arrived = 0;
		const checkIns = {
			attach: () => undefined,
			arrive: () => {
				arrived += 1;
			}
		};
		const pause = new StubPause(store());
		const h = new StubHousehold();
		const connect = () =>
			new FakeTransport(manual(), 1, 1, h, checkIns as never, undefined, { pause }).connect(() => undefined);
		connect();
		expect(arrived).toBe(1);
		pause.pause({ by: ADMIN.id, at: '2026-12-02T21:10:00Z' });
		connect();
		expect(arrived).toBe(1);
	});

	it('MA-35 AC5: the address reads ?pause=fail and the setup’s switches', () => {
		expect(basicsOptionsOf('?pause=fail')).toEqual({ pauseFails: true });
		expect(basicsOptionsOf('?setup=owner&save=slow')).toEqual({ setup: { kind: 'owner', save: 'slow' } });
		expect(basicsOptionsOf('')).toEqual({});
	});

	it('MA-35 AC5: a tap on a card the basics did not make does nothing', async () => {
		const r = rig();
		const before = r.frames.length;
		await r.fake.tap('nobody', 'basics.resume');
		r.clock.run();
		expect(r.frames.length).toBe(before);
	});
});

describe('MA-35 AC2: the chips that follow a reply', () => {
	it('MA-35 AC2: a question about Balanced brings Log money into it and Update its value, for an admin', async () => {
		const r = rig();
		await r.say('How is Balanced?');
		expect(r.last()?.follow?.map((f) => f.label)).toEqual(['Log money into it', 'Update its value', 'Net worth']);
		expect(r.last()?.follow?.[0]?.run).toBe('Log money into Balanced');
		await r.say('Log money into Balanced');
		const q = cardOf(r.last()) as CardEnvelope<'question', { over: string }>;
		expect(q.body.over).toMatch(/^Log a transaction/);
	});

	it('MA-35 AC2: a member who is not an admin gets no chips that act on it', async () => {
		const r = rig(MEMBER.id);
		await r.say('How is Balanced?');
		expect(r.last()?.follow).toBeUndefined();
	});
});

describe('MA-35 AC5: pause and resume after review round 2', () => {
	it('MA-35 AC5: a ledger that fails never fails the pause: the flag stands, the door is told, and the reply comes (R2-f11)', async () => {
		/** How many pause frames the door had when each row was written. */
		const told: number[] = [];
		let frames: StreamFrame[] = [];
		const r = rig(ADMIN.id, {
			audit: () => {
				told.push(frames.filter((f) => f.event === 'household.paused').length);
				throw new Error('the ledger cannot be built');
			}
		});
		frames = r.frames;
		await r.say('pause');
		expect(r.pause.get()?.by).toBe(ADMIN.id);
		expect(notice(r.last()).body.over).toBe('Paused · at once');
		await r.say('resume');
		expect(r.pause.get()).toBeUndefined();
		expect(notice(r.last()).body.over).toBe('Resumed · at once');
		// each row is written after the door is told: the pause's after its frame, the resume's after its own
		expect(told).toEqual([1, 2]);
	});

	it('MA-35 AC5: the told card and “paused already” name the day of a pause made on an earlier day (R2-f12)', async () => {
		const pause = new StubPause(store());
		pause.pause({ by: ADMIN.id, at: '2026-12-01T21:10:00Z' });
		const r = rig(MEMBER.id, { pause });
		expect(notice(r.last()).body.title).toBe(`${ADMIN.name} paused MyPaisa at 21:10 on Tue 1 Dec`);
		await r.say('pause');
		expect(r.last()?.text).toBe(`MyPaisa is paused already: ${ADMIN.name} paused it at 21:10 on Tue 1 Dec.`);
		// the same day: the time alone, as the chat's line says it
		const today = new StubPause(store());
		today.pause({ by: ADMIN.id, at: '2026-12-02T20:00:00Z' });
		expect(notice(rig(MEMBER.id, { pause: today }).last()).body.title).toBe(`${ADMIN.name} paused MyPaisa at 20:00`);
	});

	it('MA-35 AC5: the resumed card draws the board’s glyphs: history, bell, and the clipboard on its audit line (R2-f55)', async () => {
		const r = rig();
		await r.say('pause');
		await r.say('resume');
		expect(
			notice(r.last())
				.body.lines?.slice(0, 2)
				.map((l) => l.icon)
		).toEqual(['history', 'bell']);
	});
});
