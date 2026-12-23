/* 한 번에 하나만: 비동기 작업(곡 준비, 보정 시작)이 도는 동안 같은 문으로 들어온 실행은 무시한다.
   「플레이」 더블클릭·Enter 두 번이 세션을 두 겹으로 만들지 않게 한다. */

export function createGate() {
  let busy = false;
  return {
    run(fn) {
      if (busy) return undefined;
      busy = true;
      let p;
      try { p = Promise.resolve(fn()); } catch (e) { busy = false; return Promise.reject(e); }
      return p.finally(() => { busy = false; });
    },
  };
}
