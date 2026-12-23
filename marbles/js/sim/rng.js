/* 시드 난수 (mulberry32). 게임 안의 모든 난수는 이것을 거친다. */

export function createRng(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,                                              // [0, 1)
    range: (lo, hi) => lo + (hi - lo) * next(),
    int: (lo, hi) => lo + Math.floor((hi - lo + 1) * next()),   // [lo, hi] 정수
    pick: (arr) => arr[Math.floor(arr.length * next())],
  };
}

/** 여러 정수를 시드 하나로: 각 부분의 4바이트에 FNV-1a, 끝에 murmur3 fmix32. */
export function hashSeed(...parts) {
  let h = 0x811c9dc5;
  for (const p of parts) {
    const v = p >>> 0;
    for (let k = 0; k < 4; k++) {
      h ^= (v >>> (k * 8)) & 0xff;
      h = Math.imul(h, 0x01000193);
    }
  }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}
