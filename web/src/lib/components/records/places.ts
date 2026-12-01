/** The pages a record's sheet points to that are other stories' (Audit, MA-219; Activity): typed as the shell's places,
 * so they resolve whether or not their page is built yet. */
import type { PathnameWithSearchOrHash as Pathname } from '$app/types';

export const AUDIT: Pathname = '/audit';
export const ACTIVITY: Pathname = '/activity';
