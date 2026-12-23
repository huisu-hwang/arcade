/* F2 디버그 오버레이: 모양 윤곽, 관절, 접촉 법선, 파이터 상태, 프레임 시간. 개발용으로 남겨 둔다. */
import { segmentOf, boxCorners } from '../physics/shapes.js';

export function drawOverlay(ctx, match, view, stats) {
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(80, 230, 255, 0.9)';
  for (const b of match.world.bodies) {
    ctx.beginPath();
    if (b.shape.type === 'box') {
      boxCorners(b.shape, b.x, b.y, b.angle).forEach((p, i) => {
        const s = view.toScreen(p.x, p.y);
        if (i) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y);
      });
      ctx.closePath();
    } else {
      const g = segmentOf(b.shape, b.x, b.y, b.angle);
      const a = view.toScreen(g.ax, g.ay), c = view.toScreen(g.bx, g.by);
      const r = g.r * view.ppm;
      const ang = Math.atan2(c.y - a.y, c.x - a.x);
      ctx.arc(a.x, a.y, r, ang + Math.PI / 2, ang + Math.PI * 1.5);
      ctx.arc(c.x, c.y, r, ang - Math.PI / 2, ang + Math.PI / 2);
      ctx.closePath();
    }
    ctx.stroke();
  }
  // 관절
  ctx.fillStyle = '#ff4d6d';
  for (const j of match.world.joints) {
    const c = Math.cos(j.a.angle), s = Math.sin(j.a.angle);
    const p = view.toScreen(j.a.x + c * j.ax - s * j.ay, j.a.y + s * j.ax + c * j.ay);
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  // 접촉 법선 (마지막 서브스텝)
  ctx.strokeStyle = '#7dff7a';
  for (const m of match.world.contacts) {
    for (const p of m.points) {
      const c = Math.cos(m.a.angle), s = Math.sin(m.a.angle);
      const wx = m.a.x + c * p.la.x - s * p.la.y, wy = m.a.y + s * p.la.x + c * p.la.y;
      const a = view.toScreen(wx, wy), b = view.toScreen(wx + p.nx * 0.25, wy + p.ny * 0.25);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  // 글자
  ctx.font = '12px ui-monospace, monospace';
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 3;
  const lines = [
    `fps ${stats.fps.toFixed(0)}  step ${stats.stepMs.toFixed(2)}ms  bodies ${match.world.bodies.length}  hitstop ${match.hitstop}`,
    ...match.fighters.map((f) => `#${f.id} ${f.state.padEnd(7)} c=${f.c.toFixed(2)} ${f.percent.toFixed(1)}%  g=${f.grounded ? 1 : 0} d=${Number.isFinite(f.groundDist) ? f.groundDist.toFixed(2) : '-'} move=${f.move ? f.move.def.id + ':' + f.move.frame : '-'}`),
    ...stats.log.slice(-5),
  ];
  lines.forEach((t, i) => { ctx.strokeText(t, 12, 20 + i * 16); ctx.fillText(t, 12, 20 + i * 16); });
  ctx.restore();
}
