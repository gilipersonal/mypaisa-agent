/** For the tests only (MA-505): a debt's story as its page asks for it, and every word of one. */
import { hideDebt } from '../hide.ts';
import { storyOf as cardOf } from '../card/story.ts';
import type { HoldPart } from '../hold/subject.ts';
import { storyOf as clearOf } from '../level/clear.ts';
import { storyOf as openOf } from '../level/open.ts';
import type { DrawnSheet, StoryModule } from './picture.ts';
import { storyOf as loanOf } from './repays.ts';
import type { Story, Tale } from './story.ts';

const WAYS = { repays: loanOf, level: loanOf, open: openOf, clear: clearOf, card: cardOf } satisfies Record<
	string,
	StoryModule['storyOf']
>;
const PARTS = ['own', 'owed', 'thing', 'pay', 'ring', 'chain', 'key', 'coil', 'turn', 'undrawn', 'date'] as const;
export const NEAR: readonly HoldPart[] = [...PARTS, 'payment', 'rate', 'ends'];

export function told(sheet: DrawnSheet, hidden = false): Story {
	const { draw } = sheet.drawn;
	const drawn = hidden ? hideDebt(sheet.drawn) : sheet.drawn;
	const story = WAYS[draw.kind === 'card' ? 'card' : draw.way]({ sheet, drawn, hidden });
	if (!story) throw new Error(`${sheet.title} has no story`);
	return story;
}

/** A tale's words with its figures in their places, as they are sent. */
export const wordsOf = (tale: Tale | null): string =>
	tale
		? [
				tale.name,
				tale.fig?.amount ?? tale.text ?? '',
				...(tale.line ?? []).map((bit) => bit.text ?? bit.fig?.amount ?? ''),
				...(tale.short ?? []).map((bit) => bit.text ?? bit.fig?.amount ?? ''),
				...(tale.pairs ?? []).flatMap((p) => [p.label, p.fig?.amount ?? p.text ?? '', p.note ?? '']),
				...(tale.sums ?? []).flatMap((sum) => [sum.label, sum.total.amount, ...sum.parts.map((p) => p.say)])
			].join(' ')
		: '';
/** All that is said at one place, whatever is gone near to, its labels and the ruler's marks there among it. */
export const allAt = (story: Story, place: number): string =>
	[
		wordsOf(story.at(place)),
		...NEAR.map((part) => wordsOf(story.near(part, place))),
		...story.plates(place).flatMap((p) => [p.text, p.fig?.amount ?? '', p.sub ?? '', p.say]),
		...story.dates.marks.filter((m) => m.at === story.dates.on(place)).flatMap((m) => [m.short ?? '', m.sub ?? ''])
	].join(' | ');
