/** What the Projection's cards need to correct a figure in place (MA-201, f1): the page holds which figure is open, the
 * write and its answer, and the cards draw the one editor in the figure's row. */
import type { EditSpec, ProjectionCorrection } from '#lib/wealth/projection.ts';

export interface Correcting {
	editing(target: ProjectionCorrection['target'], id: string): boolean;
	open(target: ProjectionCorrection['target'], id: string): void;
	save(spec: EditSpec, value: string): void;
	cancel(): void;
	/** Why the write service refused the last Save, if it did. */
	readonly error: string | undefined;
	readonly busy: boolean;
}
