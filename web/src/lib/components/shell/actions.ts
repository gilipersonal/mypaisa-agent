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
	/** MA-37 (cdraw): an admin's Read it into a card, from Files: the chat comes into view and reads the file into a
	 * card, his act shown as his own message. */
	readFile?(fileId: string): void;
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
	/** MA-37: asks the chat to read a kept file into a card. */
	read?(fileId: string): Promise<void>;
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
		},
		readFile: (fileId) => {
			void parts.show(false).then(() => parts.read?.(fileId));
		}
	};
}

const KEY = Symbol('mp.shell');

export function provideShell(actions: ShellActions): void {
	setContext(KEY, actions);
}

/** The shell's actions where a page is drawn inside it; none where it is drawn on its own, as in a test. */
export function shellIfAny(): ShellActions | undefined {
	return getContext<ShellActions | undefined>(KEY);
}

export function useShell(): ShellActions {
	const actions = getContext<ShellActions | undefined>(KEY);
	if (!actions) throw new Error('a page is used outside the shell');
	return actions;
}
