// Small offscreen renderer for still images of pieces (design options, previews).
import * as THREE from 'three';
import { lightBoxEnvironment } from './environment.js';
import { POSES } from './stage.js';

let ctx = null;

function setup() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.environment = lightBoxEnvironment(renderer);
  const key = new THREE.DirectionalLight(0xfff6ea, 1.5); key.position.set(40, 70, 60); scene.add(key);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xf1e9ee, 0.55));
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 2000);
  const tilt = new THREE.Group(); const spin = new THREE.Group(); tilt.add(spin); scene.add(tilt);
  return { renderer, scene, camera, tilt, spin };
}

/** PNG/WebP data URL of an engine group (not parented elsewhere), posed for its piece type. */
export function renderThumb(object, pieceType, size = 256) {
  ctx ||= setup();
  const { renderer, scene, camera, tilt, spin } = ctx;
  const pose = POSES[pieceType] || { pitch: 0.2, yaw: 0.5 };
  renderer.setSize(size, size, false);
  tilt.rotation.set(pose.pitch, 0, 0);
  spin.rotation.set(0, pose.yaw, 0);
  object.position.set(0, 0, 0);
  object.updateMatrixWorld(true);
  const sphere = new THREE.Box3().setFromObject(object).getBoundingSphere(new THREE.Sphere());
  object.position.copy(sphere.center).negate(); // centre it, as the live view does
  spin.add(object);
  const dist = (sphere.radius / Math.sin((camera.fov * Math.PI) / 360)) * 1.04;
  camera.position.set(0, 0, dist); camera.near = dist / 50; camera.far = dist * 10; camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  let url = renderer.domElement.toDataURL('image/webp', 0.9);
  if (!url.startsWith('data:image/webp')) url = renderer.domElement.toDataURL('image/png');
  spin.remove(object);
  object.position.set(0, 0, 0);
  return url;
}
