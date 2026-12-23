/* 코스 이름: 단어 두 개를 조합한다. */

export const NAME_FIRST = ['솔바람', '유리', '달빛', '은하', '모래', '안개', '노을', '이슬', '단풍', '별똥', '구름', '물결'];
export const NAME_SECOND = ['계곡', '폭포', '언덕', '협곡', '숲길', '고개', '강', '미로', '정원', '동굴', '들판', '항구'];

export const courseName = (rng) => `${rng.pick(NAME_FIRST)} ${rng.pick(NAME_SECOND)}`;
