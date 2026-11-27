// JewelStage: one three.js renderer for a live jewel.
//  - 'showcase' (website): slow turntable, tilts toward the pointer, horizontal drag spins it; vertical
//    swipes still scroll the page on phones.
//  - 'inspect' (studio): orbit and zoom with mouse or fingers.
// Renders only while visible, and draws the spectral light layer behind the piece.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { lightBoxEnvironment } from './environment.js';
import { LightLayer, sampleGlints } from './lightLayer.js';

export const POSES = {
  ring: { pitch: 0.2, yaw: 0.55 },
  pendant: { pitch: 0.04, yaw: 0.3 },
  earrings: { pitch: 0.04, yaw: 0.3 },
  bangle: { pitch: 0.28, yaw: 0.6 },
  bracelet: { pitch: 0.95, yaw: 0 },
  chain: { pitch: 1.0, yaw: 0 },
  'cuban-chain': { pitch: 0.92, yaw: 0 },
  grillz: { pitch: 0.32, yaw: 0 },
  'nose-pin': { pitch: 0.12, yaw: 0.4 },
};

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

/** Free GPU memory of a piece that is no longer shown. Shared materials are kept. */
export function disposeObject(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.userData?.edges) o.userData.edges.dispose();
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    if (o.userData?.orig) ms.push(o.userData.orig);
    for (const m of ms) if (m && !m.userData?.shared) m.dispose();
  });
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

