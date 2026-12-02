/** What a page may ask of the shell around it: bring the chat into view at whatever width the window is, put a question
 * in its composer, or open the file picker for it. Nothing is created on a page; these only start a conversation. */
import { getContext, setContext } from 'svelte';

export interface ShellActions {
	/** Brings the chat into view; with a question, asks it there too, as a page's shortcut chip does. `from` names the
	 * page that asked (MA-80: "from Flat, Pune's page"), drawn on the member's message. */
	openChat(question?: string, from?: string): void;
	/** MA-80 (a1): brings the chat into view with the question waiting in the composer, the caret at its end, never
	 * sent: the member edits it or sends it. A page's Ask and Home's "Why?" use it. */
	compose(question: string, from: string): void;
	attachFile(): void;
}

/** The shell's own moves the actions are made of. */
export interface ShellParts {
	/** Brings the chat into view; `fromPage` when a page opened it with nothing to ask, so a check-in can take focus. */
	show(fromPage: boolean): Promise<void>;
	send(question: string, from?: string): Promise<void>;
	/** Puts the words in the composer. */
	put(question: string, from: string): void;
	/** After the chat is in view with the words in it: the caret goes to their end. */
	composed(from: string): void;
	pick(): void;
}

export function shellActions(parts: ShellParts): ShellActions {
	return {
		openChat: (question, from) => {
			void parts.show(question === undefined).then(() => (question ? parts.send(question, from) : undefined));
		},
		compose: (question, from) => {
			parts.put(question, from);
			void parts.show(false).then(() => {
				parts.composed(from);
			});
		},
		attachFile: () => {
			void parts.show(false).then(() => {
				parts.pick();
			});
		}
	};
}

const KEY = Symbol('mp.shell');

export function provideShell(actions: ShellActions): void {
	setContext(KEY, actions);
}

export function useShell(): ShellActions {
	const actions = getContext<ShellActions | undefined>(KEY);
	if (!actions) throw new Error('a page is used outside the shell');
	return actions;
}
