/** The day's own colours, for the night (MA-496): the dark theme's are pastels made for a thin mark on navy, and a whole sea
 * of them glares. They are read inside an element that names the light theme, as the world's paint is (world/stuff.ts). */
const DAYS = { '--cd-blue': '--mp-chart-2', '--cd-gold': '--mp-chart-4', '--cd-plum': '--mp-chart-5' } as const;

/** As a style: `--cd-blue:…`. Empty where there is no page; the stylesheet then has its own. */
export function dayStyle(page: Document | undefined = typeof document === 'undefined' ? undefined : document): string {
	if (!page) return '';
	const probe = page.createElement('i');
	probe.className = 't-light';
	probe.hidden = true;
	page.body.append(probe);
	const style = getComputedStyle(probe);
	const out = Object.entries(DAYS).flatMap(([name, token]) => {
		const value = style.getPropertyValue(token).trim();
		return value ? [`${name}:${value}`] : [];
	});
	probe.remove();
	return out.join(';');
}
