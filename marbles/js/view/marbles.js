/* 구슬 12개: 무늬 텍스처를 입힌 유리구슬. 물리 스텝 사이를 보간해서 그린다. */
import * as THREE from 'three';
import { MARBLES } from '../sim/roster.js';
import { TUNING } from '../sim/tuning.js';
import { createRng, hashSeed } from '../sim/rng.js';

const W = 256, H = 128;
const SEE_THROUGH = new Set(['cloudy', 'crystal', 'clear']);

/* 무늬 그리기: 등장방형(가로 = 경도, 세로 = 위도). 굴러가는 게 보이게 모두 경도 방향으로 비대칭이다. */
const PAINT = {
  gradient(g, a, b) {
    const lg = g.createLinearGradient(0, 0, W, 0);
    lg.addColorStop(0, a); lg.addColorStop(0.5, b); lg.addColorStop(1, a);
    g.fillStyle = lg; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, 30); g.bezierCurveTo(80, 10, 170, 110, W, 90); g.stroke();
  },
  swirl(g, a, b, r) {
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    g.strokeStyle = b; g.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      const ph = r.range(0, 2 * Math.PI), y0 = 20 + k * 28, amp = r.range(8, 18);
      g.lineWidth = r.range(4, 9);
      g.beginPath();
      for (let x = 0; x <= W; x += 4) g.lineTo(x, y0 + amp * Math.sin((2 * Math.PI * x) / W * 2 + ph));
      g.stroke();
    }
  },
  stripe(g, a, b) {
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    g.fillStyle = b;
    for (let k = 0; k < 6; k++) g.fillRect(k * (W / 6), 0, 12, H);
  },
  dots(g, a, b, r) {
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    g.fillStyle = b;
    for (let k = 0; k < 28; k++) { g.beginPath(); g.arc(r.range(0, W), r.range(14, H - 14), r.range(4, 9), 0, 2 * Math.PI); g.fill(); }
  },
  eye(g, a, b) {
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    for (const cx of [64, 192]) {
      g.fillStyle = b; g.beginPath(); g.ellipse(cx, H / 2, 22, 46, 0, 0, 2 * Math.PI); g.fill();
      g.fillStyle = '#2a1a0c'; g.beginPath(); g.ellipse(cx, H / 2, 7, 34, 0, 0, 2 * Math.PI); g.fill();
    }
  },
  gloss(g, a, b, r) {
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 5; k++) {
      const x = r.range(0, W), y = r.range(20, H - 20), rad = r.range(16, 30);
      const rg = g.createRadialGradient(x, y, 0, x, y, rad);
      rg.addColorStop(0, b); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(x - rad, y - rad, 2 * rad, 2 * rad);
    }
  },
  cloudy(g, a, b, r) {
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 14; k++) {
      const x = r.range(0, W), y = r.range(10, H - 10), rad = r.range(12, 26);
      const rg = g.createRadialGradient(x, y, 0, x, y, rad);
      rg.addColorStop(0, b); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(x - rad, y - rad, 2 * rad, 2 * rad);
    }
  },
  marble(g, a, b, r) {
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    g.strokeStyle = b;
    for (let k = 0; k < 9; k++) {
      g.lineWidth = r.range(1.5, 4);
      g.beginPath(); g.moveTo(r.range(0, W), r.range(0, H));
      g.bezierCurveTo(r.range(0, W), r.range(0, H), r.range(0, W), r.range(0, H), r.range(0, W), r.range(0, H));
      g.stroke();
    }
  },
  crystal(g, a, b, r) {
    const cols = 8, rows = 4, cw = W / cols, ch = H / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      for (const tri of [[[0, 0], [1, 0], [0, 1]], [[1, 0], [1, 1], [0, 1]]]) {
        g.fillStyle = r.next() < 0.5 ? a : b;
        g.beginPath();
        tri.forEach(([u, v], k) => (k ? g.lineTo : g.moveTo).call(g, (i + u) * cw, (j + v) * ch));
        g.fill();
      }
    }
  },
  speckle(g, a, b, r) {
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 420; k++) {
      g.fillStyle = r.next() < 0.75 ? b : '#d98a6a';
      g.fillRect(r.range(0, W), r.range(0, H), r.range(1, 3), r.range(1, 3));
    }
  },
  cloud(g, a, b, r) {
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    g.fillStyle = b;
    for (let k = 0; k < 4; k++) {
      const x = r.range(20, W - 20), y = r.range(30, H - 30);
      for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + (q - 2) * 9, y + (q % 2 ? -5 : 2), r.range(8, 13), 0, 2 * Math.PI); g.fill(); }
    }
  },
  clear(g, a, b) {
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    g.strokeStyle = b; g.lineWidth = 5;
    g.beginPath();
    for (let x = 0; x <= W; x += 4) g.lineTo(x, H / 2 + 30 * Math.sin((2 * Math.PI * x) / W));
    g.stroke();
  },
};

export function patternTexture(marble) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  (PAINT[marble.pattern] ?? PAINT.gradient)(g, marble.color, marble.color2, createRng(hashSeed(77, marble.id)));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createMarbleSet(scene) {
  const geo = new THREE.SphereGeometry(TUNING.radius, 32, 16);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  const meshes = MARBLES.map((m) => {
    const see = SEE_THROUGH.has(m.pattern);
    const mat = new THREE.MeshPhysicalMaterial({
      map: patternTexture(m), envMap: scene.userData.envMap ?? null, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.2,
      ...(see ? { transparent: true, opacity: 0.85 } : {}),
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });

  const set = {
    attach(race) { set.update(race, 1); },
    update(race, alpha) {
      for (const m of race.marbles) {
        const mesh = meshes[m.id];
        mesh.visible = m.status !== 'fell' && m.status !== 'stuck';
        if (!mesh.visible) continue;
        const a = m.prevPos, b = m.pos;
        mesh.position.set(a[0] + (b[0] - a[0]) * alpha, a[1] + (b[1] - a[1]) * alpha, a[2] + (b[2] - a[2]) * alpha);
        qa.set(...m.prevQuat); qb.set(...m.quat);
        mesh.quaternion.slerpQuaternions(qa, qb, alpha);
      }
    },
    dispose() {
      for (const mesh of meshes) { mesh.removeFromParent(); mesh.material.map.dispose(); mesh.material.dispose(); }
      geo.dispose();
    },
  };
  return set;
}
