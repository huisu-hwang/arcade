/* 시뮬레이션 이벤트를 화면 효과 입자로: 예광탄, 폭발, 연기, 점령 고리. 상태에는 영향이 없다. */

import { POINT } from '../core/data.js';

const LIFE = { shot: 0.12, boom: 0.5, death: 1.0, capture: 1.2 };
const TRACER = { arty: '#ffd27a', bomber: '#ffb35c', tank: '#ffe9a8', fighter: '#bfe6ff', heli: '#ffe08a' };
const SIDE = { player: '74,143,231', enemy: '229,83,75' };

export class Effects {
  constructor() { this.items = []; }

  ingest(events) {
    for (const e of events) {
      if (LIFE[e.type]) this.items.push({ ...e, age: 0, life: LIFE[e.type] });
    }
  }

  update(dt) {
    for (const it of this.items) it.age += dt;
    this.items = this.items.filter((it) => it.age < it.life);
  }

  draw(ctx) {
    for (const it of this.items) {
      const k = it.age / it.life;
      if (it.type === 'shot') {
        if (it.line === 'bomber' || it.line === 'arty') continue;   // 범위 공격은 폭발로만 보인다
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = TRACER[it.line] || '#fff6c8';
        ctx.lineWidth = it.line === 'tank' ? 1.6 : 0.9;
        ctx.beginPath(); ctx.moveTo(it.x1, it.y1); ctx.lineTo(it.x2, it.y2); ctx.stroke();
      } else if (it.type === 'boom') {
        ctx.globalAlpha = 0.85 * (1 - k);
        ctx.fillStyle = k < 0.3 ? '#fff2b0' : '#ff8a3d';
        ctx.beginPath(); ctx.arc(it.x, it.y, it.r * (0.4 + 0.8 * k), 0, Math.PI * 2); ctx.fill();
      } else if (it.type === 'death') {
        ctx.globalAlpha = 0.5 * (1 - k);
        ctx.fillStyle = '#3b3b3b';
        ctx.beginPath(); ctx.arc(it.x, it.y - 6 * k, 5 + 9 * k, 0, Math.PI * 2); ctx.fill();
      } else if (it.type === 'capture') {
        const p = POINT[it.point];
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = `rgb(${SIDE[it.side]})`;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(p.x, p.y, 110 + 40 * k, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }
}
