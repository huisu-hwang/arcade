/* 시험장 차트 (개발용): 작은별 곡 위에 트윌·속도 변화·카메라·팔레트·섬광·맥동을 한데 모아 연출을 눈으로 확인한다.
   `/?chart=lab`, 미리보기 도구의 「시험장」. */

export default {
  song: 'twinkle', start: '2.4', heading: 0, spin: 'cw', theme: 'night',
  sections: [
    { name: '직선', from: '3.1', to: '7.1', press: 'quarters', half: 1, shape: 'line' },
    { name: '지그재그', from: '7.1', to: '9.1', press: 'eighths', half: 1, shape: 'zigzag' },
    { name: '느리게', from: '9.1', to: '13.1', press: 'quarters', half: 2, shape: 'free', twirl: ['11.1'], checkpoint: true },
    { name: '다시 빠르게', from: '13.1', to: '15.1', press: 'quarters', half: 1, shape: 'line' },
  ],
  events: [
    { at: '7.1', type: 'camera', rotate: 15, dur: 2 },
    { at: '9.1', type: 'camera', zoom: 0.8, dur: 2 },
    { at: '9.1', type: 'palette', theme: 'dawn', dur: 4 },
    { at: '11.1', type: 'camera', shake: 0.15, dur: 2 },
    { at: '13.1', type: 'flash', strength: 0.6 },
    { at: '13.1', type: 'camera', rotate: 0, zoom: 1, dur: 2 },
    { at: '13.1', type: 'palette', theme: 'dusk', dur: 2 },
    { at: '13.1', type: 'pulse', strength: 0.1, every: 2 },
  ],
};