export class JewelStage {
  constructor(host, { mode = 'showcase', autoRotate = true, light = true, lightStrength = 1, onFrame } = {}) {
    this.host = host;
    this.mode = mode;
    this.autoRotate = autoRotate && !reducedMotion();
    this.onFrame = onFrame;
    this.visible = true;
    this.disposed = false;

    if (light) {
      this.lightCanvas = document.createElement('canvas');
      this.lightCanvas.className = 'stage-light';
      this.lightCanvas.setAttribute('aria-hidden', 'true');
      host.appendChild(this.lightCanvas);
      this.light = new LightLayer(this.lightCanvas, { strength: lightStrength });
    }

    const mobile = matchMedia('(max-width: 760px)').matches;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.75 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = 'stage-gl';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    host.appendChild(renderer.domElement);
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.environment = lightBoxEnvironment(renderer);
    scene.environmentIntensity = 1.05;
    const key = new THREE.DirectionalLight(0xfff6ea, 1.5); key.position.set(40, 70, 60); scene.add(key);
    const rim = new THREE.DirectionalLight(0xe7efff, 0.9); rim.position.set(-60, 25, -40); scene.add(rim);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xf1e9ee, 0.55));
    this.scene = scene;

    this.camera = new THREE.PerspectiveCamera(mobile ? 34 : 30, 1, 0.1, 2000);
    this.tilt = new THREE.Group();   // pose + pointer tilt
    this.spin = new THREE.Group();   // turntable spin around the piece's own up axis
    this.tilt.add(this.spin);
    scene.add(this.tilt);

    this.state = { spin: 0.6, spinVel: 0, pitch: 0.2, yaw: 0.5, tiltX: 0, tiltY: 0, targetTiltX: 0, targetTiltY: 0, idleUntil: 0 };
    this.current = null;
    this.outgoing = null;
    this.transition = null;
    this.radius = 10;

    if (mode === 'inspect') this.#setupOrbit();
    else this.#setupShowcase();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.io = new IntersectionObserver((entries) => {
      this.visible = entries[0]?.isIntersecting ?? true;
      if (this.visible) this.#kick();
    }, { rootMargin: '120px' });
    this.io.observe(host);
    this.onVis = () => { if (!document.hidden) this.#kick(); };
    document.addEventListener('visibilitychange', this.onVis);

    this.clock = new THREE.Clock();
    this.resize();
    this.#kick();
  }

  #setupOrbit() {
    const c = new OrbitControls(this.camera, this.renderer.domElement);
    c.enableDamping = true; c.dampingFactor = 0.09; c.enablePan = false;
    c.autoRotate = this.autoRotate; c.autoRotateSpeed = 1.1;
    c.rotateSpeed = 0.8; c.zoomSpeed = 0.8;
    c.addEventListener('start', () => { c.autoRotate = false; });
    c.addEventListener('change', () => this.#kick());
    this.controls = c;
    this.renderer.domElement.style.touchAction = 'none';
  }

  #setupShowcase() {
    const el = this.renderer.domElement;
    el.style.touchAction = 'pan-y';
    let drag = null;
    this.onMove = (e) => {
      if (drag) {
        const dx = e.clientX - drag.x; drag.x = e.clientX;
        const w = el.clientWidth || 300;
        const dSpin = (dx / w) * Math.PI * 1.6;
        this.state.spin += dSpin; this.state.spinVel = dSpin * 60;
        this.state.idleUntil = performance.now() + 2600;
        this.#kick();
        return;
      }
      if (e.pointerType !== 'mouse') return;
      const r = el.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
      const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
      this.state.targetTiltY = Math.max(-1, Math.min(1, nx)) * 0.32;
      this.state.targetTiltX = Math.max(-1, Math.min(1, ny)) * 0.18;
      this.#kick();
    };
    this.onDown = (e) => { drag = { x: e.clientX, id: e.pointerId }; this.host.classList.add('dragging'); };
    this.onUp = () => { drag = null; this.host.classList.remove('dragging'); };
    this.onLeave = () => { this.state.targetTiltX = 0; this.state.targetTiltY = 0; };
    el.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove, { passive: true });
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
    el.addEventListener('pointerleave', this.onLeave);
  }

  resize() {
    const w = this.host.clientWidth || 300; const h = this.host.clientHeight || 300;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.light) this.light.resize(w, h, Math.min(window.devicePixelRatio || 1, 2));
    if (this.current) this.#frame(false);
    this.#kick();
  }

  /** Replace the piece. pose: { pitch, yaw } for this kind of piece. */
  setObject(object, { pose, animate = true, keepView = false } = {}) {
    const now = performance.now();
    if (object && object === this.current) {
      // Same piece (e.g. materials or extras changed): re-measure and re-frame only.
      this.spin.remove(object);
      object.scale.setScalar(1);
      object.updateMatrixWorld(true);
      this.#measure(object);
      this.spin.add(object);
      this.#frame(!keepView);
      this.#kick();
      return;
    }
    if (pose) { this.state.pitch = pose.pitch ?? 0.2; if (!keepView) this.state.spin = pose.yaw ?? 0.5; }
    if (this.outgoing) { this.#retire(this.outgoing); this.outgoing = null; }
    const doAnimate = animate && !reducedMotion() && !!this.current;
    if (this.current && doAnimate) { this.outgoing = this.current; }
    else if (this.current) this.#retire(this.current);
    this.current = object || null;
    if (object) {
      if (object.parent) object.parent.remove(object);
      object.scale.setScalar(1);
      object.updateMatrixWorld(true);
      this.#measure(object);
      this.spin.add(object);
      this.#frame(!keepView || !this.framed);
      this.framed = true;
      if (doAnimate) { object.scale.setScalar(0.86); this.transition = { start: now, dur: 460 }; }
      else object.scale.setScalar(1);
    }
    if (this.mode === 'inspect') this.#applyPose();
    this.#kick();
  }

  /** Adds turntable spin in showcase mode, e.g. from page scrolling. */
  nudge(amount) {
    if (this.mode !== 'showcase' || reducedMotion() || !this.current) return;
    this.state.spinVel = Math.max(-5, Math.min(5, this.state.spinVel + amount));
    this.#kick();
  }

  /** Call after changing materials or visibility on the current object. */
  invalidate() { this.#kick(); }

  #retire(object) {
    this.spin.remove(object);
    // Owners may still use an object they passed in (e.g. the studio keeps variants); only free ones marked as ours.
    if (object.userData?.disposeOnRemove !== false) disposeObject(object);
  }

  #measure(object) {
    // Centre the piece on the turntable (a ring's stone sits above the band, so its middle isn't at the origin).
    // Making-stage extras such as the casting sprue are kept in frame but don't move the centre.
    object.position.set(0, 0, 0);
    object.updateMatrixWorld(true);
    const full = new THREE.Box3().setFromObject(object);
    const core = new THREE.Box3(); const part = new THREE.Box3();
    object.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      for (let a = o; a && a !== object; a = a.parent) if (a.userData?.processExtra) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      core.union(part.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
    });
    if (core.isEmpty()) core.copy(full);
    this.glints = this.light ? sampleGlints(object) : null;
    const centre = core.getCenter(new THREE.Vector3());
    let r = 0;
    for (const x of [full.min.x, full.max.x]) for (const y of [full.min.y, full.max.y]) for (const z of [full.min.z, full.max.z]) {
      r = Math.max(r, Math.hypot(x - centre.x, y - centre.y, z - centre.z));
    }
    this.radius = Math.max(r, 0.5);
    object.position.copy(centre).negate();
    object.updateMatrixWorld(true);
  }

  #frame(resetOrbit) {
    const cam = this.camera;
    const fovV = (cam.fov * Math.PI) / 180;
    const fovH = 2 * Math.atan(Math.tan(fovV / 2) * cam.aspect);
    const fov = Math.min(fovV, fovH);
    const dist = (this.radius / Math.sin(fov / 2)) * (this.mode === 'inspect' ? 1.05 : 1.12);
    cam.near = dist / 50; cam.far = dist * 20; cam.updateProjectionMatrix();
    if (this.mode === 'inspect') {
      if (resetOrbit) { cam.position.set(0.0, 0.18, 1).normalize().multiplyScalar(dist); this.controls.target.set(0, 0, 0); }
      this.controls.minDistance = dist * 0.4; this.controls.maxDistance = dist * 2.4;
      this.controls.update();
    } else {
      cam.position.set(0, 0, dist);
      cam.lookAt(0, 0, 0);
    }
    this.dist = dist;
  }

  #applyPose() {
    const s = this.state;
    this.tilt.rotation.set(s.pitch + s.tiltX, s.tiltY, 0);
    this.spin.rotation.y = s.spin;
  }

  resetView() {
    if (this.mode === 'inspect' && this.current) { this.#frame(true); this.controls.autoRotate = this.autoRotate; }
    this.#kick();
  }

  #kick() {
    if (this.raf || this.disposed) return;
    this.clock.getDelta();
    this.raf = requestAnimationFrame(() => this.#loop());
  }

  #loop() {
    this.raf = null;
    if (this.disposed || !this.visible || document.hidden) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const s = this.state; const now = performance.now();
    let moving = false;

    if (this.mode === 'showcase') {
      if (Math.abs(s.spinVel) > 0.002) { s.spin += s.spinVel * dt; s.spinVel *= Math.pow(0.04, dt); moving = true; }
      if (this.autoRotate && now > s.idleUntil) { s.spin += 0.2 * dt; moving = true; }
      const k = 1 - Math.pow(0.002, dt);
      s.tiltX += (s.targetTiltX - s.tiltX) * k; s.tiltY += (s.targetTiltY - s.tiltY) * k;
      if (Math.abs(s.targetTiltX - s.tiltX) + Math.abs(s.targetTiltY - s.tiltY) > 0.0005) moving = true;
      this.#applyPose();
    } else if (this.controls) {
      this.controls.update();
      if (this.controls.autoRotate) moving = true;
    }

    if (this.transition && this.current) {
      const t = Math.min((now - this.transition.start) / this.transition.dur, 1);
      this.current.scale.setScalar(0.86 + 0.14 * easeOut(t));
      if (this.outgoing) {
        const o = Math.min(t * 2, 1);
        this.outgoing.scale.setScalar(1 - 0.35 * easeOut(o));
        if (o >= 1) { this.#retire(this.outgoing); this.outgoing = null; }
      }
      if (t >= 1) this.transition = null; else moving = true;
    }

    this.renderer.render(this.scene, this.camera);
    if (this.light) { if (this.current) this.#drawLight(); else this.light.clear(); }
    this.onFrame?.();
    // OrbitControls fires 'change' while damping settles, which schedules further frames by itself.
    if (moving) this.#kick();
  }

  #drawLight() {
    const h = this.host.clientHeight;
    const camDist = this.camera.position.length();
    const pxRadius = (this.radius / (camDist * Math.tan((this.camera.fov * Math.PI) / 360))) * (h / 2);
    this.light.draw(this.glints, this.current, this.camera, pxRadius, this.clock.elapsedTime);
  }

  /** PNG data URL of the current view, square, transparent background. */
  snapshot(size = 768) {
    const r = this.renderer; const cam = this.camera;
    const prev = r.getSize(new THREE.Vector2()); const prevAspect = cam.aspect; const prevRatio = r.getPixelRatio();
    r.setPixelRatio(1); r.setSize(size, size, false); cam.aspect = 1; cam.updateProjectionMatrix();
    if (this.mode !== 'inspect') this.#frame(false);
    r.render(this.scene, cam);
    const url = r.domElement.toDataURL('image/png');
    r.setPixelRatio(prevRatio); r.setSize(prev.x, prev.y, false); cam.aspect = prevAspect; cam.updateProjectionMatrix();
    if (this.mode !== 'inspect') this.#frame(false);
    this.#kick();
    return url;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect(); this.io.disconnect();
    document.removeEventListener('visibilitychange', this.onVis);
    if (this.onMove) {
      window.removeEventListener('pointermove', this.onMove);
      window.removeEventListener('pointerup', this.onUp);
      window.removeEventListener('pointercancel', this.onUp);
    }
    this.controls?.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
    this.renderer.domElement.remove();
    this.lightCanvas?.remove();
  }
}
