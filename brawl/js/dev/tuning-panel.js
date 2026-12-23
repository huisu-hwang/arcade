/* F3 조절판: TUNING 값을 쉬운 한글 이름과 슬라이더로 보여 주고, 움직이면 그 자리에서 고친다.
 * 맨 위 "흐물 다이얼"은 흐물거림에 관한 값 여러 개를 한꺼번에 옮긴다.
 * "서 있는 키"처럼 몸을 만들 때 쓰는 값은 R로 다시 세워야 반영된다. */
import { TUNING } from '../tuning.js';

const INITIAL = JSON.parse(JSON.stringify(TUNING));

const getAt = (o, path) => path.split('.').reduce((x, k) => x[k], o);
function setAt(o, path, val) {
  const ks = path.split('.');
  const last = ks.pop();
  ks.reduce((x, k) => x[k], o)[last] = val;
}

/* 보이는 값 = 실제 값 × scale (부호가 반대면 scale을 음수로). */
const GROUPS = [
  { title: '🫠 흐물흐물 (평소에 힘 빼기)', open: true, note: '때리는 순간만 빼고, 평소엔 이만큼만 힘을 줘요. 1이면 꽉, 0에 가까우면 흐느적.', items: [
    ['motor.relax.neck', '목', '작으면 고개가 까딱까딱', 0, 1, 0.05],
    ['motor.relax.waist', '허리', '작으면 상체가 출렁출렁', 0, 1, 0.05],
    ['motor.relax.sh', '어깨', '작으면 팔이 덜렁덜렁', 0, 1, 0.05],
    ['motor.relax.el', '팔꿈치', '작으면 팔꿈치가 흐느적', 0, 1, 0.05],
    ['motor.relax.hip', '엉덩이', '작으면 다리가 휘청휘청 (너무 작으면 못 걸어요)', 0, 1, 0.05],
    ['motor.relax.kn', '무릎', '작으면 무릎이 후들후들', 0, 1, 0.05],
  ] },
  { title: '💪 관절 힘', items: [
    ['motor.damping', '관절 출렁임 멈추기', '작으면 팔다리가 오래 출렁여요 (흐물흐물!)', 0, 40, 0.5],
    ['motor.limpDamping', '맞았을 때 출렁임 멈추기', '작으면 맞고 날아갈 때 더 흐느적거려요', 0, 10, 0.1],
    ['motor.compliance', '관절 말랑함', '크면 관절이 말랑해서 천천히 따라와요', 0.2, 20, 0.1, 1e4],
    ['motor.minStrength', '기절해도 남는 힘', '0이면 맞았을 때 완전히 축 늘어져요', 0, 0.5, 0.01],
    ['motor.landSoft', '착지할 때 다리 힘', '작으면 착지할 때 무릎이 푹 꺾여요', 0, 1, 0.05],
    ['motor.limitSnap', '꺾인 관절 천천히 펴기', '관절이 이만큼(라디안) 넘게 꺾이면 한 번에 안 펴고 천천히 펴요. 크면 몸이 튕겨 날아갈 수 있어요', 0, 1.5, 0.05],
    ['motor.torque.neck', '목 힘', '목이 머리를 얼마나 세게 붙잡나요', 0, 300, 5],
    ['motor.torque.waist', '허리 힘', '허리가 상체를 얼마나 세게 붙잡나요', 0, 1500, 10],
    ['motor.torque.sh', '어깨 힘', '팔을 휘두르는 힘 (주먹이 빨라져요)', 0, 600, 5],
    ['motor.torque.el', '팔꿈치 힘', '팔을 쭉 펴는 힘', 0, 400, 5],
    ['motor.torque.hip', '엉덩이 힘', '다리를 휘두르는 힘 (발차기가 빨라져요)', 0, 1200, 10],
    ['motor.torque.kn', '무릎 힘', '무릎을 펴고 굽히는 힘', 0, 900, 10],
  ] },
  { title: '🧍 똑바로 서기', items: [
    ['upright.wn', '몸 세우는 힘', '크면 금방 똑바로 서요. 작으면 휘청휘청', 3, 30, 0.5],
    ['upright.zeta', '흔들림 멈추기', '작으면 오뚝이처럼 계속 흔들려요', 0.05, 1.5, 0.05],
    ['upright.maxTorqueRatio', '버티는 힘 한계', '크면 세게 밀어도 잘 안 넘어져요', 0.5, 8, 0.1],
    ['standRatio', '서 있는 키', '작으면 무릎을 굽히고, 크면 다리를 쭉 펴요 (R을 눌러야 바뀌어요)', 0.8, 1.05, 0.01],
  ] },
  { title: '🦵 다리로 받치기', items: [
    ['support.wn', '몸 받치는 힘', '작으면 푹 주저앉아요', 2, 25, 0.5],
    ['support.zeta', '통통 튀는 것 막기', '작으면 스프링처럼 통통 튀어요', 0.1, 2, 0.05],
    ['support.maxForceRatio', '받치는 힘 한계', '작으면 무거운 몸을 못 받쳐요', 1, 5, 0.1],
    ['support.probe', '땅 찾는 거리', '발밑이 이만큼(m) 떠 있어도 땅에 선 걸로 쳐요', 0, 0.5, 0.01],
  ] },
  { title: '🏃 움직이기', items: [
    ['move.k', '재빠르기', '크면 바로 달리고 바로 멈춰요. 작으면 미끄러지듯', 1, 30, 0.5],
    ['move.groundAccel', '땅에서 박차는 힘', '땅에서 얼마나 세게 나가나요', 5, 100, 1],
    ['move.airAccel', '공중에서 방향 바꾸기', '공중에서 좌우로 얼마나 움직일 수 있나요', 0, 60, 1],
    ['fastFall', '빨리 떨어지기', '공중에서 ↓를 누르면 이만큼 더 빨리 떨어져요', 0, 60, 1],
  ] },
  { title: '🚶 걷는 모양', items: [
    ['walk.stride', '걸음 길이', '한 걸음에 몇 m 가나요', 0.3, 2, 0.05],
    ['walk.hipAmp', '다리 휘두르기', '다리를 앞뒤로 몇 도 흔드나요', 0, 70, 1],
    ['walk.kneeBase', '무릎 기본 굽힘', '음수일수록 무릎을 굽혀요', -90, 0, 1],
    ['walk.kneeAmp', '다리 들어 올리기', '걸을 때 발을 얼마나 들어 올리나요', 0, 90, 1],
    ['walk.armAmp', '팔 흔들기', '걸을 때 팔을 몇 도 흔드나요', 0, 90, 1],
    ['walk.bob', '걸을 때 오르내림', '한 걸음마다 몸이 몇 m 내려앉나요', 0, 0.15, 0.005],
  ] },
  { title: '🌊 가만히 서 있을 때', items: [
    ['sway.amp', '흔들 크기', '상체를 몇 도 흔드나요', 0, 15, 0.5],
    ['sway.freq', '흔들 빠르기', '1초에 몇 번 흔드나요', 0, 4, 0.1],
    ['sway.bob', '오르내림', '숨 쉬듯 몇 m 오르내리나요', 0, 0.06, 0.005],
  ] },
  { title: '👊 때리고 맞기', items: [
    ['hit.flail', '맞을 때 팔다리 휘청', '크면 맞는 순간 팔다리가 제멋대로 휘둘려요', 0, 2, 0.05],
    ['hit.tumble', '맞을 때 뒤로 넘어가기', '크면 맞고 뒤로 홀랑 넘어가요', 0, 1.5, 0.05],
    ['hit.partBonus', '맞은 곳 더 밀기', '맞은 팔다리만 더 세게 밀려요', 0, 1, 0.05],
    ['hit.inflate', '주먹 판정 넓히기', '크면 살짝 스치기만 해도 맞아요 (m)', 0, 0.2, 0.005],
    ['hit.speedMin', '살살 쳤을 때 피해', '느리게 휘두르면 피해가 이만큼(배)', 0.1, 1, 0.05],
    ['hit.speedMax', '세게 쳤을 때 피해', '빠르게 휘두르면 피해가 이만큼(배)', 1, 3, 0.05],
    ['hit.dirMove', '기술 방향대로 날리기', '1이면 기술이 정한 방향, 0이면 부딪힌 방향으로 날아가요', 0, 1, 0.05],
    ['hit.groundMinY', '땅에서 띄우기', '땅에 선 상대를 적어도 이만큼 위로 날려요', 0, 0.8, 0.05],
    ['hit.stunBase', '기절 기본 시간', '맞으면 적어도 몇 초 축 늘어지나요', 0, 1, 0.01],
    ['hit.stunPerKb', '세게 맞을수록 더 기절', '멀리 날아갈수록 더 오래 늘어져요', 0, 0.1, 0.005],
    ['hit.hitstopBase', '멈칫 기본', '맞는 순간 화면이 몇 프레임 멈추나요', 0, 10, 1],
    ['hit.hitstopPerDmg', '피해만큼 멈칫', '세게 맞을수록 더 오래 멈춰요', 0, 2, 0.05],
    ['hit.hitstopMax', '멈칫 최대', '아무리 세도 이 프레임까지만 멈춰요', 0, 30, 1],
    ['hit.shakeMin', '화면 흔들림 시작', '이보다 빨리(m/s) 날아가면 화면이 흔들려요', 0, 40, 1],
    ['hit.shakePerKb', '화면 흔들림 크기', '크면 화면이 더 크게 흔들려요', 0, 0.1, 0.005],
  ] },
  { title: '⏱️ 시간', items: [
    ['recover', '일어나는 시간', '맞고 나서 힘이 다 돌아오기까지 몇 초', 0.1, 2, 0.05],
    ['coyote', '늦은 점프 봐주기', '발판에서 떨어진 뒤에도 이 시간(초) 안이면 점프돼요', 0, 0.3, 0.01],
    ['jumpLock', '점프 직후 땅 무시', '점프하고 이 시간(초) 동안은 땅을 무시해요', 0, 0.4, 0.01],
    ['dropThrough', '발판 통과 최대 시간', '↓ 두 번으로 발판을 빠져나갈 때 최대 몇 초', 0.1, 1.5, 0.05],
    ['doubleTap', '두 번 누르기 간격', '↓를 이 시간(초) 안에 두 번 눌러야 해요', 0.1, 0.6, 0.01],
    ['turnSoft', '돌아설 때 부드러운 시간', '돌아선 직후 무릎이 튕기지 않게 (초)', 0, 0.5, 0.01],
    ['landSoftTime', '착지 후 부드러운 시간', '착지하고 이 시간(초) 동안 다리 힘을 빼요', 0, 0.6, 0.01],
  ] },
  { title: '🌍 세상', items: [
    ['gravity', '땅이 당기는 힘', '크면 빨리 떨어지고 점프가 낮아져요', 5, 60, 1, -1],
    ['substeps', '계산 쪼개기', '한 순간을 몇 번 나눠 계산할까요. 많으면 정확하지만 컴퓨터가 힘들어요', 1, 30, 1],
  ] },
];

