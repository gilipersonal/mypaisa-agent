/** The scripted chat's basics (MA-35, picked b1; board Web v4 · Chat basics): Help, pause and resume, Hide amounts, and
 * the owner's /invite and /members, each answered at once. Pause and Hide amounts are the two exceptions to the
 * card-and-Confirm rule (ARCHITECTURE §2): they act with no Confirm, and say what they did in a card. Pause is the
 * household's (the stub's flag, `#lib/stub/pause.ts`), so every member's chat and every page show it; any admin may
 * resume it, and a member who is not an admin is refused and offered her own quiet hours. Hide amounts is this browser's
 * own setting, with no audit row; pause and resume keep theirs. Every name comes from the stub household, never from
 * here. The door acts on the signals this script sends beside its words: `privacy`, `household.paused` and `open`. */
import type { BasicsIcon, HelpCard, HelpGroup, NoticeAction, NoticeBody, NoticeCard } from '#lib/cards/basics.ts';
import { CARD_SCHEMA_VERSION } from '#lib/cards/types.ts';
import { MASK } from '#lib/privacy/mask.ts';
import type { StubHousehold } from '#lib/stub/household.ts';
import type { HouseholdClock } from '#lib/stub/clock.ts';
import { missedRuns, type PauseFlag, type StubPause } from '#lib/stub/pause.ts';
import { listWords } from '#lib/stub/record-parts.ts';
import type { CardAction, Outgoing } from './transport.ts';

/** A chip that follows a reply (b1): its words, what it sends, its glyph, and whether it leads, tinted. */
export interface Follow {
	label: string;
	/** The words it sends, as if typed, or the door's own `chat.<what>` (`chat.file` opens the file picker). */
	run: string;
	icon?: BasicsIcon;
	lead?: boolean;
}

export interface BasicsHost {
	emit(event: string, data: Record<string, unknown>): void;
	after(key: string, fn: () => void, ms?: number): void;
	now(): Date;
	/** The household's clock (London's time on the household's day): an audit line's day and time come from it. */
	days: HouseholdClock;
	household(): StubHousehold | undefined;
	/** The household's pause flag. */
	pause: StubPause;
	/** Sends words on the member's behalf to the rest of the script: "Quiet hours for me" starts MA-39's setting flow. */
	ask(id: string, text: string): void;
	/** `?pause=fail`: the first pause does not go through (the board's error frame). */
	pauseFails?: boolean;
	/** The audit ledger the pause and the resume are written to, each a row, as the card's audit line says. */
	audit?: (what: 'paused' | 'resumed', by: string, at: Date) => void;
}

export const HELP = /^\/?help\.?$|^what can you do\??$/i;
/** "pause" and "resume", typed or as a command: the door reads them too, so a second one never waits offline. */
export const PAUSE = /^\/?pause\.?$/i;
export const RESUME = /^\/?resume\.?$/i;
const HIDE = /^\/privacy$|^hide (?:the )?amounts\.?$/i;
const SHOW = /^show (?:the )?amounts\.?$/i;
const PEOPLE = /^\/(invite|members)$|^invite someone\.?$/i;
const WHATIF = /^\/whatif$/i;

/** Typed commands that are another script's words (b1: "the commands still work typed"): /add is Add anything (MA-197's
 * guided add, one question at a time), /update is MA-39's Update a value, and "Add a holding" after the setup is Add
 * anything too. The member's own bubble keeps what they typed. */
const ALIASES: readonly (readonly [RegExp, string])[] = [
	[/^\/add$/i, 'Add anything'],
	[/^add a holding\.?$/i, 'Add anything'],
	[/^\/update$/i, 'Update a value']
];

/** "hide amounts" or /privacy (true), "show amounts" (false): this browser's own setting, which the door sets at once,
 * online or offline, before the words go to the chat (b1: "it acts at once on this browser"). */
export function privacyOf(text: string): boolean | undefined {
	const t = text.trim();
	if (HIDE.test(t)) return true;
	return SHOW.test(t) ? false : undefined;
}

export function aliasOf(text: string): string | undefined {
	return ALIASES.find(([re]) => re.test(text.trim()))?.[1];
}

