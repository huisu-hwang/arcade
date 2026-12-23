/* 공용 사운드 엔진.
 * 오디오 파일 없이 오실레이터와 노이즈만으로 소리를 합성한다.
 * 각 장난감은 여기 있는 tone / noise 두 개의 원시 함수로 자기 소리를 조립한다. */
window.Sound = (function () {
  var ctx = null;
  var master = null;
  var analyser = null;
  var noiseBuffer = null;

  var volume = 0.7;
  var muted = false;
  var lastColor = '#8b83a8';
  var lastAt = 0;

  function ensure() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : volume;
      analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0;
      master.connect(analyser);
      analyser.connect(ctx.destination);
      noiseBuffer = makeNoise();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function makeNoise() {
    var len = Math.floor(ctx.sampleRate * 0.5);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function mark(color) {
    if (color) lastColor = color;
    lastAt = performance.now();
  }

  /* 감쇠 엔벨로프. exponentialRamp는 0에 못 가므로 아주 작은 값으로 내린다. */
  function envelope(gainNode, t0, peak, attack, dur) {
    var g = gainNode.gain;
    g.setValueAtTime(0.0001, t0);
    g.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + attack);
    g.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }

  /* 단음. to를 주면 그 주파수까지 미끄러진다. */
  function tone(opts) {
    ensure();
    var t0 = ctx.currentTime + (opts.delay || 0);
    var dur = opts.dur || 0.1;
    var osc = ctx.createOscillator();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq, t0);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(Math.max(opts.to, 1), t0 + dur);

    var g = ctx.createGain();
    envelope(g, t0, opts.gain == null ? 0.3 : opts.gain, opts.attack || 0.002, dur);

    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
    mark(opts.color);
  }

  /* 필터를 통과한 노이즈 버스트. 딸깍·팝·치익 같은 소리의 재료. */
  function noise(opts) {
    ensure();
    var t0 = ctx.currentTime + (opts.delay || 0);
    var dur = opts.dur || 0.05;

    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;

    var filter = ctx.createBiquadFilter();
    filter.type = opts.filter || 'bandpass';
    filter.frequency.setValueAtTime(opts.freq || 1000, t0);
    if (opts.freqTo) filter.frequency.exponentialRampToValueAtTime(Math.max(opts.freqTo, 20), t0 + dur);
    filter.Q.value = opts.q == null ? 1 : opts.q;

    var g = ctx.createGain();
    envelope(g, t0, opts.gain == null ? 0.3 : opts.gain, opts.attack || 0.001, dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0, Math.random() * 0.3);
    src.stop(t0 + dur + 0.02);
    mark(opts.color);
  }

  /* 끊기지 않고 이어지는 소리. 누르고 있는 동안 계속 나야 하는 것들
   * (스트레스볼의 삐걱거림, 슬라임의 찐득한 소리)이 쓴다.
   * set()으로 높이와 크기를 계속 바꾸고, 다 쓰면 반드시 stop()으로 정리한다. */
  function voice(opts) {
    ensure();
    var g = ctx.createGain();
    g.gain.value = 0.0001;
    var src, knob;

    if (opts.source === 'noise') {
      src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;
      var filter = ctx.createBiquadFilter();
      filter.type = opts.filter || 'lowpass';
      filter.frequency.value = opts.freq || 800;
      filter.Q.value = opts.q == null ? 1 : opts.q;
      src.connect(filter);
      filter.connect(g);
      knob = filter.frequency;
    } else {
      src = ctx.createOscillator();
      src.type = opts.type || 'sine';
      src.frequency.value = opts.freq || 200;
      src.connect(g);
      knob = src.frequency;
    }

    g.connect(master);
    src.start();

    var glide = opts.glide || 0.03;
    var stopped = false;

    return {
      set: function (freq, gain) {
        if (stopped) return;
        var t = ctx.currentTime;
        knob.setTargetAtTime(Math.max(freq, 20), t, glide);
        g.gain.setTargetAtTime(Math.max(gain, 0.0001), t, glide);
        if (gain > 0.004) mark(opts.color);
      },
      stop: function () {
        if (stopped) return;
        stopped = true;
        var t = ctx.currentTime;
        g.gain.setTargetAtTime(0.0001, t, 0.06);
        try { src.stop(t + 0.5); } catch (e) { /* 이미 멈춘 소스 */ }
      }
    };
  }

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  return {
    unlock: ensure,
    tone: tone,
    noise: noise,
    voice: voice,
    rand: rand,
    isReady: function () {
      return !!ctx && ctx.state === 'running';
    },
    setVolume: function (v) {
      volume = v;
      if (master && !muted) master.gain.value = v;
    },
    setMuted: function (m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : volume;
    },
    isMuted: function () {
      return muted;
    },
    analyser: function () {
      return analyser;
    },
    lastColor: function () {
      return lastColor;
    },
    /* 마지막 소리 이후 경과 시간(ms). 트레이스가 멈출 시점을 정하는 데 쓴다. */
    sinceLast: function () {
      return performance.now() - lastAt;
    }
  };
})();
