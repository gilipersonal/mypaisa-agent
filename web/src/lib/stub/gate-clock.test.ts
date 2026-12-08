/** The web gate's second clocks (MA-35 review round 2, R2-a1): `scripts/web_gates.sh` runs the suite again with `TZ`
 * set to a clock far from London and names that clock in `MP_GATE_CLOCK`. This canary proves the clock reached the
 * tests: a config that pins the tests back to London (`test.env.TZ`) would make the rerun prove nothing while its log
 * still looked right. It compares times, not names (ICU may report Kolkata as its older alias, Calcutta), at two
 * moments, so a clock's summer time counts too. Outside the gate's reruns `MP_GATE_CLOCK` is unset and the case is
 * skipped. The gate runs this file alone before each rerun, so a deleted canary fails too ("No test files found"). */
import { describe, expect, it } from 'vitest';

const gateClock = process.env.MP_GATE_CLOCK;

/** A moment's hour and minute as this process's own clock shows them. */
const local = (at: Date) => `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;

/** The same moment's hour and minute on the named clock. */
const on = (at: Date, timeZone: string) =>
	new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at);

describe('MA-35: the web gate’s second clock reaches the tests', () => {
	it.runIf(gateClock !== undefined)('MA-35: the suite runs on the clock the gate names', () => {
		const clock = gateClock ?? '';
		for (const at of [new Date(Date.UTC(2026, 0, 15, 12, 0)), new Date(Date.UTC(2026, 6, 15, 12, 0))]) {
			expect(local(at)).toBe(on(at, clock));
		}
	});
});
