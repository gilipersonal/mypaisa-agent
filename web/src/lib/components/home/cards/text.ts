/** How Home's month and what-moved cards write their amounts (MA-95): every amount through `maskedMoney`, so Hide
 * amounts shows the fixed `£••••` (the owner's pick, 1 Dec 2026) and a screen reader hears "hidden". The cards render
 * through these, and the tests read every text the cards show through them. The web door's own; no framework. */
import { hideAmounts, maskedMoney } from '#lib/privacy/mask.ts';
import type { Said } from '#lib/wealth/forecast.ts';
import type { CashFlow, Fig, Moved, Part, SavingSplit } from '#lib/wealth/overview.ts';

/** An amount with the words that travel with it: "▲ £436", "£3,072"; "▲ £••••" in privacy mode. */
export function figText(fig: Fig, privacy: boolean): string {
	return `${fig.pre ?? ''}${maskedMoney(fig.amount, fig.currency, privacy, { whole: true })}${fig.post ?? ''}`;
}

/** Words with their amounts, as one string. */
export function saidText(parts: readonly Said[], privacy: boolean): string {
	return parts.map((p) => (p.fig ? figText(p.fig, privacy) : (p.text ?? ''))).join('');
}

/** What a screen reader hears: the amounts read out, or "hidden" in privacy mode. */
export function spokenText(parts: readonly Said[], privacy: boolean): string {
	return hideAmounts(saidText(parts, false), privacy);
}

/** The words under the cash flow's rows: with Hide amounts on, the board's words with no amounts in them. */
export function footText(flow: CashFlow, privacy: boolean): string {
	return privacy ? flow.footHidden : saidText(flow.foot, false);
}

/** A bar's place on its track, as CSS percentages. */
export function pc(share: number): string {
	return `${String(Math.round(Math.max(0, Math.min(1, share)) * 10000) / 100)}%`;
}

function flowTexts(flow: CashFlow, privacy: boolean): string[] {
	return [
		flow.title,
		flow.left ? figText(flow.left, privacy) : '',
		flow.leftLine,
		flow.verdict ? saidText(flow.verdict.said, privacy) : '',
		flow.axis,
		flow.total ? figText(flow.total, privacy) : '',
		...flow.rows.flatMap((r) => [r.label, saidText(r.note, privacy), figText(r.fig, privacy), r.share]),
		footText(flow, privacy),
		spokenText(flow.aria, privacy),
		flow.barAria
	];
}

function movedTexts(m: Moved, privacy: boolean, open: boolean): string[] {
	return [
		m.title,
		m.aside,
		m.head ? figText(m.head.fig, privacy) : '',
		m.head ? saidText(m.head.line, privacy) : '',
		m.wait?.title ?? '',
		m.wait?.text ?? '',
		...m.parts.flatMap((p) => [
			p.label,
			saidText(p.note, privacy),
			p.fig ? figText(p.fig, privacy) : '',
			p.verb,
			p.aria,
			...(open
				? p.records.flatMap((r) => [r.name, saidText(r.note, privacy), figText(r.fig, privacy)]).concat(p.recordsNote)
				: [])
		]),
		m.zero ? m.zero.text : '',
		m.zero ? figText(m.zero.fig, privacy) : '',
		m.total ? figText(m.total.fig, privacy) : '',
		...(open && m.technical
			? [m.technical.lead, m.technical.head, ...m.technical.rows.map((r) => `${r.key} ${saidText(r.value, privacy)}`)]
			: []),
		...(m.previous ? [m.previous.label, m.previous.note, ...movedTexts(m.previous.moved, privacy, open)] : [])
	];
}

function savingTexts(s: SavingSplit, privacy: boolean): string[] {
	return [
		s.title,
		saidText(s.aside, privacy),
		...s.rows.flatMap((r) => [r.label, saidText(r.note, privacy), figText(r.fig, privacy), r.shareText]),
		s.note,
		s.link.text
	];
}

/** Every text one of the cards shows, with each part and Technical open when `open`: what Hide amounts must cover. */
export function cardTexts(part: Part, privacy: boolean, open = true): string[] {
	if (part.kind === 'cashflow') return flowTexts(part.flow, privacy).filter(Boolean);
	if (part.kind === 'moved') return movedTexts(part.moved, privacy, open).filter(Boolean);
	if (part.kind === 'saving') return savingTexts(part.saving, privacy).filter(Boolean);
	return [];
}
