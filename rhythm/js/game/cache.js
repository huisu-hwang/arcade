/* 한 번만 불러오는 캐시: 같은 키는 진행 중이든 끝났든 같은 Promise. 실패한 키는 지워 다음에 다시 시도한다.
   곡 렌더(2초 남짓)가 곡을 빠르게 넘길 때 겹쳐 돌지 않게 한다. */

export function createCache(loader) {
  const map = new Map();
  return {
    get(key) {
      if (!map.has(key)) {
        const p = Promise.resolve().then(() => loader(key));
        p.catch(() => map.delete(key));
        map.set(key, p);
      }
      return map.get(key);
    },
  };
}
