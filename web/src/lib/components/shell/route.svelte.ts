/** Whether a page is on its way (MA-390 1c, t2): set by the layout from the first moment of a navigation until the new
 * page's first figures are in (or the hold ends), read by the route line. */
export const routing = $state({ moving: false });
