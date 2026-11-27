import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { JewelStage, POSES, webglAvailable } from '../three/stage.js';

/**
 * Live jewel. `object` is a three.js Group from the engine; `pieceType` picks the display pose.
 * mode 'showcase' (website) or 'inspect' (studio). Falls back to `poster` without WebGL.
 */
export const JewelCanvas = forwardRef(function JewelCanvas(
  { object, pieceType, mode = 'showcase', autoRotate = true, light = true, keepView = false, poster, className = '', label = '3D view of the piece', children },
  ref,
) {
  const host = useRef(null);
  const stage = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!webglAvailable()) { setFailed(true); return undefined; }
    try {
      stage.current = new JewelStage(host.current, { mode, autoRotate, light });
    } catch (e) {
      console.error(e);
      setFailed(true);
    }
    return () => { stage.current?.dispose(); stage.current = null; };
  }, [mode, autoRotate, light]);

  const lastType = useRef(null);
  useEffect(() => {
    if (!stage.current) return;
    const sameType = lastType.current === pieceType;
    stage.current.setObject(object || null, { pose: POSES[pieceType], keepView: keepView && sameType });
    lastType.current = pieceType;
  }, [object, pieceType, keepView]);

  useImperativeHandle(ref, () => ({
    snapshot: (size) => stage.current?.snapshot(size) || null,
    reset: () => stage.current?.resetView(),
    invalidate: () => stage.current?.invalidate(),
    nudge: (a) => stage.current?.nudge(a),
    refit: () => stage.current && object && stage.current.setObject(object, { keepView: true }),
  }), [object]);

  return (
    <div ref={host} className={`stage ${mode} ${className}`}>
      <span className="sr-only">{label}</span>
      {failed && poster && <img className="stage-poster" src={poster} alt="" />}
      {children}
    </div>
  );
});
