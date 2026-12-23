/* 반짝반짝 작은별 (프랑스 민요 「Ah! vous dirai-je, maman」). 4/4, 104bpm, 28마디.
   1~2 도입 → 3~14 원래 선율 → 15~26 점음표 변주 → 27 마지막 화음 → 28 여운. */

const PROG_BASS = 'c3:h c3 | f2 c3 | f2 c3 | g2 c3 | c3 f2 | c3 g2 | c3 f2 | c3 g2 | c3 c3 | f2 c3 | f2 c3 | g2 c3';
const C = '[c4 e4 g4]', F = '[c4 f4 a4]', G = '[b3 d4 g4]';
const PROG_PAD = `${C}:h ${C} | ${F} ${C} | ${F} ${C} | ${G} ${C} | ${C} ${F} | ${C} ${G} | ${C} ${F} | ${C} ${G} | ${C} ${C} | ${F} ${C} | ${F} ${C} | ${G} ${C}`;

const MELODY_A = `c5:q c5 g5 g5 | a5 a5 g5:h | f5:q f5 e5 e5 | d5 d5 c5:h |
  g5:q g5 f5 f5 | e5 e5 d5:h | g5:q g5 f5 f5 | e5 e5 d5:h |
  c5:q c5 g5 g5 | a5 a5 g5:h | f5:q f5 e5 e5 | d5 d5 c5:h`;
const MELODY_B = `c5:q. c5:e g5:q. g5:e | a5:q. a5:e g5:h | f5:q. f5:e e5:q. e5:e | d5:q. d5:e c5:h |
  g5:q. g5:e f5:q. f5:e | e5:q. e5:e d5:h | g5:q. g5:e f5:q. f5:e | e5:q. e5:e d5:h |
  c5:q. c5:e g5:q. g5:e | a5:q. a5:e g5:h | f5:q. f5:e e5:q. e5:e | d5:q. d5:e c5:h`;

const D_INTRO = { k: 'x.......x.......', h: 'x.x.x.x.x.x.x.x.' };
const D_A = { k: 'x.......x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' };
const D_B1 = { k: 'x.....x.x.......', h: 'x.x.x.x.x.x.x.x.' };
const D_B2 = { k: 'x.....x.x.......', s: '............X...', h: 'x.x.x.x.x.x.x.x.' };
const D_END = { k: 'X...............', o: 'X...............' };

export default {
  id: 'twinkle', title: '반짝반짝 작은별', composer: '프랑스 민요',
  meter: [4, 4], bars: 28,
  tempo: [{ at: '1.1', bpm: 104 }],
  tracks: {
    melody: { inst: 'piano', from: '3.1', notes: `${MELODY_A} | ${MELODY_B} | [c5 e5 g5 c6]:w | r:w` },
    pad: { inst: 'pad', vol: 0.5, notes: `${C}:w | ${G}:w | ${PROG_PAD} | ${PROG_PAD} | ${C}:w | r:w` },
    bass: { inst: 'bass', notes: `c3:h c3 | g2 g2 | ${PROG_BASS} | ${PROG_BASS} | c2:w | r:w` },
  },
  drums: {
    kit: 'light', steps: 16, vol: 0.7,
    bars: [D_INTRO, D_INTRO, ...Array(12).fill(D_A), ...Array(6).fill([D_B1, D_B2]).flat(), D_END, {}],
  },
};
