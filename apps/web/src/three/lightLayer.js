// Diamond glints: small star sparkles drawn over the jewel where its real surface catches the light.
// Points are sampled from the piece's own stones (or polished metal) and follow its rotation, so a glint
// flashes only when that facet turns towards the light, exactly like a stone does under a jeweller's lamp.
import { Vector3, Quaternion } from 'three';

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeGlint(size = 96) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const h = size / 2;
  const core = g.createRadialGradient(h, h, 0, h, h, h * 0.3);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(0.3, 'rgba(255,255,255,0.8)');
  core.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = core;
  g.fillRect(0, 0, size, size);
  const ray = (angle, len, width, alpha) => {
    g.save();
    g.translate(h, h);
    g.rotate(angle);
    const lg = g.createLinearGradient(-len, 0, len, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)');
    lg.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
    lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg;
    g.beginPath(); g.moveTo(-len, 0); g.lineTo(0, -width); g.lineTo(len, 0); g.lineTo(0, width); g.closePath(); g.fill();
    g.restore();
  };
  ray(0, h, size * 0.024, 1);
  ray(Math.PI / 2, h, size * 0.024, 1);
  ray(Math.PI / 4, h * 0.5, size * 0.014, 0.6);
  ray(-Math.PI / 4, h * 0.5, size * 0.014, 0.6);
  return c;
}

/** Picks points on the piece to sparkle: mostly stones, a few on polished metal. Call with the object at its own origin. */
export function sampleGlints(object, { seed = 7 } = {}) {
  const rnd = mulberry32(seed);
  const stones = []; const metals = [];
  object.updateMatrixWorld(true);
  object.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position || !o.geometry.attributes.normal) return;
    const kind = o.material?.userData?.kind;
    if (kind === 'stone') stones.push(o); else if (kind === 'metal') metals.push(o);
  });
  const pick = (meshes, n) => {
    const out = [];
    if (!meshes.length) return out;
    for (let i = 0; i < n; i++) {
      const mesh = meshes[Math.floor(rnd() * meshes.length)];
      const pos = mesh.geometry.attributes.position; const nor = mesh.geometry.attributes.normal;
      const k = Math.floor(rnd() * pos.count);
      const p = new Vector3().fromBufferAttribute(pos, k).applyMatrix4(mesh.matrixWorld);
      const q = mesh.getWorldQuaternion(new Quaternion());
      const nrm = new Vector3().fromBufferAttribute(nor, k).applyQuaternion(q).normalize();
      out.push({ p, n: nrm, mesh, size: 0.6 + rnd() * 0.7, phase: rnd() * Math.PI * 2 });
    }
    return out;
  };
  const s = pick(stones, Math.min(30, 6 + stones.length * 3));
  const m = pick(metals, stones.length ? 6 : 10).map((g) => ({ ...g, metal: true, size: g.size * 0.75 }));
  return [...s, ...m];
}

export class LightLayer {
  constructor(canvas, { strength = 1 } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sprite = makeGlint();
    this.strength = strength;
    this.lightDir = new Vector3(-0.45, 0.75, 0.5).normalize(); // towards the lamp, in camera space
    this.v = new Vector3(); this.n = new Vector3(); this.hv = new Vector3(); this.q = new Quaternion(); this.cq = new Quaternion();
    this.w = 0; this.h = 0; this.dpr = 1;
  }

  resize(w, h, dpr) {
    this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
  }

  clear() {
    const { ctx, w, h, dpr } = this;
    if (!w || !h) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
  }

  /** glints: from sampleGlints. object: the piece (its matrixWorld places the points). radius: on-screen radius in px. */
  draw(glints, object, camera, radius, time = 0) {
    this.clear();
    if (!glints?.length || !this.w) return;
    const { ctx, w, h } = this;
    const objQ = object.getWorldQuaternion(this.q);
    const camInv = this.cq.copy(camera.quaternion).invert();
    const base = Math.max(10, Math.min(30, radius * 0.11));
    const hv = this.hv.copy(this.lightDir).add(this.v.set(0, 0, 1)).normalize();
    for (const g of glints) {
      const mat = g.mesh.material;
      if (!g.mesh.visible || !mat || mat.userData?.kind !== (g.metal ? 'metal' : 'stone')) continue; // making stages hide the shine
      // Normal in camera space; the view direction there is +z.
      const n = this.n.copy(g.n).applyQuaternion(objQ).applyQuaternion(camInv);
      if (n.z <= 0.05) continue;
      const spec = Math.max(0, n.dot(hv));
      // Stones twinkle sharply; metal gives softer, rarer highlights.
      let k = Math.pow(spec, g.metal ? 90 : 46);
      k *= 0.75 + 0.25 * Math.sin(time * 2.2 + g.phase);
      if (k < 0.04) continue;
      const p = this.v.copy(g.p).applyMatrix4(object.matrixWorld).project(camera);
      if (p.z > 1) continue;
      const x = (p.x * 0.5 + 0.5) * w; const y = (-p.y * 0.5 + 0.5) * h;
      const size = base * g.size * (0.55 + 0.9 * k) * (g.metal ? 0.8 : 1);
      ctx.globalAlpha = Math.min(1, k * 1.15) * this.strength;
      ctx.drawImage(this.sprite, x - size, y - size, size * 2, size * 2);
    }
    ctx.globalAlpha = 1;
  }
}
