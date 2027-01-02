/** What grows round a home and round a pension (MA-501): as old as the record is, and never a word about money. Where each
 * stands on the plot, for the 3D island and the drawn one. Pure. */
export interface Growing {
	as: 'tree' | 'bush';
	at: readonly [x: number, z: number];
	high: number;
	/** How much of it was there on the first day. */
	young: number;
	/** From deep to fresh. */
	tint: number;
	apples?: number;
}

export const GARDEN: readonly Growing[] = [
	{ as: 'tree', at: [-2.95, -0.9], high: 2.9, young: 0.36, tint: 0.35, apples: 13 },
	{ as: 'tree', at: [1.95, -2.55], high: 3.3, young: 0.45, tint: 0.7 },
	{ as: 'tree', at: [3, -0.75], high: 1.7, young: 0.3, tint: 0.9 },
	{ as: 'tree', at: [-1.3, -3], high: 2.6, young: 0.45, tint: 0.1 },
	{ as: 'bush', at: [-1.75, 2.25], high: 0.28, young: 0.4, tint: 0 },
	{ as: 'bush', at: [-1.3, 2.55], high: 0.22, young: 0.4, tint: 0 },
	{ as: 'bush', at: [1.55, 2.25], high: 0.27, young: 0.4, tint: 0 },
	{ as: 'bush', at: [2.05, 1.95], high: 0.23, young: 0.4, tint: 0 },
	{ as: 'bush', at: [-3.1, 0.75], high: 0.3, young: 0.4, tint: 0 },
	{ as: 'bush', at: [-3.15, 0.1], high: 0.24, young: 0.4, tint: 0 }
];
export const LAWN: readonly Growing[] = [
	{ as: 'tree', at: [-2.85, -1.55], high: 2.3, young: 0.36, tint: 0.35 },
	{ as: 'tree', at: [2.55, -2.1], high: 2.6, young: 0.45, tint: 0.7 },
	{ as: 'tree', at: [-1.1, -3.05], high: 2.1, young: 0.45, tint: 0.1 },
	{ as: 'bush', at: [-3.25, 0.35], high: 0.3, young: 0.4, tint: 0 },
	{ as: 'bush', at: [-3.05, 0.95], high: 0.22, young: 0.4, tint: 0 },
	{ as: 'bush', at: [3.2, -0.6], high: 0.27, young: 0.4, tint: 0 },
	{ as: 'bush', at: [-0.9, 3.15], high: 0.2, young: 0.4, tint: 0 },
	{ as: 'bush', at: [0.95, 3.1], high: 0.24, young: 0.4, tint: 0 }
];