/* 흐물 다이얼: 0 뻣뻣 ─ 50 지금 기본값 ─ 100 젤리. 이 값들만 함께 움직인다. */
const STIFF = {
  'motor.relax.neck': 1, 'motor.relax.waist': 1, 'motor.relax.sh': 1, 'motor.relax.el': 1, 'motor.relax.hip': 1, 'motor.relax.kn': 1,
  'motor.damping': 25, 'motor.limpDamping': 1.5, 'upright.wn': 18, 'upright.zeta': 0.7, 'sway.amp': 0.5, 'hit.flail': 0,
};
const JELLY = {
  'motor.relax.neck': 0.25, 'motor.relax.waist': 0.25, 'motor.relax.sh': 0.1, 'motor.relax.el': 0.1, 'motor.relax.hip': 0.55, 'motor.relax.kn': 0.55,
  'motor.damping': 2, 'motor.limpDamping': 0.2, 'upright.wn': 8, 'upright.zeta': 0.3, 'sway.amp': 8, 'hit.flail': 1.2,
};

/** 흐물 다이얼 d(0~100)를 TUNING에 적용한다. */
export function applyDial(d) {
  for (const path of Object.keys(STIFF)) {
    const mid = getAt(INITIAL, path);
    const v = d <= 50 ? STIFF[path] + (mid - STIFF[path]) * (d / 50) : mid + (JELLY[path] - mid) * ((d - 50) / 50);
    setAt(TUNING, path, Math.round(v * 1000) / 1000);
  }
}

