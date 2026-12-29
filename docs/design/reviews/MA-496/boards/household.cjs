// MA-496: what a canvas needs of the made-up household that its records do not hold. Each takes the views' records (kit/records.json) and changes them;
// no figure is new. The households of 25, of two and of no debts are the live drawing's own (1d/debts.js: #many, #few, #none).
module.exports = {
	/* the card on Wed 2 Dec: its statement's day has come and no statement with it. The build says "not in yet" (build-plan.md, rule 4) */
	late(K) {
		K.debts.card.rows.forEach((r) => { if (r.say === 'to come') r.say = 'not in yet'; });
		const next = K.card.events.rows.find((r) => r.id === 'next'); next.say = 'not in yet'; next.note = next.note.split('; ')[0] + '; MyPaisa asks when it is in: in full, the minimum, or part?';
	},
	/* a home loan with a balance and nothing more: its planned month is taken off, so it has no end */
	noend(K) { const d = K.debts.debts.find((x) => x.id === 'home_loan_1'); d.last_month_owed = null; d.note = d.note.split(' · ')[0]; }
};
