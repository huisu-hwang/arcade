/* 끌어서 조작하는 장난감들이 공통으로 쓰는 포인터 캡처 헬퍼.
 * setPointerCapture는 포인터가 이미 사라졌으면 예외를 던지는데,
 * 그게 조작 로직 전체를 멈추면 안 된다. 캡처는 있으면 좋은 것이지 필수가 아니다. */
window.Grab = {
  capture: function (el, id) {
    try { el.setPointerCapture(id); } catch (e) { /* 캡처 없이 그대로 진행 */ }
  },
  release: function (el, id) {
    try {
      if (el.hasPointerCapture(id)) el.releasePointerCapture(id);
    } catch (e) { /* 이미 풀렸다 */ }
  }
};
