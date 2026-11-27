// Loaded lazily by the home page so the first paint doesn't wait for three.js.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as engine from '@clelia/engine';
import { metalMaterial } from '@clelia/engine/materials';
import { JewelCanvas } from '../../components/JewelCanvas.jsx';
import { applyStage } from '../../three/process.js';
import { specFromSentence } from '../../lib/piece.js';
import { useScrollSpin } from '../../lib/useScrollFx.js';

function useDebounced(value, ms) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

const sameShape = (a, b) => a && b && a.pieceType === b.pieceType && a.stone === b.stone && a.prompt === b.prompt && JSON.stringify(a.params) === JSON.stringify(b.params);

/** Hero jewel: rebuilds as the sentence changes, re-tints in place when only the metal changes. */
export function HeroJewel({ prompt, choice, brand, poster, onBuilt, children }) {
  const debounced = useDebounced(prompt, 320);
  const spec = useMemo(() => specFromSentence(engine, debounced, { brand, choice }), [debounced, brand, choice]);
  const [built, setBuilt] = useState(null);
  const last = useRef(null);
  const canvas = useRef(null);
  useScrollSpin(canvas);

  useEffect(() => {
    let result;
    const prev = last.current;
    if (prev && sameShape(prev.spec, spec) && prev.spec.metal !== spec.metal) {
      result = prev.result;
      const mat = metalMaterial(spec.metal);
      const old = result.parts.find((p) => p.kind === 'metal')?.mesh.material;
      result.parts.forEach((p) => { if (p.kind === 'metal') p.mesh.material = mat; });
      old?.dispose();
      result.weightG = engine.weightG(result.volumeMm3, spec.metal);
      result.summary = engine.describePiece(spec, result);
      result.group.userData.metal = spec.metal;
      setBuilt({ ...result, retint: Date.now() });
      requestAnimationFrame(() => canvas.current?.invalidate());
    } else {
      try { result = engine.buildPiece({ ...spec, variant: 0 }); } catch (e) { console.error(e); return; }
      setBuilt(result);
    }
    last.current = { spec, result };
    onBuilt?.(result, spec);
  }, [spec]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <JewelCanvas ref={canvas} object={built?.group} pieceType={spec.pieceType} mode="showcase" poster={poster} label={built?.summary || 'Live 3D jewel'} className="hero-canvas">
      {children}
    </JewelCanvas>
  );
}

/** The same piece at each making stage. */
export function ProcessJewel({ prompt, choice, brand, stage, poster }) {
  const ink = brand === 'SCORPLING' ? '#1b1b1e' : '#8a2a5a';
  const debounced = useDebounced(prompt, 400);
  const spec = useMemo(() => specFromSentence(engine, debounced, { brand, choice }), [debounced, brand, choice]);
  const result = useMemo(() => {
    try {
      const r = engine.buildPiece({ ...spec, variant: 0 });
      applyStage(r, 'cast', { metal: spec.metal, ink }); // frame with the sprue included, then show the real stage
      return r;
    } catch (e) { console.error(e); return null; }
  }, [spec]);
  const canvas = useRef(null);
  useScrollSpin(canvas, 0.003);

  // Child effects run first, so the canvas frames the piece while it still has its sprue (largest stage).
  useEffect(() => {
    if (!result) return;
    applyStage(result, stage, { metal: spec.metal, ink });
    canvas.current?.invalidate();
  }, [result, stage, spec.metal]);

  return <JewelCanvas ref={canvas} object={result?.group} pieceType={spec.pieceType} mode="showcase" poster={poster} label={`Your piece at the ${stage} stage`} className="process-canvas" />;
}

export default HeroJewel;
