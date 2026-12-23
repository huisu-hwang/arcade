/* 사운드 트레이스.
 * 지금 나가고 있는 출력 파형을 읽어 왼쪽으로 흘려보낸다.
 * 소리가 없으면 흐르지 않는다 — 정적은 정적으로 보여야 한다. */
window.Trace = (function () {
  var canvas, ctx2d, cols, colW, maxCols, dpr;
  var running = false;

  var HOLD_MS = 350; // 마지막 소리 이후 이만큼은 계속 흘린다

  function setup(el) {
    canvas = el;
    ctx2d = canvas.getContext('2d');
    resize();
    // 첫 레이아웃 시점에 폭이 0일 수 있다. resize 이벤트만 믿지 않고 요소를 직접 관찰한다.
    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize', resize);
    running = true;
    requestAnimationFrame(frame);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var r = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(r.width * dpr));
    canvas.height = Math.max(1, Math.floor(r.height * dpr));
    colW = 2 * dpr;
    maxCols = Math.ceil(canvas.width / colW) + 1;
    if (!cols) cols = [];
    while (cols.length > maxCols) cols.shift();
  }

  function frame() {
    if (!running) return;
    requestAnimationFrame(frame);

    var an = Sound.analyser();
    var moving = false;
    var peak = 0;

    if (an) {
      var buf = new Uint8Array(an.fftSize);
      an.getByteTimeDomainData(buf);
      var min = 1, max = -1;
      for (var i = 0; i < buf.length; i++) {
        var v = (buf[i] - 128) / 128;
        if (v < min) min = v;
        if (v > max) max = v;
      }
      peak = Math.max(Math.abs(min), Math.abs(max));
      moving = peak > 0.004 || Sound.sinceLast() < HOLD_MS;
      if (moving) {
        cols.push({ min: min, max: max, color: Sound.lastColor() });
        if (cols.length > maxCols) cols.shift();
      }
    }

    draw();
  }

  function draw() {
    var w = canvas.width, h = canvas.height, mid = h / 2;
    ctx2d.clearRect(0, 0, w, h);

    // 기준선
    ctx2d.fillStyle = 'rgba(237,233,245,0.16)';
    ctx2d.fillRect(0, Math.round(mid), w, Math.max(1, Math.round(dpr)));

    if (!cols || !cols.length) return;

    var x = w - cols.length * colW;
    for (var i = 0; i < cols.length; i++) {
      var c = cols[i];
      var top = mid - c.max * mid * 0.86;
      var bot = mid - c.min * mid * 0.86;
      var hgt = Math.max(bot - top, dpr);
      // 오래된 열일수록 옅게
      ctx2d.globalAlpha = 0.25 + 0.75 * (i / cols.length);
      ctx2d.fillStyle = c.color;
      ctx2d.fillRect(Math.round(x + i * colW), Math.round(top), Math.ceil(colW - dpr * 0.5), Math.round(hgt));
    }
    ctx2d.globalAlpha = 1;
  }

  return { setup: setup };
})();
