/* 앱: 흐름(경주 → 결과 → 다음 경주)을 화면과 리그 저장에 잇는다. step()은 물리 스텝 하나, render()는 화면 한 장. */
import { createScene } from './view/scene.js';
import { buildTrack } from './view/track.js';
import { createMarbleSet } from './view/marbles.js';
import { focusOf, rigTarget, stepRig, rigView } from './view/cameraRig.js';
import { createHud } from './ui/hud.js';
import { orderRows } from './ui/order.js';
import { createFlow } from './flow.js';
import { createRace } from './sim/race.js';
import { createLeague } from './sim/league.js';
import { loadLeague, saveLeague } from './sim/save.js';

const HUD_EVERY_MS = 40;

/** 저장소가 막혀 있으면(사생활 모드 등) null — 저장 없이 그냥 돈다. */
function safeStorage() {
  try { return window.localStorage; } catch { return null; }
}

/** ?seed=N이면 그 시드만 되풀이(저장 안 함). */
function repeatSeedParam() {
  const v = new URLSearchParams(location.search).get('seed');
  if (v === null) return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

export function createApp({ canvas, root }) {
  const view = createScene(canvas);
  const marbles = createMarbleSet(view.scene);
  const hud = createHud(root);
  const storage = safeStorage();
  const league = loadLeague(storage) ?? createLeague(crypto.getRandomValues(new Uint32Array(1))[0]);
  const flow = createFlow({
    league,
    makeRace: (seed, grid) => createRace({ seed, grid }),
    save: (lg) => saveLeague(storage, lg),
    repeatSeed: repeatSeedParam(),
  });

  let track = null, rig = null, hudAt = -Infinity;
  function onRace(race) {
    track?.dispose();
    track = buildTrack(race.course, view.envMap);
    view.scene.add(track.group);
    view.setGround(race.course.minY - 20);
    marbles.attach(race);
    rig = null;                                   // 새 경주는 카메라를 목표로 바로 옮긴다
    hudAt = -Infinity;
  }
  onRace(flow.race);

  return {
    flow,
    step() {
      for (const e of flow.tick()) if (e.type === 'race') onRace(e.race);
    },
    render(alpha, dt) {
      const race = flow.race;
      track.gateMesh.visible = race.phase === 'ready';
      marbles.update(race, alpha);
      const target = rigTarget(race.course, focusOf(race));
      rig = rig ? stepRig(rig, target, dt) : target;
      const cam = rigView(rig);
      view.camera.position.set(...cam.pos);
      view.camera.lookAt(...cam.look);
      view.setFocus(rig.focus);
      view.render();

      const now = performance.now();
      if (now - hudAt >= HUD_EVERY_MS) {                  // 순위 띠는 40ms에 한 번까지만(DOM 부담)
        hudAt = now;
        hud.setHeader(flow.header);
        hud.setRows(orderRows(race, flow.phase === 'intermission' ? flow.lastResult : null));
      }
    },
    setPaused(on) { hud.setPaused(on); },
    resize() { view.resize(); },
  };
}