export const WHATIF_REPLY =
	'Ask it as a what-if in your own words, like “What if we spend £500 more a month?”: the engine runs it, and nothing is saved.';
export const SHOWN_REPLY = 'Amounts shown again on this browser.';
export const FOOT =
	'MyPaisa never trades or moves money. Every change is a card you confirm; every figure is the engine’s.';
const STOPPED =
	'Stopped for everyone: check-ins, alerts (red ones too), the digest, and the nightly prices and Projection run.';

/** The everyday asks that follow a reply when nothing else does (b1): Net worth and What's due. */
export const NET_WORTH: Follow = { label: 'Net worth', run: 'What’s our net worth?', icon: 'chart' };
export const WHATS_DUE: Follow = { label: 'What’s due', run: 'What’s due this week?', icon: 'calendar' };

export class BasicsScript {
	#cards = new Set<string>();
	#failed = false;

	constructor(private readonly host: BasicsHost) {}

	/** Whether the household is paused: the check-ins and every other scheduled run wait while it is. */
	get paused(): boolean {
		return this.host.pause.get() !== undefined;
	}

	owns(cardId: string): boolean {
		return this.#cards.has(cardId);
	}

	/** The chat connected: the door is told the household is paused, if it is, and a member who did not pause it finds
	 * the line saying so in her chat (b1: a member's chat while paused, "Paused · <who> paused MyPaisa at 21:10"). */
	arrive(): void {
		const flag = this.host.pause.get();
		if (!flag) return;
		this.#signal(flag);
		const h = this.host.household();
		if (!h || flag.by === h.me) return;
		const id = `pause.told.${flag.at}`;
		this.host.after(id, () => {
			this.host.emit('message', { id, role: 'agent', text: '', at: flag.at, cards: [this.#told(id, h, flag)] });
		});
	}

	/** The member's words this script answers. */
	answer(message: Outgoing): boolean {
		const h = this.host.household();
		const text = message.text.trim();
		if (!h || message.file) return false;
		const id = message.id;
		if (HELP.test(text)) this.#later(id, () => [{ cards: [this.#help(id, h)] }]);
		else if (PAUSE.test(text)) this.#pause(id, h);
		else if (RESUME.test(text)) this.#resume(id, h);
		else if (HIDE.test(text)) this.#hide(id, h);
		else if (SHOW.test(text)) this.#show(id);
		else if (PEOPLE.test(text)) this.#people(id, h);
		else if (WHATIF.test(text)) this.#later(id, () => [{ text: WHATIF_REPLY }]);
		else return false;
		return true;
	}

	tap(cardId: string, action: CardAction): void {
		const h = this.host.household();
		if (!h || !this.#cards.has(cardId)) return;
		const what = action.replace(/^basics\./, '');
		const turn = `${cardId}.${what}.${String(this.host.now().getTime())}`;
		if (what === 'resume') {
			this.#resume(turn, h);
		} else if (what === 'again') {
			this.#pause(turn, h);
		} else if (what === 'show') {
			this.#show(turn);
		} else if (what === 'quiet') {
			this.host.ask(turn, 'Quiet hours');
		} else if (what === 'tell') {
			this.#later(turn, () => [
				{
					text: `${adminsOf(h)} will see it in their chat once MyPaisa is connected; in this preview nothing is sent. Nothing changed.`
				}
			]);
		}
	}

	/* ---------- Help ---------- */

	#help(id: string, h: StubHousehold): HelpCard {
		const me = h.member(h.me);
		const admin = me?.admin === true;
		const owner = me?.role === 'owner';
		const groups: HelpGroup[] = [
			{
				head: 'Ask · everyone',
				rows: [
					{ id: 'networth', label: 'Net worth', icon: 'chart', run: NET_WORTH.run },
					{ id: 'due', label: 'What’s due', note: 'this week', icon: 'calendar', run: WHATS_DUE.run },
					{
						id: 'whatif',
						label: 'What if…',
						note: 'nothing is saved',
						command: '/whatif',
						icon: 'flask',
						run: '/whatif'
					}
				]
			},
			{
				head: 'Yours',
				rows: [
					{
						id: 'privacy',
						label: 'Hide amounts',
						note: 'this browser, at once',
						command: '/privacy',
						icon: 'eye-off',
						run: '/privacy'
					},
					{ id: 'technical', label: 'Technical cards', command: '/technical', icon: 'sliders', run: '/technical' },
					{
						id: 'quiet',
						label: 'Quiet hours',
						note: 'say “no pings after 9 pm”',
						icon: 'bell-off',
						run: 'Quiet hours'
					}
				]
			}
		];
		if (admin) {
			groups.push(
				{
					head: 'Add and change · admins',
					rows: [
						{ id: 'add', label: 'Add anything', command: '/add', icon: 'plus', run: '/add' },
						{ id: 'update', label: 'Update a value', command: '/update', icon: 'pencil', run: '/update' },
						{ id: 'statement', label: 'Send a statement', note: 'PDF, CSV or XLSX', icon: 'file', run: 'chat.file' }
					]
				},
				{
					head: 'The household · admins',
					rows: [
						{
							id: 'pause',
							label: 'Pause',
							note: 'every check-in and alert, at once',
							command: '/pause',
							icon: 'pause',
							run: '/pause'
						},
						{ id: 'resume', label: 'Resume', command: '/resume', icon: 'play', run: '/resume' }
					]
				}
			);
		}
		if (owner) {
			groups.push({
				head: 'The owner',
				rows: [
					{ id: 'invite', label: 'Invite someone', command: '/invite', icon: 'users', run: '/invite' },
					{ id: 'members', label: 'Members', command: '/members', icon: 'user', run: '/members' }
				]
			});
		}
		const rows = groups.flatMap((g) => g.rows.map((r) => r.label));
		const others = admin ? undefined : `Adding, changing, pausing and resuming are for an admin. ${adminLine(h)}`;
		return this.#card<HelpCard>('help', `${id}.help`, `What MyPaisa does: ${rows.join(', ')}. ${others ?? ''}`.trim(), {
			over: 'Help',
			title: 'What MyPaisa does',
			text: 'Tap one, or type it in your own words.',
			groups,
			...(others ? { others } : {}),
			foot: FOOT
		});
	}

	/* ---------- Pause and resume ---------- */

	#pause(id: string, h: StubHousehold): void {
		const flag = this.host.pause.get();
		if (!isAdmin(h)) {
			if (flag) {
				this.#later(id, () => [
					{ text: `MyPaisa is paused already: ${nameIn(h, flag.by)} paused it at ${this.#at(flag)}.` }
				]);
				return;
			}
			this.#later(id, () => [
				{
					cards: [
						this.#notice(id, 'refused', 'Pausing is for an admin', {
							over: 'Not paused',
							icon: 'lock',
							text: `Pausing stops check-ins and alerts for the whole household, so an admin decides it. ${adminLine(h)} Nothing changed.`,
							actions: [
								{ id: 'tell', label: `Tell ${adminsOf(h)}`, icon: 'message' },
								{ id: 'quiet', label: 'Quiet hours for me', plain: true }
							]
						})
					]
				}
			]);
			return;
		}
		if (flag) {
			this.#later(id, () => [
				{ text: `MyPaisa is paused already: ${nameIn(h, flag.by)} paused it at ${this.#at(flag)}.` }
			]);
			return;
		}
		if (this.host.pauseFails && !this.#failed) {
			this.#failed = true;
			this.#later(id, () => [
				{
					cards: [
						this.#notice(id, 'failed', 'The pause did not go through', {
							over: 'Not paused',
							icon: 'alert',
							text: 'MyPaisa did not answer, so nothing changed: check-ins, alerts and the nightly runs are still on.',
							actions: [{ id: 'again', label: 'Try again', icon: 'rotate' }]
						})
					]
				}
			]);
			return;
		}
		// At once, with no Confirm (ARCHITECTURE §2): the flag is set before the agent says a word.
		const now = this.host.now();
		const made: PauseFlag = { by: h.me, at: now.toISOString() };
		this.host.pause.pause(made);
		this.#signal(made);
		this.#audit('paused', h.me, now);
		const others = h.members.filter((m) => m.id !== h.me).map((m) => m.name);
		this.#later(id, () => [
			{
				cards: [
					this.#notice(id, 'paused', 'MyPaisa is paused for the household', {
						over: 'Paused · at once',
						icon: 'pause',
						lines: [
							{ icon: 'pause', text: STOPPED },
							{ icon: 'lifebuoy', text: `Still works: the chat and every page and card, with the ${prices(h)}.` },
							...(others.length > 0
								? [
										{
											icon: 'message' as const,
											text: `${listWords(others)} ${others.length === 1 ? 'is' : 'are'} told in ${others.length === 1 ? 'their chat' : 'their chats'}.`
										}
									]
								: [])
						],
						actions: [{ id: 'resume', label: 'Resume', icon: 'play' }],
						audit: `Audit · Paused · ${nameIn(h, h.me)} · ${this.host.days.stamp(now)}`
					})
				]
			}
		]);
	}

	#resume(id: string, h: StubHousehold): void {
		const flag = this.host.pause.get();
		if (!flag) {
			this.#later(id, () => [{ text: 'MyPaisa isn’t paused: check-ins, alerts and the nightly runs are on.' }]);
			return;
		}
		if (!isAdmin(h)) {
			this.#later(id, () => [
				{
					cards: [
						this.#notice(
							id,
							'refused',
							`Resuming is for an admin too. ${adminsOf(h)} can resume it from the chat, from You or from the banner.`,
							{
								over: 'Not resumed',
								icon: 'lock',
								bare: true,
								actions: [{ id: 'tell', label: `Tell ${adminsOf(h)}`, icon: 'message' }]
							}
						)
					]
				}
			]);
			return;
		}
		// Any admin may resume, the owner's pause too (the owner, 1 Dec 2026).
		const now = this.host.now();
		this.host.pause.resume();
		this.#signal(undefined);
		this.#audit('resumed', h.me, now);
		const missed = missedRuns(new Date(flag.at), now, this.host.days);
		const by = flag.by === h.me ? undefined : nameIn(h, flag.by);
		this.#later(id, () => [
			{
				cards: [
					this.#notice(id, 'resumed', 'Scheduled runs are back on', {
						over: 'Resumed · at once',
						icon: 'play',
						lines: [
							{
								icon: 'history',
								text:
									missed.length > 0
										? `Missed while paused: ${listWords(missed)}. Figures stay at the ${prices(h)} until the next run.`
										: 'Nothing scheduled was missed while it was paused.'
							},
							{ icon: 'bell', text: 'Check-ins and alerts are on again.' },
							...(by ? [{ icon: 'message' as const, text: `${by} is told in their chat.` }] : [])
						],
						audit: `Audit · Resumed · ${nameIn(h, h.me)} · ${this.host.days.stamp(now)}`
					})
				]
			}
		]);
	}

	/** In the chat of a member who did not pause it: who paused, what stopped, and who can resume it. */
	#told(id: string, h: StubHousehold, flag: PauseFlag): NoticeCard {
		const admin = isAdmin(h);
		const admins = h.members.filter((m) => m.admin).map((m) => m.name);
		return this.#notice(id, 'told', `${nameIn(h, flag.by)} paused MyPaisa at ${this.#at(flag)}`, {
			over: 'Paused',
			icon: 'pause',
			text: `No check-ins, alerts or digest for anyone until an admin resumes it. The chat still answers, with the ${prices(h)}.`,
			...(admin
				? { actions: [{ id: 'resume', label: 'Resume', icon: 'play' }] }
				: {
						lines: [
							{
								icon: 'lock',
								text: `${listWords(admins)}, the household’s ${admins.length === 1 ? 'admin' : 'admins'}, can resume it.`
							}
						]
					})
		});
	}

	/* ---------- Hide amounts ---------- */

	/** At once on this browser, with no Confirm and no audit row: it is this browser's own setting (b1). */
	#hide(id: string, h: StubHousehold): void {
		this.host.emit('privacy', { on: true });
		const others = h.members.filter((m) => m.id !== h.me).map((m) => `${m.name}’s`);
		this.#later(id, () => [
			{
				cards: [
					this.#notice(id, 'hidden', 'Amounts hidden', {
						over: 'Hide amounts · this browser',
						icon: 'eye-off',
						text: `Every page, card and chart in this browser shows ${MASK} until you show them again. ${listWords(['Your phone', ...others])} screens are unchanged.`,
						actions: [{ id: 'show', label: 'Show amounts', icon: 'eye' }]
					})
				],
				follow: [{ label: 'Show amounts', run: 'Show amounts', icon: 'eye' }, NET_WORTH, WHATS_DUE]
			}
		]);
	}

	#show(id: string): void {
		this.host.emit('privacy', { on: false });
		this.#later(id, () => [{ text: SHOWN_REPLY }]);
	}

	/* ---------- the owner's commands ---------- */

	#people(id: string, h: StubHousehold): void {
		const me = h.member(h.me);
		if (me?.role !== 'owner') {
			const owner = h.members.find((m) => m.role === 'owner')?.name ?? 'The owner';
			this.#later(id, () => [
				{ text: `Inviting someone and the members list are the owner’s: ${owner} is the household’s owner.` }
			]);
			return;
		}
		this.#later(id, () => [
			{ text: 'People, in the Admin center: invite someone there, and see every member and what each may do.' }
		]);
		this.host.after(`${id}.open`, () => {
			this.host.emit('open', { page: 'admin/people' });
		});
	}

	/* ---------- parts ---------- */

	/** "21:10", or "21:10 on Tue 1 Dec" when it was paused on an earlier day: when a pause was made, on the household's
	 * clock, as the chat's top line says it (R2-f12). */
	#at(flag: PauseFlag): string {
		const at = new Date(flag.at);
		const day = this.host.days.when(at, this.host.now());
		return `${this.host.days.time(at)}${day === 'today' ? '' : ` ${day}`}`;
	}

	/** The row in the ledger, after the flag and its signal: a ledger that fails fails its own read, never the pause or
	 * its reply (R2-f11). */
	#audit(what: 'paused' | 'resumed', by: string, at: Date): void {
		try {
			this.host.audit?.(what, by, at);
		} catch {
			// the flag stands and the reply is said; Audit's own read reports the ledger it cannot build
		}
	}

	#signal(flag: PauseFlag | undefined): void {
		const h = this.host.household();
		this.host.emit(
			'household.paused',
			flag && h
				? { paused: true, by: flag.by, by_name: nameIn(h, flag.by), at: flag.at, prices: prices(h) }
				: { paused: false }
		);
	}

	#later(id: string, parts: () => { text?: string; cards?: (HelpCard | NoticeCard)[]; follow?: Follow[] }[]): void {
		this.host.after(id, () => {
			for (const part of parts()) {
				this.host.emit('message', {
					id,
					role: 'agent',
					text: part.text ?? '',
					...(part.cards ? { cards: part.cards } : {}),
					...(part.follow ? { follow: part.follow } : {})
				});
			}
		});
	}

	#notice(
		turn: string,
		what: string,
		title: string,
		body: Omit<NoticeBody, 'title' | 'actions'> & { actions?: NoticeAction[] }
	): NoticeCard {
		const words = [body.over, title, body.text, ...(body.lines ?? []).map((l) => l.text)].filter(Boolean);
		return this.#card<NoticeCard>('notice', `${turn}.${what}`, words.join('. ').replace(/\.\./g, '.'), {
			...body,
			title
		});
	}

	#card<T extends HelpCard | NoticeCard>(type: T['type'], id: string, fallback: string, body: T['body']): T {
		this.#cards.add(id);
		return { type, version: CARD_SCHEMA_VERSION, id, fallback, body } as T;
	}
}

function isAdmin(h: StubHousehold): boolean {
	return h.member(h.me)?.admin === true;
}

function nameIn(h: StubHousehold, id: string): string {
	return h.member(id)?.name ?? id;
}

/** "Akash" or "Akash and Mashu": who an admin's decision goes to. */
function adminsOf(h: StubHousehold): string {
	return listWords(h.members.filter((m) => m.admin).map((m) => m.name)) || 'An admin';
}

/** "Akash is the household’s admin." */
function adminLine(h: StubHousehold): string {
	const admins = h.members.filter((m) => m.admin).map((m) => m.name);
	return admins.length === 1
		? `${admins[0] ?? ''} is the household’s admin.`
		: `${listWords(admins)} are the household’s admins.`;
}

/** "Tue 1 Dec close": the prices the pages stay at while paused. */
function prices(h: StubHousehold): string {
	return h.scenes.clock.prices_label;
}
