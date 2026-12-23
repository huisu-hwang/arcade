/* 초기화: 소리 켜기, 음량, 좌측 레일 현재 위치 표시. */
(function () {
  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(function () {
    Keyboard.setup(document.querySelector('[data-toy="keyboard"]'));
    Squishy.setup(document.querySelector('[data-toy="squishy"]'));
    BubbleWrap.setup(document.querySelector('[data-toy="wrap"]'));
    PopIt.setup(document.querySelector('[data-toy="popit"]'));
    StressBall.setup(document.querySelector('[data-toy="stress"]'));
    KooshBall.setup(document.querySelector('[data-toy="koosh"]'));
    BouncyBall.setup(document.querySelector('[data-toy="bouncy"]'));
    WaxBall.setup(document.querySelector('[data-toy="wax"]'));
    Slime.setup(document.querySelector('[data-toy="slime"]'));
    Fidget.setup(document.querySelector('[data-toy="fidget"]'));
    Sand.setup(document.querySelector('[data-toy="sand"]'));
    Velcro.setup(document.querySelector('[data-toy="velcro"]'));
    Spinner.setup(document.querySelector('[data-toy="spinner"]'));
    Cradle.setup(document.querySelector('[data-toy="cradle"]'));
    PopStrip.setup(document.querySelector('[data-toy="strip"]'));
    Magnets.setup(document.querySelector('[data-toy="magnets"]'));
    InfinityCube.setup(document.querySelector('[data-toy="cube"]'));
    Coil.setup(document.querySelector('[data-toy="coil"]'));
    Trace.setup(document.querySelector('[data-trace]'));

    /* 소리 켜기 — 브라우저는 사용자 조작 없이는 오디오를 시작하지 않는다.
     * 그 제약을 안내문으로 때우는 대신 첫 번째 장난감으로 만들었다. */
    var starter = document.querySelector('[data-starter]');
    var deck = document.querySelector('[data-deck]');

    function start() {
      Sound.unlock();
      if (!Sound.isReady()) return;
      deck.classList.add('is-live');
      starter.textContent = '소리 켜짐';
      starter.disabled = true;
      [0, 1, 2].forEach(function (i) {
        Sound.tone({ freq: 330 * Math.pow(2, i / 3), type: 'triangle', dur: 0.3, gain: 0.18, delay: i * 0.08, color: '#3b4de8' });
      });
    }

    starter.addEventListener('click', start);
    // 어디를 먼저 만지든 소리가 나야 한다
    document.addEventListener('pointerdown', function () { Sound.unlock(); }, { capture: true });
    document.addEventListener('keydown', function () { Sound.unlock(); }, { capture: true });

    /* 음량 */
    var vol = document.querySelector('[data-volume]');
    var mute = document.querySelector('[data-mute]');

    vol.addEventListener('input', function () {
      Sound.setVolume(Number(vol.value) / 100);
      if (Sound.isMuted()) setMuted(false);
    });

    function setMuted(m) {
      Sound.setMuted(m);
      mute.setAttribute('aria-pressed', String(m));
      mute.textContent = m ? '음소거 해제' : '음소거';
    }
    mute.addEventListener('click', function () { setMuted(!Sound.isMuted()); });
    Sound.setVolume(Number(vol.value) / 100);

    /* 레일에서 지금 보고 있는 장난감 표시 */
    var links = Array.prototype.slice.call(document.querySelectorAll('[data-jump]'));
    var sections = links.map(function (a) { return document.querySelector(a.getAttribute('href')); });
    /* 콜백마다 현재 항목을 정하면 두 섹션이 동시에 걸릴 때 둘 다 켜진다.
     * 보이는 섹션을 모아 두고 그중 첫 번째 하나만 표시한다. */
    var visible = [];
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var i = sections.indexOf(en.target);
        var at = visible.indexOf(i);
        if (en.isIntersecting && at === -1) visible.push(i);
        else if (!en.isIntersecting && at !== -1) visible.splice(at, 1);
      });
      var active = visible.length ? Math.min.apply(null, visible) : -1;
      links.forEach(function (a, j) { a.setAttribute('aria-current', j === active ? 'true' : 'false'); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    sections.forEach(function (s) { if (s) obs.observe(s); });
  });
})();