/** 조절판이 삼키는 키: 슬라이더를 움직이는 키뿐. 나머지(이동·점프·공격·F3·숫자)는 게임으로 보낸다. */
const PANEL_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']);
export const panelSwallowsKey = (code) => PANEL_KEYS.has(code);

const fmt = (v) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : String(Math.round(v * 1000) / 1000));

export function createTuningPanel(root) {
  const panel = document.createElement('section');
  panel.className = 'tuning';
  panel.hidden = true;
  panel.setAttribute('aria-label', '조절판');
  panel.addEventListener('keydown', (e) => { if (panelSwallowsKey(e.code)) e.stopPropagation(); });   // 슬라이더 키만 삼킨다
  // 마우스로 만진 뒤엔 포커스를 돌려준다: 슬라이더·버튼에 포커스가 남으면 다음 키가 거기로 간다
  panel.addEventListener('pointerup', () => {
    setTimeout(() => { if (panel.contains(document.activeElement)) document.activeElement.blur(); }, 0);
  });

  const head = document.createElement('div');
  head.className = 'tuning__head';
  const title = document.createElement('strong');
  title.textContent = '조절판';
  const reset = document.createElement('button');
  reset.textContent = '처음대로';
  const copy = document.createElement('button');
  copy.textContent = '값 복사';
  copy.onclick = () => navigator.clipboard?.writeText(JSON.stringify(TUNING, null, 2));
  head.append(title, reset, copy);

  // 흐물 다이얼
  const dial = document.createElement('div');
  dial.className = 'dial';
  dial.innerHTML = `
    <div class="dial__top"><span class="dial__name">흐물 다이얼</span><output>50</output></div>
    <input type="range" min="0" max="100" step="1" value="50" aria-label="흐물 다이얼">
    <div class="dial__ends"><span>🤖 뻣뻣</span><span>🍮 젤리</span></div>
    <p class="knob__hint">이것 하나만 움직여도 흐물거림이 한꺼번에 바뀌어요.</p>`;
  const dialInput = dial.querySelector('input'), dialOut = dial.querySelector('output');

  const body = document.createElement('div');
  body.className = 'tuning__list';
  const knobs = [];

  for (const g of GROUPS) {
    const det = document.createElement('details');
    det.open = !!g.open;
    const sum = document.createElement('summary');
    sum.textContent = g.title;
    det.append(sum);
    if (g.note) {
      const p = document.createElement('p');
      p.className = 'knob__hint';
      p.textContent = g.note;
      det.append(p);
    }
    for (const [path, name, hint, min, max, step, scale = 1] of g.items) {
      const row = document.createElement('label');
      row.className = 'knob';
      row.innerHTML = `<div class="knob__top"><span class="knob__name"></span><output></output></div>
        <input type="range"><span class="knob__hint"></span>`;
      row.querySelector('.knob__name').textContent = name;
      row.querySelector('.knob__hint').textContent = hint;
      const input = row.querySelector('input'), out = row.querySelector('output');
      Object.assign(input, { min, max, step });
      input.setAttribute('aria-label', name);
      const show = () => {
        const v = getAt(TUNING, path) * scale;
        input.value = v;
        out.textContent = fmt(v);
      };
      input.oninput = () => {
        const v = parseFloat(input.value);
        setAt(TUNING, path, v / scale);
        out.textContent = fmt(v);
      };
      knobs.push(show);
      show();
      det.append(row);
    }
    body.append(det);
  }

  const refresh = () => knobs.forEach((s) => s());
  dialInput.oninput = () => { dialOut.textContent = dialInput.value; applyDial(+dialInput.value); refresh(); };
  reset.onclick = () => {
    for (const g of GROUPS) for (const [path] of g.items) setAt(TUNING, path, getAt(INITIAL, path));
    dialInput.value = 50; dialOut.textContent = '50';
    refresh();
  };

  panel.append(head, dial, body);
  root.append(panel);
  return {
    toggle() { panel.hidden = !panel.hidden; },
    get open() { return !panel.hidden; },
  };
}

/** 테스트용: 모든 TUNING 숫자가 조절판에 이름표를 갖고 있는지. */
export function labeledPaths() {
  return GROUPS.flatMap((g) => g.items.map((i) => i[0]));
}
