/* 키네틱 샌드.
 *
 * 모래는 두 가지로 나눠 다룬다.
 *   조각 — 다져진 덩어리. Matter.js 강체라 무게와 마찰대로 기대고, 미끄러지고, 넘어진다.
 *          칼이 들어간 점과 나온 점을 잇는 직선으로 둘로 갈라 새 강체 둘로 바꾼다.
 *   흩어진 모래 — 기둥마다 높이만 기억한다. 안식각보다 가파르면 흘러내린다. 물리에는 넣지 않는다.
 *
 * 조각이 어떻게 움직일지는 엔진에 맡기고, 아래 기준 중 하나라도 넘으면 부순다.
 * 큰 조각은 한 번에 모래가 되지 않고 몇 덩어리로 갈라지며 틈에서 모래를 조금 흘린다.
 * 갈라진 덩어리도 다시 기준을 넘으면 또 갈라지고, 작아진 것만 모래가 된다.
 *   기울기 — 처음보다 TILT 넘게 기울었다
 *   충격   — 부딪히는 순간 속도가 IMPACT를 넘었다
 *   얇기   — 높이에 비해 폭이 너무 좁다
 *   크기   — 너무 작다 */
window.Sand = (function () {
  var COLOR = '#58b7ff';

  var W = 420, H = 240;
  var COLW = 3, COLS = 140;
  var FLOOR = 214;
  var REPOSE = 2.4;          // 흩어진 모래의 안식각 — 이웃 기둥보다 이만큼 높으면 흐른다

  // 모래로 부서지는 기준
  var TILT = 0.35;           // 기울기 (rad, 약 20°) — 무른 모래라 조금만 기울어도 무너진다
  var IMPACT = 4;            // 부딪히는 순간 속도 (px/스텝)
  /* 서 있기 힘든 건 높이에 비해 폭이 좁은 조각이다. 납작하게 누운 판은 가늘어도 멀쩡하다. */
  var THIN_RATIO = 2.8;      // 높이가 폭의 이 배를 넘고
  var THIN_WIDTH = 40;       // 폭이 이보다 좁으면 너무 가늘다
  var CRUMBLE_AREA = 160;    // 이보다 작은 조각은 서 있지 못한다
  var MIN_CUT = 40;          // 이보다 작게 잘리는 쪽이 생기면 썰지 않는다
  var BREAK_AREA = 1800;     // 이보다 큰 조각은 부서질 때 통째로 모래가 되지 않고 갈라진다
  var BREAK_COOL = 20;       // 갈라져 나온 덩어리는 이 프레임 동안은 다시 부서지지 않는다
  var BREAK_SPILL = 0.05;    // 갈라질 때 틈에서 흘러내리는 모래의 몫

  /* 칼날은 잘린 면 위쪽 조각을 그은 쪽으로 끌고 간다. 윗부분이 먼저 끌리니 그쪽으로 기울기도 한다.
   * 잘린 면을 따라 아래로 밀면 바닥에 막혀 아무 일도 안 일어나서, 가로 방향만 쓴다. */
  var KNIFE_PUSH = 2.2;      // 밀리는 속도 (px/스텝)
  var KNIFE_SPIN = 0.03;     // 기우는 속도 (rad/스텝)

  // 마찰이 크면 잘린 조각끼리 기댄 채 버티기만 해서 아무 일도 안 일어난다
  var BODY = {
    friction: 0.25,
    frictionStatic: 0.35,
    restitution: 0,
    density: 0.002,
    slop: 0.02
  };

  var M = window.Matter;
  var engine = null;
  var pieces = [];
  var doomed = [];
  var solidTop = new Float32Array(COLS);   // 기둥마다 조각의 가장 높은 윗면 — 흩어진 모래의 벽
  var loose = new Float32Array(COLS);

  var root, canvas, ctx, pattern, hint;
  var down = false, pointerId = null, last = null, travel = 0;
  var cutting = false, entry = null, lastInside = null;
  var carve = 0, grainDebt = 0, settleDebt = 0;
  var hiss = null;
  var lastThud = 0;

  /* ── 소리 ─────────────────────────────────────────── */

  // 모래알 하나가 스치는 소리 — 아주 짧고 가볍다
  function grain(gain, lowish) {
    Sound.noise({
      filter: 'bandpass',
      freq: lowish ? Sound.rand(900, 2200) : Sound.rand(2500, 6500),
      q: Sound.rand(1, 3),
      dur: Sound.rand(0.003, 0.008),
      gain: gain,
      delay: Sound.rand(0, 0.016),
      color: COLOR
    });
  }

  // 칼날이 조각을 끝까지 갈랐을 때
  function snip() {
    Sound.noise({ filter: 'bandpass', freq: 1800, q: 1.5, dur: 0.04, gain: 0.10, color: COLOR });
    for (var i = 0; i < 4; i++) grain(Sound.rand(0.05, 0.1));
  }

  // 조각끼리 또는 바닥에 부서지지 않을 만큼 부딪혔을 때
  function thud(speed) {
    var now = performance.now();
    if (now - lastThud < 40) return;
    lastThud = now;
    var f = Math.min(1, speed / IMPACT);
    Sound.noise({ filter: 'lowpass', freq: 420, dur: 0.06, gain: 0.04 + f * 0.1, color: COLOR });
    grain(0.03 + f * 0.04, true);
  }

  // 조각이 부서져 쏟아질 때
  function slump(vol) {
    var f = Math.min(1, vol / 1400);
    Sound.noise({ filter: 'lowpass', freq: 700, freqTo: 150, dur: 0.35, gain: 0.10 + f * 0.14, color: COLOR });
    Sound.tone({ freq: 95, to: 50, type: 'sine', dur: 0.25, gain: 0.06 + f * 0.08, color: COLOR });
    for (var i = 0; i < 12; i++) {
      Sound.noise({
        filter: 'bandpass', freq: Sound.rand(900, 3200), q: 1.2,
        dur: Sound.rand(0.004, 0.01), gain: Sound.rand(0.03, 0.08),
        delay: Sound.rand(0, 0.3), color: COLOR
      });
    }
  }

  // 덩어리가 금을 따라 갈라질 때 — 쏟아질 때보다 작고 짧다
  function breakSound() {
    Sound.noise({ filter: 'lowpass', freq: 600, freqTo: 220, dur: 0.18, gain: 0.09, color: COLOR });
    for (var i = 0; i < 6; i++) grain(Sound.rand(0.03, 0.07), true);
  }

  // 손가락으로 꾹 누를 때
  function press() {
    Sound.noise({ filter: 'lowpass', freq: 450, dur: 0.12, gain: 0.14, color: COLOR });
    Sound.tone({ freq: 110, to: 70, type: 'sine', dur: 0.10, gain: 0.08, color: COLOR });
    for (var i = 0; i < 3; i++) grain(0.04, true);
  }

  /* ── 도형 ─────────────────────────────────────────── */

  function area(pts) {
    var a = 0;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
    }
    return Math.abs(a / 2);
  }

  function centroid(pts) {
    var cx = 0, cy = 0, a = 0;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var f = pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
      a += f;
      cx += (pts[j][0] + pts[i][0]) * f;
      cy += (pts[j][1] + pts[i][1]) * f;
    }
    if (Math.abs(a) < 1e-6) return pts[0];
    return [cx / (3 * a), cy / (3 * a)];
  }

  function bbox(pts) {
    var b = { minX: 1e9, maxX: -1e9, minY: 1e9, maxY: -1e9 };
    for (var i = 0; i < pts.length; i++) {
      var v = pts[i];
      if (v[0] < b.minX) b.minX = v[0];
      if (v[0] > b.maxX) b.maxX = v[0];
      if (v[1] < b.minY) b.minY = v[1];
      if (v[1] > b.maxY) b.maxY = v[1];
    }
    return b;
  }

  function inside(pts, x, y) {
    var hit = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var a = pts[i], b = pts[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) hit = !hit;
    }
    return hit;
  }

  // 세로줄 x가 도형을 지나는 구간 — 가장 높은 윗면과 총 두께
  function columnSpan(pts, x) {
    var ys = [];
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var a = pts[j], b = pts[i];
      if ((a[0] <= x && x < b[0]) || (b[0] <= x && x < a[0])) {
        ys.push(a[1] + (x - a[0]) * (b[1] - a[1]) / (b[0] - a[0]));
      }
    }
    if (ys.length < 2) return null;
    ys.sort(function (p, q) { return p - q; });
    var thick = 0;
    for (var k = 0; k + 1 < ys.length; k += 2) thick += ys[k + 1] - ys[k];
    return { top: ys[0], thick: thick };
  }

  /* 직선으로 다각형을 둘로 가른다. 선 위에 걸친 꼭짓점은 양쪽에 다 들어간다. */
  function splitPoly(pts, E, d) {
    var nx = -d[1], ny = d[0];
    var A = [], B = [];
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i], q = pts[(i + 1) % pts.length];
      var sp = (p[0] - E[0]) * nx + (p[1] - E[1]) * ny;
      var sq = (q[0] - E[0]) * nx + (q[1] - E[1]) * ny;
      if (sp >= 0) A.push([p[0], p[1]]);
      if (sp <= 0) B.push([p[0], p[1]]);
      if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) {
        var t = sp / (sp - sq);
        var m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
        A.push(m);
        B.push([m[0], m[1]]);
      }
    }
    return [A, B];
  }

  /* ── 조각 = 강체 ──────────────────────────────────── */

  // 강체의 지금 위치와 각도로 옮긴 윤곽
  function outline(body) {
    var c = Math.cos(body.angle), s = Math.sin(body.angle);
    var px = body.position.x, py = body.position.y;
    return body.plugin.outline.map(function (v) {
      return [px + v[0] * c - v[1] * s, py + v[0] * s + v[1] * c];
    });
  }

  function isThin(pts) {
    var b = bbox(pts);
    var w = b.maxX - b.minX, h = b.maxY - b.minY;
    return w < THIN_WIDTH && h > w * THIN_RATIO;
  }

  /* 윤곽으로 강체를 만든다. 서 있지 못할 모양이면 만들지 않고 바로 모래로 쏟는다.
   * 오목한 모양은 poly-decomp가 볼록한 조각들로 나눠 준다. 나누면서 무게중심이
   * 윤곽의 중심과 어긋날 수 있어, 만든 뒤 경계 상자를 원래 자리에 맞춰 옮긴다. */
  function makeBody(pts, vel, angVel) {
    if (area(pts) < CRUMBLE_AREA || isThin(pts)) {
      spill(pts);
      return null;
    }
    var verts = pts.map(function (v) { return { x: v[0], y: v[1] }; });
    var c = M.Vertices.centre(verts);
    var body = M.Bodies.fromVertices(c.x, c.y, [verts], BODY, true);
    if (!body) { spill(pts); return null; }

    var b = bbox(pts);
    M.Body.translate(body, { x: b.minX - body.bounds.min.x, y: b.minY - body.bounds.min.y });
    body.plugin.sand = true;
    body.plugin.outline = pts.map(function (v) { return [v[0] - body.position.x, v[1] - body.position.y]; });
    if (vel) M.Body.setVelocity(body, vel);
    if (angVel) M.Body.setAngularVelocity(body, angVel);

    M.Composite.add(engine.world, body);
    pieces.push(body);
    return body;
  }

  function removeBody(body) {
    var i = pieces.indexOf(body);
    if (i >= 0) pieces.splice(i, 1);
    M.Composite.remove(engine.world, body);
  }

  // 윤곽을 기둥 높이로 바꿔 흩어진 모래에 더한다
  function spill(pts) {
    var b = bbox(pts), vol = 0;
    var c0 = Math.max(0, Math.floor(b.minX / COLW));
    var c1 = Math.min(COLS - 1, Math.floor(b.maxX / COLW));
    for (var c = c0; c <= c1; c++) {
      var s = columnSpan(pts, (c + 0.5) * COLW);
      if (s) { loose[c] += s.thick; vol += s.thick; }
    }
    return vol;
  }

  /* 기준을 넘은 조각을 부순다.
   * 작으면 통째로 모래가 되고, 크면 무게중심을 지나는 아무 방향의 금으로 둘로 갈라진다.
   * 갈라진 덩어리는 서로 살짝 멀어지며 원래 기울던 기세를 절반쯤 이어받는다. */
  function crumble(body) {
    if (pieces.indexOf(body) < 0) return;
    var pts = outline(body);
    var a = area(pts);
    if (a <= BREAK_AREA) {
      removeBody(body);
      slump(spill(pts));
      return;
    }

    var vel = { x: body.velocity.x, y: body.velocity.y };
    var av = body.angularVelocity;
    removeBody(body);

    var c = centroid(pts);
    var ang = Sound.rand(0, Math.PI);
    var parts = splitPoly(pts, c, [Math.cos(ang), Math.sin(ang)]);
    parts.forEach(function (part) {
      if (part.length < 3) return;
      var pc = centroid(part);
      var dx = pc[0] - c[0], dy = pc[1] - c[1], len = Math.hypot(dx, dy) || 1;
      var nb = makeBody(part, { x: vel.x + dx / len * 0.8, y: vel.y + dy / len * 0.8 - 0.3 }, av * 0.5);
      if (nb) nb.plugin.cool = BREAK_COOL;
    });

    // 갈라진 틈에서 모래가 조금 흘러내린다
    var col = Math.floor(c[0] / COLW);
    var bit = a * BREAK_SPILL / COLW / 3;
    for (var k = -1; k <= 1; k++) {
      if (col + k >= 0 && col + k < COLS) loose[col + k] += bit;
    }
    breakSound();
  }

  function reset() {
    pieces.slice().forEach(removeBody);
    loose.fill(0);
    // 틀에서 막 빼낸 덩어리 — 윗모서리만 살짝 둥글다
    makeBody([[102, FLOOR], [102, 116], [104, 112], [108, 110], [312, 110], [316, 112], [318, 116], [318, FLOOR]]);
  }

  /* 칼이 E에서 들어가 X로 나왔다. 그 직선이 지나는 조각을 모두 가른다.
   * 갈라진 두 조각은 원래 조각의 속도를 이어받고, 잘린 면을 사이에 두고 살짝 벌어진다.
   * 잘린 면 위쪽 조각은 칼날에 끌려 그은 방향으로 조금 밀린다. 그 뒤로는 엔진이 정한다. */
  function applyCut(E, X) {
    var dx = X[0] - E[0], dy = X[1] - E[1];
    var len = Math.hypot(dx, dy);
    if (len < 14) return false;
    var d = [dx / len, dy / len];
    var n = [-d[1], d[0]];
    // 잘린 면의 위쪽을 가리키는 법선. 세로로 곧게 썰었으면 위아래가 없어 아무도 밀리지 않는다.
    var up = n[1] < 0 ? n : [-n[0], -n[1]];
    var upright = Math.abs(n[1]) < 0.17;
    var drag = dx > 2 ? 1 : dx < -2 ? -1 : 0;   // 칼이 가로로 움직인 쪽

    var sb = {
      minX: Math.min(E[0], X[0]) - 4, maxX: Math.max(E[0], X[0]) + 4,
      minY: Math.min(E[1], X[1]) - 4, maxY: Math.max(E[1], X[1]) + 4
    };

    var made = false;
    pieces.slice().forEach(function (body) {
      var pts = outline(body);
      var b = bbox(pts);
      if (b.maxX < sb.minX || b.minX > sb.maxX || b.maxY < sb.minY || b.minY > sb.maxY) return;

      var parts = splitPoly(pts, E, d);
      if (parts[0].length < 3 || parts[1].length < 3 || area(parts[0]) < MIN_CUT || area(parts[1]) < MIN_CUT) return;

      var vel = { x: body.velocity.x, y: body.velocity.y };
      var av = body.angularVelocity;
      removeBody(body);
      parts.forEach(function (part) {
        var c = centroid(part);
        var side = (c[0] - E[0]) * n[0] + (c[1] - E[1]) * n[1] > 0 ? 1 : -1;
        var moved = part.map(function (v) { return [v[0] + n[0] * side * 0.6, v[1] + n[1] * side * 0.6]; });
        var above = !upright && drag && (c[0] - E[0]) * up[0] + (c[1] - E[1]) * up[1] > 0;
        if (above) makeBody(moved, { x: vel.x + drag * KNIFE_PUSH, y: vel.y }, av + drag * KNIFE_SPIN);
        else makeBody(moved, vel, av);
      });
      made = true;
    });

    if (made) snip();
    return made;
  }

  /* 누른 자리의 윗면만 옴폭 꺼뜨린다.
   * 윗면 변을 잘게 나눈 뒤, 그 위의 점들만 가우스 모양으로 내리고 강체를 다시 만든다. */
  function dent(x, y) {
    var target = null, targetPts = null, bestTop = 1e9;
    pieces.forEach(function (body) {
      var pts = outline(body);
      var s = columnSpan(pts, x);
      if (s && y >= s.top - 16 && s.top < bestTop) { bestTop = s.top; target = body; targetPts = pts; }
    });

    if (!target) {
      var c = Math.max(0, Math.min(COLS - 1, Math.floor(x / COLW)));
      if (loose[c] <= 0.5) return false;
      var half = loose[c] * 0.5;
      loose[c] -= half;
      [-8, -7, 7, 8].forEach(function (k) { if (c + k >= 0 && c + k < COLS) loose[c + k] += half / 4; });
      return true;
    }

    var R = 24, DEPTH = 11;
    var pts = targetPts, out = [];
    for (var i = 0; i < pts.length; i++) {
      var a = pts[i], b = pts[(i + 1) % pts.length];
      out.push([a[0], a[1]]);
      var near = Math.max(a[0], b[0]) > x - R && Math.min(a[0], b[0]) < x + R;
      if (near && !inside(pts, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 2)) {   // 위를 향한 변만
        var n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4);
        for (var k = 1; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
      }
    }

    var before = area(pts);
    for (var j = 0; j < out.length; j++) {
      var v = out[j];
      if (Math.abs(v[0] - x) >= R) continue;
      var sp = columnSpan(pts, v[0]);
      if (!sp || v[1] > sp.top + 3) continue;   // 윗면 가까이 있는 점만
      var bottom = sp.top + sp.thick;
      v[1] = Math.min(v[1] + DEPTH * Math.exp(-((v[0] - x) * (v[0] - x)) / 128), bottom - 3);
    }

    var vel = { x: target.velocity.x, y: target.velocity.y };
    var av = target.angularVelocity;
    removeBody(target);
    makeBody(out, vel, av);

    // 밀려난 모래는 자국 둘레에 흩어진다
    var removed = Math.max(0, before - area(out)) / COLW;
    var cc = Math.floor(x / COLW);
    [-9, -8, 8, 9].forEach(function (kk) {
      var jj = cc + kk;
      if (jj >= 0 && jj < COLS) loose[jj] += removed * 0.6 / 4;
    });
    return true;
  }

  /* ── 흩어진 모래 ──────────────────────────────────── */

  function recomputeSolid(outlines) {
    solidTop.fill(0);
    outlines.forEach(function (pts) {
      var b = bbox(pts);
      var c0 = Math.max(0, Math.floor(b.minX / COLW));
      var c1 = Math.min(COLS - 1, Math.floor(b.maxX / COLW));
      for (var c = c0; c <= c1; c++) {
        var s = columnSpan(pts, (c + 0.5) * COLW);
        if (s && FLOOR - s.top > solidTop[c]) solidTop[c] = FLOOR - s.top;
      }
    });
  }

  /* 흩어진 모래만 흐른다. 조각의 윗면이 벽이 되어 막는다. */
  function relax() {
    var moved = 0;
    for (var it = 0; it < 4; it++) {
      for (var i = 0; i < COLS; i++) {
        if (loose[i] <= 0.001) continue;
        for (var s = -1; s <= 1; s += 2) {
          var j = i + s;
          if (j < 0 || j >= COLS) continue;
          var d = (solidTop[i] + loose[i]) - (solidTop[j] + loose[j]);
          if (d > REPOSE) {
            var m = Math.min(loose[i], (d - REPOSE) * 0.25);
            loose[i] -= m;
            loose[j] += m;
            moved += m;
          }
        }
      }
    }
    return moved;
  }

  /* ── 그리기 ───────────────────────────────────────── */

  function makePattern() {
    var off = document.createElement('canvas');
    off.width = off.height = 64;
    var o = off.getContext('2d');
    o.fillStyle = '#7cc4ff';
    o.fillRect(0, 0, 64, 64);
    for (var i = 0; i < 260; i++) {
      o.fillStyle = Math.random() < 0.55 ? 'rgba(40,110,190,0.35)' : 'rgba(255,255,255,0.45)';
      o.fillRect(Math.random() * 64, Math.random() * 64, 1, 1);
    }
    return ctx.createPattern(off, 'repeat');
  }

  // 모래 결이 조각과 함께 움직이고 돌도록 무늬를 조각에 붙인다
  function patternOn(body) {
    if (!pattern.setTransform || !window.DOMMatrix) return;
    var m = new DOMMatrix();
    if (body) m = m.translate(body.position.x, body.position.y).rotate(body.angle * 180 / Math.PI);
    pattern.setTransform(m);
  }

  function draw(outlines) {
    ctx.clearRect(0, 0, W, H);

    // 쟁반
    ctx.fillStyle = '#ded8ee';
    ctx.beginPath();
    ctx.moveTo(18, FLOOR);
    ctx.lineTo(W - 18, FLOOR);
    ctx.quadraticCurveTo(W - 10, FLOOR, W - 10, FLOOR + 8);
    ctx.lineTo(W - 10, FLOOR + 14);
    ctx.lineTo(10, FLOOR + 14);
    ctx.lineTo(10, FLOOR + 8);
    ctx.quadraticCurveTo(10, FLOOR, 18, FLOOR);
    ctx.fill();

    // 흩어진 모래 — 이어진 구간마다 한 덩어리로 그린다
    patternOn(null);
    for (var c = 0; c < COLS; c++) {
      if (loose[c] <= 0.3) continue;
      var e = c;
      while (e + 1 < COLS && loose[e + 1] > 0.3) e++;
      ctx.beginPath();
      ctx.moveTo(c * COLW, FLOOR - solidTop[c]);
      for (var k = c; k <= e; k++) ctx.lineTo((k + 0.5) * COLW, FLOOR - solidTop[k] - loose[k]);
      ctx.lineTo((e + 1) * COLW, FLOOR - solidTop[e]);
      for (var r = e; r >= c; r--) ctx.lineTo((r + 0.5) * COLW, FLOOR - solidTop[r]);
      ctx.closePath();
      ctx.fillStyle = pattern;
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';   // 다져지지 않아 빛을 더 받는다
      ctx.fill();
      c = e;
    }

    // 조각 — 테두리가 곧 잘린 틈이다
    ctx.lineJoin = 'round';
    pieces.forEach(function (body, idx) {
      var pts = outlines[idx];
      ctx.beginPath();
      for (var i = 0; i < pts.length; i++) {
        if (i) ctx.lineTo(pts[i][0], pts[i][1]);
        else ctx.moveTo(pts[i][0], pts[i][1]);
      }
      ctx.closePath();
      patternOn(body);
      ctx.fillStyle = pattern;
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,70,130,0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });
    patternOn(null);
  }

  function toLocal(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
  }

  /* ── 프레임 ───────────────────────────────────────── */

  function normAngle(a) {
    a = a % (Math.PI * 2);
    if (a > Math.PI) a -= Math.PI * 2;
    if (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function frame() {
    requestAnimationFrame(frame);
    tick();
  }

  // 한 프레임 분량. 창이 가려져 브라우저가 프레임을 멈췄을 때도 개발용으로 직접 돌릴 수 있게 떼어 뒀다.
  function tick() {
    M.Engine.update(engine, 1000 / 60);

    // 기준을 넘은 조각은 모래로 부순다
    pieces.slice().forEach(function (body) {
      if (body.plugin.cool > 0) { body.plugin.cool--; return; }
      if (doomed.indexOf(body) >= 0 || Math.abs(normAngle(body.angle)) > TILT || body.position.y > H + 80) {
        crumble(body);
      }
    });
    doomed.length = 0;

    var outlines = pieces.map(outline);
    recomputeSolid(outlines);

    var moved = relax();
    // 흘러내리는 동안 사락사락
    settleDebt += moved * 0.06;
    var n = 0;
    while (settleDebt >= 1 && n < 2) { settleDebt -= 1; n++; grain(0.03); }
    if (settleDebt > 2) settleDebt = 2;

    if (down) {
      if (hiss) hiss.set(Math.min(9000, 2800 + carve * 90), Math.min(0.08, carve * 0.009));
      grainDebt += carve * 0.5;
      var g = 0;
      while (grainDebt >= 1 && g < 3) { grainDebt -= 1; g++; grain(Sound.rand(0.04, 0.1)); }
      if (grainDebt > 3) grainDebt = 3;
    }
    carve = 0;

    draw(outlines);
  }

  /* ── 조작 ─────────────────────────────────────────── */

  function inPiece(x, y) {
    for (var i = 0; i < pieces.length; i++) {
      if (inside(outline(pieces[i]), x, y)) return true;
    }
    return false;
  }

  function inLoose(x, y) {
    var c = Math.floor(x / COLW);
    if (c < 0 || c >= COLS || loose[c] <= 0.5) return false;
    return y > FLOOR - solidTop[c] - loose[c] && y < FLOOR - solidTop[c] + 2;
  }

  /* 칼이 지나간 길을 따라간다. 조각 안으로 들어간 점과 마지막으로 안에 있던 점을 기억했다가,
   * 밖으로 나오는 순간 두 점을 잇는 직선으로 가른다. */
  function trace(a, b) {
    var dist = Math.hypot(b.x - a.x, b.y - a.y);
    var steps = Math.max(1, Math.ceil(dist / 1.5));
    for (var s = 1; s <= steps; s++) {
      var x = a.x + (b.x - a.x) * s / steps;
      var y = a.y + (b.y - a.y) * s / steps;

      if (inPiece(x, y)) {
        if (!cutting) { cutting = true; entry = [x, y]; }
        lastInside = [x, y];
        carve += dist / steps;
      } else {
        if (cutting) {
          cutting = false;
          applyCut(entry, lastInside);
        }
        if (inLoose(x, y)) {
          carve += dist / steps;
          loose[Math.floor(x / COLW)] *= 0.97;
        }
      }
    }
  }

  function onDown(e) {
    if (pointerId !== null) return;
    e.preventDefault();
    pointerId = e.pointerId;
    Grab.capture(canvas, pointerId);
    down = true;
    last = toLocal(e);
    travel = 0;
    cutting = false;
    trace(last, last);
    hiss = Sound.voice({ source: 'noise', filter: 'bandpass', freq: 3000, q: 0.7, glide: 0.04, color: COLOR });
    if (hint) hint.hidden = true;
  }

  function onMove(e) {
    if (!down || e.pointerId !== pointerId) return;
    var p = toLocal(e);
    travel += Math.hypot(p.x - last.x, p.y - last.y);
    trace(last, p);
    last = p;
  }

  function onUp(e) {
    if (!down || (e && pointerId !== null && e.pointerId !== pointerId)) return;
    down = false;
    pointerId = null;
    if (hiss) { hiss.stop(); hiss = null; }

    if (travel < 5 && last) {
      // 거의 안 움직였으면 누른 것이다
      cutting = false;
      if (dent(last.x, last.y)) press();
    } else if (cutting) {
      // 모래 속에서 손을 뗐어도 충분히 그었으면 그 방향 그대로 끝까지 썬다
      cutting = false;
      if (entry && lastInside && Math.hypot(lastInside[0] - entry[0], lastInside[1] - entry[1]) >= 20) {
        applyCut(entry, lastInside);
      }
    }
  }

  function largestPiece() {
    var best = null, bestA = 0;
    pieces.forEach(function (body) {
      var a = area(outline(body));
      if (a > bestA) { bestA = a; best = body; }
    });
    return best;
  }

  function setup(el) {
    root = el;
    canvas = root.querySelector('[data-sand]');
    hint = root.querySelector('[data-sand-hint]');

    if (!M) {
      if (hint) { hint.textContent = '물리 엔진을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.'; hint.hidden = false; }
      return;
    }
    if (window.decomp) M.Common.setDecomp(window.decomp);

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pattern = makePattern();

    engine = M.Engine.create();
    engine.gravity.y = 1;
    // 쟁반 바닥과 양옆 벽
    M.Composite.add(engine.world, [
      M.Bodies.rectangle(W / 2, FLOOR + 30, W * 2, 60, { isStatic: true, friction: 0.8 }),
      M.Bodies.rectangle(-20, H / 2, 60, H * 3, { isStatic: true }),
      M.Bodies.rectangle(W + 20, H / 2, 60, H * 3, { isStatic: true })
    ]);

    // 부딪히는 순간 너무 빠르면 부서지고, 그보다 느리면 툭 소리만 난다
    M.Events.on(engine, 'collisionStart', function (ev) {
      ev.pairs.forEach(function (pair) {
        [pair.bodyA, pair.bodyB].forEach(function (b) {
          var body = b.parent || b;
          if (!body.plugin || !body.plugin.sand) return;
          if (body.speed > IMPACT) { if (doomed.indexOf(body) < 0) doomed.push(body); }
          else if (body.speed > 0.8) thud(body.speed);
        });
      });
    });

    reset();

    canvas.addEventListener('pointerdown', onDown);
    // 이동과 놓기는 window에서 받는다 — 칼을 쟁반 밖까지 그어도 물리지 않게
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', function () { onUp(); });

    root.querySelector('[data-sand-reset]').addEventListener('click', function () {
      reset();
      Sound.noise({ filter: 'lowpass', freq: 380, dur: 0.07, gain: 0.16, color: COLOR });
      Sound.noise({ filter: 'lowpass', freq: 380, dur: 0.07, gain: 0.14, delay: 0.12, color: COLOR });
    });

    // 스페이스: 가장 큰 조각을 아무 방향으로나 한 번 썰기, 엔터: 아무 데나 누르기
    canvas.addEventListener('keydown', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (hint) hint.hidden = true;
      var body = largestPiece();
      if (!body) return;
      var pts = outline(body);
      var b = bbox(pts);
      var px = Sound.rand(b.minX + 10, b.maxX - 10);
      if (e.key === ' ') {
        var ang = Sound.rand(35, 145) * Math.PI / 180;
        var py = Sound.rand(b.minY + 10, b.maxY - 10);
        var d = [Math.cos(ang), Math.sin(ang)];
        applyCut([px - d[0] * 300, py - d[1] * 300], [px + d[0] * 300, py + d[1] * 300]);
      } else {
        var s = columnSpan(pts, px);
        if (s && dent(px, s.top + 4)) press();
      }
    });

    requestAnimationFrame(frame);
  }

  return {
    setup: setup,
    // n 프레임을 바로 돌린다 — 개발할 때 창이 안 보여도 결과를 확인하는 용도
    step: function (n) { for (var i = 0; i < (n || 1); i++) tick(); },
    // 지금 조각들 — 개발할 때 상태를 들여다보는 용도
    inspect: function (withEngine) {
      if (withEngine) {
        return {
          clock: engine && Math.round(engine.timing.timestamp),
          bodiesInWorld: engine && M.Composite.allBodies(engine.world).length,
          pieces: pieces.length
        };
      }
      return pieces.map(function (b) {
        return {
          x: Math.round(b.position.x), y: Math.round(b.position.y),
          deg: Math.round(b.angle * 180 / Math.PI), speed: +b.speed.toFixed(2),
          area: Math.round(area(outline(b)))
        };
      });
    }
  };
})();
