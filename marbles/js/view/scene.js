/* 장면: 하늘색 디오라마 조명·안개·환경맵, 초점을 따라가는 그림자 빛, 바닥 평면. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const SKY = '#cfe8ff';
const SUN_OFFSET = [60, 120, 40];

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 300, 1600);
  // 환경맵은 scene.environment로 걸지 않고 재질마다 직접 단다. scene.environment를 쓰면 three가 재질별
  // envMapIntensity를 무시하고 장면 값 하나로 덮어써서, 트랙까지 고르게 밝아져 해 그림자가 묻힌다.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.userData.envMap = envMap;

  scene.add(new THREE.HemisphereLight('#dff1ff', '#c8b58a', 1.2));
  const sun = new THREE.DirectionalLight('#fff4e0', 2.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 400 });
  sun.shadow.camera.updateProjectionMatrix();     // 범위를 바꾸면 꼭 다시 계산(안 하면 기본 ±5만 그림자)
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.3;
  scene.add(sun, sun.target);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000), new THREE.MeshStandardMaterial({ color: '#bfe3b0', roughness: 1, envMap, envMapIntensity: 0.3 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 5000);

  const view = {
    renderer, scene, camera, envMap,
    setFocus(p) {
      sun.target.position.set(p[0], p[1], p[2]);
      sun.position.set(p[0] + SUN_OFFSET[0], p[1] + SUN_OFFSET[1], p[2] + SUN_OFFSET[2]);
    },
    setGround(y) { ground.position.y = y; },
    resize() {
      const w = window.innerWidth, h = window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    render() { renderer.render(scene, camera); },
  };
  view.resize();
  return view;
}
