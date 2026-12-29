/** Who builds each island (MA-497). Reached only through `world.ts`, so its shapes load with three.js and not before. */
import { cash } from './cash.ts';
import { deposits } from './deposits.ts';
import { investments } from './investments.ts';
import { property } from './land.ts';
import { pensions } from './pensions.ts';
import type { IsleKind, KindMaker } from './types.ts';

export const MAKERS: Record<IsleKind, KindMaker> = { property, pensions, investments, deposits, cash };
