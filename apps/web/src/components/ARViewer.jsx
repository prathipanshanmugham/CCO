// Real-size view through <model-viewer>: Scene Viewer on Android, Quick Look on iPhone.
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Icon } from './ui.jsx';

let loaded;
const loadModelViewer = () => (loaded ||= import('@google/model-viewer'));

export function ARModal({ getGlb, glbUrl, onClose }) {
  const [ready, setReady] = useState(false);
  const [url, setUrl] = useState(glbUrl || null);
  const [error, setError] = useState('');
  useEffect(() => { loadModelViewer().then(() => setReady(true)).catch(() => setError('The real-size viewer could not load. Check your connection and try again.')); }, []);
  useEffect(() => {
    if (glbUrl || !getGlb) return undefined;
    let objUrl;
    (async () => {
      try { const buf = await getGlb(); objUrl = URL.createObjectURL(new Blob([buf], { type: 'model/gltf-binary' })); setUrl(objUrl); }
      catch { setError('We could not prepare the 3D model.'); }
    })();
    return () => { if (objUrl) URL.revokeObjectURL(objUrl); };
  }, [getGlb, glbUrl]);
  const isPhone = useMemo(() => /Android|iPhone|iPad/i.test(navigator.userAgent), []);
  return (
    <Modal title="See it at real size" onClose={onClose} wide>
      <div className="ar-frame">
        {error ? <div className="empty"><Icon name="warn" /> {error}</div> : ready && url ? (
          <model-viewer src={url} ar={__PREVIEW__ ? undefined : true} ar-modes="webxr scene-viewer quick-look" ar-scale="fixed" camera-controls touch-action="pan-y" auto-rotate shadow-intensity="0.6" exposure="1.05" environment-image="neutral" alt="Your jewellery design at real size" style={{ width: '100%', height: '100%', '--poster-color': 'transparent' }}>
            <button slot="ar-button" className="btn btn-primary ar-launch"><Icon name="camera" size={18} /> Place it on a table</button>
          </model-viewer>
        ) : <div className="empty"><span className="spin" /> Preparing your piece…</div>}
      </div>
      <p className="hint">
        {__PREVIEW__
          ? 'Turn and zoom it here. On the live site, phones place the piece on a table at its real size through the camera.'
          : isPhone
          ? 'Tap “Place it on a table”, then point your camera at a flat surface. The piece appears at its real size, so you can judge how big it is.'
          : 'Open this page on your phone to place the piece at real size through the camera. Here you can turn and zoom it.'}
      </p>
    </Modal>
  );
}
