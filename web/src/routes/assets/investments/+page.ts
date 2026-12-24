// The page of every investment together went (MA-476): an address kept from it opens Assets with the Investments open.
import { redirect } from '@sveltejs/kit';

export function load(): never {
	redirect(307, '/assets/kind/investments');
}
