/** How high a payment stands (MA-505). Pure. */
import { mix } from '../../through/sums.ts';
import type { Post } from './places.ts';

/** How high its two halves are, 0 to 1; with amounts hidden every payment is as high as the next. */
export function heightsOf(post: Post, hidden: number): { off: number; interest: number; whole: number } {
	if (post.whole) return { off: 0, interest: 0, whole: 1 };
	const kinds = Number(post.off > 0) + Number(post.interest > 0);
	const even = (own: number): number => (own > 0 ? mix(own, 1 / kinds, hidden) : 0);
	return { off: even(post.off), interest: even(post.interest), whole: 0 };
}
