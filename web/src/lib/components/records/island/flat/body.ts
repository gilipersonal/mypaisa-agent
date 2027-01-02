/** A record's own island cut from paper (MA-501): what is seen before the 3D one, and where there is none. Every place and
 * every height is the 3D one's (`plan.ts`). */
import type { FlatBody } from '../../../through/types.ts';
import { Lamps } from '../keys.ts';
import { hourAt, type Plan } from '../plan.ts';
import { Ground } from './ground.ts';
import { Paper } from './paper.ts';
import { Scene } from './scenes.ts';
import { coins, pole, Thing } from './thing.ts';

export function paperOf(plan: Plan, night: boolean): FlatBody {
	const paper = new Paper(plan.tale.tone, night);
	const lamps = new Lamps(plan.tale);
	const ground = new Ground(paper, plan);
	const scene = new Scene(paper, plan);
	const thing = new Thing(paper, plan);
	return {
		draw(pose, put) {
			lamps.set(pose);
			return paper.frame({ put, lamps, sway: pose.sway, hour: hourAt(plan.tale, pose.pos) }, () => {
				ground.draw(pose);
				scene.draw(pose);
				thing.draw(pose);
				pole(paper, plan, pose);
				coins(paper, plan, pose);
			});
		}
	};
}
