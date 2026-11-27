// A jeweller's light box, used as the reflection environment for every 3D view.
// Polished metal shows its surroundings, so the shape of these lights is what makes gold read as gold:
// tall strip lights in front give flat faces bright bands, an overhead box lights the top, a rim light separates edges.
import * as THREE from 'three';

function softbox(w, h, intensity, position, warm = 0) {
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  mat.color.setRGB(intensity, intensity * (1 - warm * 0.04), intensity * (1 - warm * 0.1));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(...position);
  m.lookAt(0, 0, 0);
  return m;
}

export function lightBoxScene() {
  const scene = new THREE.Scene();
  // Surroundings: a soft vertical gradient, light above and darker below, so edges keep definition.
  const geo = new THREE.SphereGeometry(60, 48, 24);
  const pos = geo.attributes.position; const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / 60; // -1 … 1
    const v = t > 0 ? 0.42 + 0.22 * t : 0.42 + 0.22 * t;
    colors.push(v, v * 0.985, v * 0.995);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true })));

  scene.add(softbox(30, 24, 1.9, [0, 2, 34], 1));    // broad front panel (behind the camera)
  scene.add(softbox(6, 40, 5.0, [-10, 4, 32], 1));   // front-left strip
  scene.add(softbox(5, 36, 3.0, [13, 2, 31], 1));    // front-right strip
  scene.add(softbox(34, 34, 3.0, [0, 42, 4]));       // overhead
  scene.add(softbox(44, 9, 2.4, [0, 12, -40]));      // rim, behind
  scene.add(softbox(10, 30, 1.4, [-42, 2, -6], 1));  // side fill
  scene.add(softbox(10, 30, 1.1, [42, 2, -10]));     // side fill
  return scene;
}

let cache = new WeakMap();
/** Pre-filtered environment texture for a renderer (built once per renderer). */
export function lightBoxEnvironment(renderer) {
  if (cache.has(renderer)) return cache.get(renderer);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const scene = lightBoxScene();
  const tex = pmrem.fromScene(scene, 0.02).texture;
  pmrem.dispose();
  scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  cache.set(renderer, tex);
  return tex;
}
