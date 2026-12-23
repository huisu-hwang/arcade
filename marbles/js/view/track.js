/* 코스 메시를 three로: 물리와 같은 삼각형을 그대로 그린다. */
import * as THREE from 'three';

// 환경맵은 구슬 반사가 주인공이다. 트랙은 살짝만 받는다(많이 받으면 해 그림자가 묻힌다).
const TRACK_ENV = 0.3;

function geometryOf(mesh) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(mesh.vertices), 3));
  g.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  g.computeVertexNormals();
  return g;
}

export function buildTrack(course, envMap = null) {
  const mats = {
    track: new THREE.MeshStandardMaterial({ color: '#f3e6cf', roughness: 0.7, envMap, envMapIntensity: TRACK_ENV, side: THREE.DoubleSide }),
    funnel: new THREE.MeshStandardMaterial({ color: '#9fd3c7', roughness: 0.7, envMap, envMapIntensity: TRACK_ENV, side: THREE.DoubleSide }),
    gate: new THREE.MeshStandardMaterial({ color: '#e86f5a', roughness: 0.7, envMap, envMapIntensity: TRACK_ENV, side: THREE.DoubleSide }),
  };
  const group = new THREE.Group();
  const add = (mesh, look) => {
    const m = new THREE.Mesh(geometryOf(mesh), mats[look] ?? mats.track);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  };
  for (const mesh of course.meshes) add(mesh, mesh.look);
  const gateMesh = add(course.gate, 'gate');
  return {
    group, gateMesh,
    dispose() {
      group.removeFromParent();
      group.traverse((o) => o.geometry?.dispose());
      for (const m of Object.values(mats)) m.dispose();
    },
  };
}
