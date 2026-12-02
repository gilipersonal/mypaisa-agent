/** What waits in the composer (MA-80): the words, and the page a page's Ask put them there from, so the sent message
 * says "from Home's page". The shell holds one for the chat, so the sheet and the Chat tab show the same half-typed
 * message. Clearing the words forgets the page: what the member types next is their own. */
export class ChatDraft {
	#text = $state('');
	/** The page or record the words came from, while they are still there. */
	from = $state<string | undefined>();

	get text(): string {
		return this.#text;
	}

	set text(value: string) {
		this.#text = value;
		if (value.trim() === '') this.from = undefined;
	}

	/** A page's Ask: the question in the composer, in place of anything typed, for the member to edit or send. */
	put(question: string, from: string): void {
		this.#text = question;
		this.from = from;
	}

	/** Sending `text`: the page it came from, edited or not, which the draft then forgets; a command typed over the
	 * words (/web) is not about the page. */
	sent(text: string): string | undefined {
		const from = text.trim().startsWith('/') ? undefined : this.from;
		this.from = undefined;
		return from;
	}
}
