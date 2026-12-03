/** What Spend's dialogs say before the check (Web v4 · Admin center 1a sections 3 and 4): the before and after, the
 * step MyPaisa is put on, the steps at the new value, and why a value is refused. Worked out from the page's figures,
 * with the same rules the api checks (`#lib/api/admin.ts`). */
import {
	addDays,
	ceilingVerdict,
	ladderAt,
	ordinal,
	renewalDates,
	stepAt,
	stepsValid,
	type AwsSpend,
	type ClaudeSpend,
	type Steps
} from '#lib/api/admin.ts';
import { gbp, usd, type Rich } from './rich.ts';

const n = (d: string) => Number(d);
const pct = (part: number, whole: number) => Math.round((part / whole) * 100);

/** The ceiling's floor and limits as numbers. */
function limits(c: ClaudeSpend) {
	return { floor: n(c.floor), hard: n(c.hard), dev: n(c.dev), credit: n(c.credit), spent: n(c.spent) };
}

/** "Akash", "Akash and Mashu", "Akash, Mashu and Mani": the members as a sentence names them. */
function andNames(names: readonly string[]): string {
	if (names.length <= 1) return names[0] ?? '';
	return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1] ?? ''}`;
}

/** "about £108": a dollar figure in pounds at the head's rate. */
export function inPounds(dollars: number, c: ClaudeSpend): number {
	return Math.round(dollars / n(c.usdGbp));
}

export interface CeilingPreview {
	state: 'ok' | 'err' | 'same';
	/** Why it is refused, under the figure. */
	refusal?: Rich;
	/** "To go past $160": the way round, for a value above the hard limit. */
	wayRound?: Rich[];
	/** Past the credit: how far, in dollars, and the warning's words. */
	pastCredit: number;
	pastWords?: Rich;
	yes?: { title: string; sub: Rich };
	/** Below what is spent: Claude stops at once. */
	stops?: Rich;
	cons: Rich[];
	ladder: { percent: number; title: string; usd: number; now: boolean }[];
	what: string;
	off?: string;
}

export function ceilingPreview(value: number, c: ClaudeSpend, hidden: boolean, yes: boolean): CeilingPreview {
	const l = limits(c);
	const current = n(c.ceiling);
	const v = ceilingVerdict(value, current, l);
	const base = { pastCredit: 0, cons: [] as Rich[], ladder: [] as CeilingPreview['ladder'] };
	if (!v.ok) {
		if (v.why === 'unchanged') {
			return { ...base, state: 'same', what: '', off: 'Nothing to confirm until the ceiling changes.' };
		}
		const off = 'Nothing to confirm while the value is refused.';
		if (v.why === 'above-hard') {
			const past = value + l.dev - l.credit;
			return {
				...base,
				state: 'err',
				refusal: ['Above prod’s hard limit, ', usd(l.hard), '. Nothing has changed.'],
				wayRound: [
					['In the Claude Console, raise the prod workspace’s spend limit.'],
					['Here, choose Type the hard limit, and type the new one.'],
					[
						'Move the ceiling again. With dev at ',
						usd(l.dev),
						', ',
						usd(value),
						...(past > 0
							? [
									' is ',
									usd(past),
									' past the ',
									usd(l.credit),
									' credit, about ',
									gbp(inPounds(past, c)),
									': it asks for your yes, and the extra needs a card on the Console.'
								]
							: [' is within the ', usd(l.credit), ' credit.'])
					]
				],
				what: '',
				off
			};
		}
		return {
			...base,
			state: 'err',
			refusal:
				v.why === 'below-floor'
					? ['Below the ', usd(l.floor), ' floor. Nothing has changed.']
					: ['Type whole dollars. Nothing has changed.'],
			what: '',
			off
		};
	}
	const share = (l.spent / value) * 100;
	const step = stepAt(share, c.steps);
	const ladder = ladderAt(value, c.steps).map((r) => ({ ...r, now: r.title === step }));
	const spentWhole = usd(l.spent);
	if (v.pastCredit > 0) {
		const amounts = ladder.map((r) => usd(r.usd));
		const sentence: Rich = [
			spentWhole,
			' of ',
			usd(value),
			` is ${String(pct(l.spent, value))}%: MyPaisa `,
			...(step === c.step ? ['stays on ', { b: step }] : ['moves to ', { b: step }]),
			'. The steps move to ',
			amounts[0] ?? '',
			', ',
			amounts[1] ?? '',
			', ',
			amounts[2] ?? '',
			' and ',
			amounts[3] ?? '',
			'.'
		];
		return {
			state: 'ok',
			pastCredit: v.pastCredit,
			pastWords: [
				usd(value),
				' here and dev’s ',
				usd(l.dev),
				' is ',
				usd(value + l.dev),
				' a month: ',
				usd(v.pastCredit),
				' past the credit, about ',
				gbp(inPounds(v.pastCredit, c)),
				'. The extra is billed to the card on the Claude Console; auto-reload stays off.'
			],
			yes: {
				title: hidden
					? 'Yes, let prod go past the credit this cycle'
					: `Yes, let prod go up to $${String(v.pastCredit)} past the credit this cycle`,
				sub: [
					'About ',
					gbp(inPounds(v.pastCredit, c)),
					', on the card on the Claude Console. Asked again each time the ceiling goes past it.'
				]
			},
			cons: [sentence],
			ladder: [],
			what: hidden
				? 'move the prod ceiling past the credit'
				: `move the prod ceiling to $${String(value)}, $${String(v.pastCredit)} past the credit`,
			...(yes ? {} : { off: 'Tick the yes above first: it is past the credit.' })
		};
	}
	if (v.belowSpent) {
		return {
			state: 'ok',
			pastCredit: 0,
			stops: [
				usd(l.spent, true),
				' is already spent this cycle, more than ',
				usd(value),
				'. From the next call MyPaisa is on ',
				{ b: 'Templates only' },
				` until ${c.renews}, or until the ceiling is above `,
				usd(l.spent, true),
				'.'
			],
			cons: [
				['Buttons and guided flows still work, and alerts are never dropped: a template needs no model.'],
				[`${andNames(c.members.map((m) => m.name))} see one line in the chat: Claude is paused until ${c.renews}.`]
			],
			ladder: [],
			what: hidden
				? 'set the ceiling below what is spent and stop Claude now'
				: `set the ceiling to $${String(value)} and stop Claude now`
		};
	}
	return {
		state: 'ok',
		pastCredit: 0,
		cons: [
			[
				spentWhole,
				' of ',
				usd(value),
				` is ${String(pct(l.spent, value))}%: MyPaisa `,
				...(step === c.step ? ['stays on ', { b: step }, ', as now.'] : ['moves to ', { b: step }, '.'])
			],
			[`From the next model call, to the renewal on ${c.renews}; then it stays.`]
		],
		ladder,
		what: hidden ? 'move the prod ceiling' : `move the prod ceiling to $${String(value)}`
	};
}

export interface HardPreview {
	state: 'ok' | 'err' | 'same';
	refusal?: Rich;
	cons: Rich[];
	/** Whether the third line, past the credit, applies. */
	pastCredit: boolean;
	what: string;
	off?: string;
}

export function hardLimitPreview(value: number, c: ClaudeSpend): HardPreview {
	const l = limits(c);
	const ceiling = n(c.ceiling);
	if (value === l.hard)
		return { state: 'same', cons: [], pastCredit: false, what: '', off: 'Nothing to confirm until the limit changes.' };
	if (!Number.isInteger(value) || value < ceiling) {
		return {
			state: 'err',
			refusal: ['Under the ', usd(ceiling), ' ceiling: move the ceiling down first. Nothing has changed.'],
			cons: [],
			pastCredit: false,
			what: '',
			off: 'Nothing to confirm while the value is refused.'
		};
	}
	const room = l.credit - l.dev;
	const past = value > room;
	return {
		state: 'ok',
		pastCredit: past,
		cons: [
			['MyPaisa can’t read the Claude Console: type exactly the prod workspace’s spend limit, as you set it there.'],
			['The ceiling stays ', usd(ceiling), ' until you move it; it can then go up to ', usd(value), '.'],
			...(past
				? [
						[
							'With dev’s ',
							usd(l.dev),
							', a prod ceiling over ',
							usd(room),
							' is past the ',
							usd(l.credit),
							' credit. Moving it there asks for your yes.'
						] as Rich
					]
				: []),
			['Dev’s hard limit is typed on dashboard-dev.']
		],
		what: `set prod’s hard limit to $${String(value)}`
	};
}

export interface StepsPreview {
	valid: boolean;
	changed: (keyof Steps)[];
	ba: { was: Rich; now: Rich }[];
	cons: Rich[];
	what: string;
	off?: string;
}

const STEP_TITLE: Record<keyof Steps, string> = {
	heads: 'A heads-up',
	savers: 'Savers',
	essentials: 'Essentials only'
};

export function stepsPreview(next: Steps, c: ClaudeSpend): StepsPreview {
	const ceiling = n(c.ceiling);
	const keys = ['heads', 'savers', 'essentials'] as const;
	const changed = keys.filter((k) => next[k] !== c.steps[k]);
	const valid = stepsValid(next);
	const at = (p: number) => usd(Math.round((ceiling * p) / 100));
	const ba = changed.map((k) => ({
		was: [`${STEP_TITLE[k]} at ${String(c.steps[k])}%, `, at(c.steps[k])] as Rich,
		now: [`${STEP_TITLE[k]} at ${String(next[k])}%, `, at(next[k])] as Rich
	}));
	const spent = n(c.spent);
	const step = stepAt((spent / ceiling) * 100, next);
	const first = changed[0];
	return {
		valid,
		changed,
		ba,
		cons: [
			[
				usd(spent),
				' of ',
				usd(ceiling),
				` is ${String(c.percent)}%: `,
				...(step === c.step ? ['nothing changes today.'] : ['MyPaisa moves to ', { b: step }, ' from the next call.'])
			],
			['Each step stays above the one below it, 5 points apart at least.']
		],
		what: changed.length === 1 && first ? `move ${STEP_TITLE[first]} to ${String(next[first])}%` : 'change the steps',
		...(!valid
			? { off: 'Each step stays above the one below it, 5 points apart at least.' }
			: changed.length === 0
				? { off: 'Nothing to confirm until a step changes.' }
				: {})
	};
}

const WORDS = [
	'no',
	'one',
	'two',
	'three',
	'four',
	'five',
	'six',
	'seven',
	'eight',
	'nine',
	'ten',
	'eleven',
	'twelve',
	'thirteen',
	'fourteen',
	'fifteen',
	'sixteen',
	'seventeen',
	'eighteen',
	'nineteen',
	'twenty'
];

function inWords(k: number): string {
	return WORDS[k] ?? String(k);
}

export interface RenewalPreview {
	cons: Rich[];
	what: string;
	off?: string;
}

/** A new renewal day, from `today`: the cycle ends the day before it next falls, early or late against now. */
export function renewalPreview(day: number, c: ClaudeSpend, today: string): RenewalPreview {
	if (day === c.renewalDay) return { cons: [], what: '', off: 'Nothing to confirm until the day changes.' };
	const was = addDays(renewalDates(c.renewalDay, today).next, -1);
	const { next } = renewalDates(day, today);
	const end = addDays(next, -1);
	const shift = Math.round((Date.parse(was) - Date.parse(end)) / 86_400_000);
	const when =
		shift > 0
			? `${inWords(shift)} day${shift === 1 ? '' : 's'} early`
			: `${inWords(-shift)} day${shift === -1 ? '' : 's'} late`;
	return {
		cons: [
			[`This cycle ends ${label(end)}, ${when}; its `, usd(n(c.ceiling)), ' ceiling holds to then.'],
			[`From ${label(next)} the meter starts again at `, usd(0), ` on the ${ordinal(day)} of each month.`],
			['Change it only when the Console’s day has changed too, or the meter and the bill disagree for those days.']
		],
		what: `renew the cycle on the ${ordinal(day)}`
	};
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Sat 31 Oct". */
function label(iso: string): string {
	const d = new Date(`${iso}T00:00:00Z`);
	return `${WEEKDAYS[d.getUTCDay()] ?? ''} ${String(d.getUTCDate())} ${MONTHS[d.getUTCMonth()] ?? ''}`;
}

export interface Guards {
	share: number;
	dayTimes: number;
	calls: number;
}

export interface GuardsPreview {
	ba: { was: Rich; now: Rich }[];
	cons: Rich[];
	what: string;
	off?: string;
	/** Each member's share in dollars, at the new share. */
	each: number;
	/** The day guard in dollars, at the new multiple. */
	day: number;
}

export function guardsPreview(next: Guards, c: ClaudeSpend): GuardsPreview {
	const cycleDays = c.cycleDays;
	const ceiling = n(c.ceiling);
	const each = Math.round((ceiling * next.share) / 100);
	const wasEach = Math.round((ceiling * c.memberShare) / 100);
	const day = Math.round((ceiling / cycleDays) * next.dayTimes);
	const wasDay = Math.round((ceiling / cycleDays) * c.dayTimes);
	const ba: GuardsPreview['ba'] = [];
	if (next.share !== c.memberShare) ba.push({ was: [usd(wasEach), ' each'], now: [usd(each), ' each'] });
	if (next.dayTimes !== c.dayTimes)
		ba.push({ was: ['about ', usd(wasDay), ' a day'], now: ['about ', usd(day), ' a day'] });
	if (next.calls !== c.calls) {
		ba.push({ was: [`${String(c.calls)} calls a run`], now: [`${String(next.calls)} calls a run`] });
	}
	const over = c.members.filter((m) => n(m.spent) > each);
	const ess = `${String(c.steps.essentials)}%`;
	const last = c.members.length - 1;
	const used: Rich = c.members.flatMap((m, i) => [
		i === 0 ? '' : i === last ? ' and ' : ', ',
		m.name,
		i === 0 ? ' has used ' : ' ',
		usd(n(m.spent), true)
	]);
	const cons: Rich[] = [
		over.length === 0
			? [
					...used,
					' this cycle, ',
					c.members.length > 2 ? 'all under ' : c.members.length > 1 ? 'both under ' : 'under ',
					usd(each),
					': nothing changes today.'
				]
			: [
					andNames(over.map((m) => m.name)),
					over.length > 1 ? ' have used more than ' : ' has used more than ',
					usd(each),
					`: that chat runs at the ${ess} step from the next call.`
				],
		['Past ', usd(each), `, that member’s chat runs at the ${ess} step to the renewal.`]
	];
	const changes = [next.share !== c.memberShare, next.dayTimes !== c.dayTimes, next.calls !== c.calls];
	const count = changes.filter(Boolean).length;
	const what =
		count !== 1
			? 'change the guards'
			: changes[0]
				? `set each member’s share to ${String(next.share)}%`
				: changes[1]
					? `set the day guard to ${String(next.dayTimes)} × the daily average`
					: `stop a run at ${String(next.calls)} model calls`;
	return {
		ba,
		cons,
		what,
		...(count === 0 ? { off: 'Nothing to confirm until a guard changes.' } : {}),
		each,
		day
	};
}

export interface AwsPreview {
	state: 'ok' | 'err' | 'same';
	refusal?: Rich;
	capChanged: boolean;
	steps: { percent: number; title: string; at: Rich; on: boolean; fixed: boolean }[];
	switchBa?: { was: Rich; now: Rich };
	warn?: { title: Rich; words: Rich };
	cons: Rich[];
	what: string;
	off?: string;
}

export function awsPreview(cap: number, pauseAt80: boolean, pauseAt100: boolean, a: AwsSpend): AwsPreview {
	const was = n(a.cap);
	const backstop = n(a.backstop);
	const spent = n(a.spent);
	const capChanged = cap !== was;
	const s80 = pauseAt80 !== a.pauseAt80;
	const s100 = pauseAt100 !== a.pauseAt100;
	const refused = !Number.isInteger(cap) || cap < 5 || cap >= backstop;
	const at = (p: number) => gbp(Math.round(cap * p * 100) / 100);
	const steps = [
		{
			percent: 50,
			title: 'Tell the admins',
			at: ['at ', at(0.5), ', and when the forecast passes the cap'] as Rich,
			on: true,
			fixed: true
		},
		{ percent: 80, title: 'Pause dev’s schedules', at: ['at ', at(0.8)] as Rich, on: pauseAt80, fixed: false },
		{
			percent: 100,
			title: 'Pause dev, and prod’s back-fills and nightly exports',
			at: ['at ', at(1)] as Rich,
			on: pauseAt100,
			fixed: false
		}
	];
	if (refused) {
		return {
			state: 'err',
			refusal: ['At or past the ', gbp(backstop), ' backstop: raising that is a pull request. Nothing has changed.'],
			capChanged,
			steps,
			cons: [],
			what: '',
			off: 'Nothing to confirm while the value is refused.'
		};
	}
	const reached = (spent / cap) * 100;
	const stepWords =
		reached >= 100
			? 'the 100% step is reached'
			: reached >= 80
				? 'the 80% step is reached'
				: reached >= 50
					? 'the 50% step is reached'
					: 'no step is reached';
	const out: AwsPreview = {
		state: capChanged ? 'ok' : 'same',
		capChanged,
		steps,
		cons: capChanged
			? [
					[gbp(spent), ' of ', gbp(cap), ` is ${String(Math.round(reached))}%: ${stepWords}.`],
					['AWS Budgets’ backstop stays ', gbp(backstop), ', made by Terraform: keep the cap under it.']
				]
			: [],
		what: ''
	};
	if (s80) {
		out.switchBa = pauseAt80
			? { was: ['80%: tell only'], now: ['80%: pause dev’s schedules'] }
			: { was: ['80%: pause dev’s schedules'], now: ['80%: tell only'] };
		if (!pauseAt80) {
			out.warn = {
				title: ['Dev keeps running past ', at(0.8)],
				words: ['At 80% the admins are told and nothing pauses; dev pauses only at ', at(1), '.']
			};
		}
	} else if (s100) {
		out.switchBa = pauseAt100
			? { was: ['100%: tell only'], now: ['100%: pause dev and prod’s back-fills'] }
			: { was: ['100%: pause dev and prod’s back-fills'], now: ['100%: tell only'] };
		if (!pauseAt100) {
			out.warn = {
				title: ['Nothing pauses past ', at(1)],
				words: ['At 100% the admins are told and nothing pauses; the ', gbp(backstop), ' backstop is the last stop.']
			};
		}
	}
	const changes = [capChanged, s80, s100].filter(Boolean).length;
	out.what =
		changes > 1
			? 'change the AWS cap and its steps'
			: capChanged
				? `set the AWS cap to £${String(cap)}`
				: s80
					? pauseAt80
						? 'pause dev at 80% again'
						: 'stop pausing dev at 80%'
					: pauseAt100
						? 'pause at 100% again'
						: 'stop pausing at 100%';
	if (changes === 0) out.off = 'Nothing to confirm until the cap or a step changes.';
	return out;
}
