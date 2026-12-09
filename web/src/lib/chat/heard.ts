/** MA-372 (R1-f2): the figures the chat read as an amount out of a member's own message, while it answers that message,
 * so the message can be marked where they stand and Hide amounts hides exactly them. Each reader of an amount
 * (`amountOf`, the register's `amountIn`, a check-in's typed figure) says what it read with `heard`; the fake transport
 * answers each message inside `hearing` and puts the figures on the member's message as `amounts` (`spansOf`). Outside a
 * `hearing` nothing is kept, so a reader run on other words (a file, a card) marks nothing. Synchronous only: a figure
 * read in a later callback is not the message's. */
let open: string[] | undefined;

/** A figure read as an amount, as it stands in the words read ("20,000", "2.6k", "5 lakh"). */
export function heard(figure: string): void {
	open?.push(figure);
}

/** Runs `answer` and returns every figure read as an amount while it ran; a hearing inside another keeps its own. */
export function hearing(answer: () => void): string[] {
	const was = open;
	const mine: string[] = [];
	open = mine;
	try {
		answer();
	} finally {
		open = was;
	}
	return mine;
}
