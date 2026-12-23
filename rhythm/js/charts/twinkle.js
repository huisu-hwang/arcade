/* 반짝반짝 작은별 차트 (튜토리얼).
   첫 줄 = 박에 익숙해지는 곧은 길, 점음표 변주 = "따—단" 리듬이 오른쪽 아래로 내려가는 계단,
   마지막 화음에서 끝. 트윌은 2번 곡에서 처음 나오므로 여기선 금지.
   연출은 잔잔하게: 둘째 악구에서 살짝 기울고, 변주에서 새벽빛·줌아웃·2박 맥동, 마지막 화음에 섬광. */

export default {
  song: 'twinkle', start: '2.4', heading: 0, spin: 'cw', theme: 'night',
  preview: { from: '15.1', bars: 4 },
  sections: [
    { name: '첫 줄', from: '3.1', to: '15.1', press: 'quarters', half: 1, shape: 'line', noTwirl: true },
    { name: '점음표 변주', from: '15.1', to: '27.1', press: 'melody+drums:s', half: 1, shape: 'free', noTwirl: true, checkpoint: true },
    { name: '마지막 화음', from: '27.1', to: '27.2', press: 'melody', half: 1, noTwirl: true },
  ],
  events: [
    { at: '3.1', type: 'pulse', strength: 0.05, every: 1 },
    { at: '9.1', type: 'camera', rotate: 6, dur: 4 },            // 둘째 악구: 살짝 기울기
    { at: '13.1', type: 'camera', rotate: 0, dur: 4 },
    { at: '15.1', type: 'palette', theme: 'dawn', dur: 4 },      // 변주: 새벽빛으로
    { at: '15.1', type: 'flash', strength: 0.35, dur: 1 },
    { at: '15.1', type: 'camera', zoom: 0.9, dur: 2 },           // 계단이 잘 보이게 조금 멀리
    { at: '15.1', type: 'pulse', strength: 0.08, every: 2 },
    { at: '21.1', type: 'camera', rotate: -6, dur: 4 },
    { at: '25.1', type: 'camera', rotate: 0, zoom: 1, dur: 4 },
    { at: '27.1', type: 'flash', strength: 0.6, dur: 2 },         // 마지막 화음
    { at: '27.1', type: 'camera', zoom: 1.15, dur: 4 },
  ],
};
