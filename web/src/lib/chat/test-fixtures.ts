/** Fixtures for the tests only (MA-37): nothing in the app imports this file. The locked statement's password: the app
 * holds only its hash (`./reader.ts`), so the password itself lives here, never in the app's own code. */
export const STUB_PASSWORD = 'ppf-stub-2026';
