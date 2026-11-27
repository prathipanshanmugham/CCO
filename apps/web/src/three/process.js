// Shows one piece at each making stage by swapping materials on the same geometry:
//   design  → line drawing (the 3D model)
//   resin   → translucent castable-resin print
//   cast    → raw cast metal on its sprue, no stones yet
//   finish  → polished metal with stones set (the engine's own materials)
import * as THREE from 'three';
import { metalMaterial } from '@clelia/engine/materials';

export const STAGES = ['design', 'resin', 'cast', 'finish'];

const shared = {};
function mats() {
  if (shared.ready) return shared;
  shared.paper = new THREE.MeshBasicMaterial({ color: 0xfaf7fb, transparent: true, opacity: 0.72, depthWrite: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  shared.ink = new THREE.LineBasicMaterial({ color: 0x8a2a5a, transparent: true, opacity: 0.85 });
  shared.wire = new THREE.MeshBasicMaterial({ color: 0x8a2a5a, wireframe: true, transparent: true, opacity: 0.35 });
  shared.resin = new THREE.MeshPhysicalMaterial({
    color: 0x5aa7c2, roughness: 0.28, metalness: 0, transmission: 0.55, thickness: 2.2, ior: 1.52,
    attenuationColor: new THREE.Color(0x2f7f9c), attenuationDistance: 4, clearcoat: 0.6, clearcoatRoughness: 0.2,
  });
  for (const k of ['paper', 'ink', 'wire', 'resin']) shared[k].userData.shared = true;
  shared.ready = true;
  return shared;
}

// Drawing ink per brand: wine for Clelia & Co., black for Scorpling.
function inkFor(color) {
  const key = `ink:${color}`;
  if (!shared[key]) {
    shared[key] = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 });
    shared[`wire:${color}`] = new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.35 });
    shared[key].userData.shared = true; shared[`wire:${color}`].userData.shared = true;
  }
  return { ink: shared[key], wire: shared[`wire:${color}`] };
}

function castMaterial(metalId) {
  const m = metalMaterial(metalId);
  m.roughness = 0.58; m.clearcoat = 0; m.envMapIntensity = 0.85;
  m.color.multiplyScalar(0.88);
  m.userData.shared = true;
  return m;
}

function localBox(result) {
  const box = new THREE.Box3();
  for (const part of result.parts) {
    const g = part.mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    box.union(g.boundingBox);
  }
  return box;
}

function addSprue(result, material) {
  const box = localBox(result);
  const size = box.getSize(new THREE.Vector3());
  const r = Math.max(Math.min(size.x, size.z) * 0.05, 0.45);
  const len = Math.max(size.y * 0.3, 3);
  const g = new THREE.Group();
  const sprue = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.25, len, 16), material);
  sprue.position.set(0, box.min.y - len / 2 + r * 0.6, 0);
  const button = new THREE.Mesh(new THREE.ConeGeometry(r * 3.2, r * 3.4, 24), material);
  button.position.set(0, box.min.y - len - r * 1.2, 0);
  button.rotation.x = Math.PI;
  g.add(sprue, button);
  g.userData.processExtra = true;
  return g;
}

/** Mutates the piece's meshes for a stage. Safe to call repeatedly; 'finish' restores everything. */
export function applyStage(result, stage, { metal, ink } = {}) {
  const m = mats();
  const pen = ink ? inkFor(ink) : { ink: m.ink, wire: m.wire };
  const group = result.group;
  const metalId = metal || result.group.userData?.metal || 'gold-18k';
  const cast = stage === 'cast' ? (shared[`cast:${metalId}`] ||= castMaterial(metalId)) : null;
  group.children.filter((c) => c.userData.processExtra).forEach((c) => group.remove(c));
  for (const part of result.parts) {
    const mesh = part.mesh;
    mesh.userData.orig ||= mesh.material;
    mesh.children.filter((c) => c.userData.processExtra).forEach((c) => mesh.remove(c));
    mesh.visible = true;
    if (stage === 'finish') { mesh.material = mesh.userData.orig; continue; }
    if (stage === 'design') {
      const tris = (mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count) / 3;
      if (tris < 45000) {
        mesh.userData.edges ||= new THREE.EdgesGeometry(mesh.geometry, 24);
        const lines = new THREE.LineSegments(mesh.userData.edges, pen.ink);
        lines.userData.processExtra = true;
        mesh.add(lines);
        mesh.material = m.paper;
      } else {
        mesh.material = pen.wire;
      }
      continue;
    }
    if (part.kind === 'stone') { mesh.visible = false; continue; } // stones are set after casting
    if (stage === 'resin') mesh.material = m.resin;
    if (stage === 'cast') mesh.material = cast;
  }
  if (stage === 'resin') group.add(addSprue(result, m.resin));
  if (stage === 'cast') group.add(addSprue(result, cast));
}
