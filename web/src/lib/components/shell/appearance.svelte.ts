/** The appearance in force (MA-358, Web v4 · Header controls): System, Light or Dark, one setting the header's pill and
 * the palette both change, kept in this browser through appearance.ts. The shell provides it and applies its value to
 * the document. */
import { getContext, setContext } from 'svelte';
import type { KeyValue } from '#lib/chat/outbox.ts';
import { readAppearance, saveAppearance } from './appearance.ts';
import type { Appearance } from './palette.ts';

export class AppearanceSetting {
	value = $state<Appearance>('system');

	/** `change` (MA-390 2a) shows the change between themes: it is given the commit and decides how it is seen. */
	constructor(
		private readonly store?: KeyValue,
		private readonly change: (commit: () => void, next: Appearance) => void = (commit) => {
			commit();
		}
	) {
		this.value = readAppearance(store);
	}

	set(next: Appearance): void {
		if (next === this.value) return;
		this.change(() => {
			this.value = next;
			saveAppearance(this.store, next);
		}, next);
	}
}

const KEY = Symbol('mp.appearance');

export function provideAppearance(setting: AppearanceSetting): AppearanceSetting {
	setContext(KEY, setting);
	return setting;
}

export function useAppearance(): AppearanceSetting {
	const setting = getContext<AppearanceSetting | undefined>(KEY);
	if (!setting) throw new Error('the appearance is used outside the shell that provides it');
	return setting;
}
