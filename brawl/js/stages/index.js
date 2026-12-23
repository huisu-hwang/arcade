/* 무대 목록과 세계에 무대 만들기. */
import { createBody, CAT, ALL } from '../physics/body.js';
import { box } from '../physics/shapes.js';
import { ROOFTOP } from './rooftop.js';

export const STAGES = { rooftop: ROOFTOP };

/** 무대의 정적 강체를 세계에 넣고 목록을 돌려준다. */
export function buildStage(world, def) {
  return def.bodies.map((s) => world.addBody(createBody({
    shape: box(s.box[0], s.box[1]), x: s.x, y: s.y, angle: s.angle || 0,
    friction: 0.8, restitution: 0.1, category: CAT.WORLD, mask: ALL,
    oneWay: !!s.oneWay, data: { stage: true },
  })));
}
