// Design Studio: two steps. 1) Design: live 3D configurator. 2) Your details: contact + send.
import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import * as engine from '@clelia/engine';
import { api, fieldErrors } from '../../lib/api.js';
import { useContent } from '../../lib/content.js';
import { specFromSentence, BRAND_DEFAULTS, pieceLabel } from '../../lib/piece.js';
import { Brand, Icon, useToast } from '../../components/ui.jsx';
import { DesignStage } from './DesignStage.jsx';
import { DetailsStage } from './DetailsStage.jsx';
import { DoneStage } from './DoneStage.jsx';

const DRAFT_KEY = (brand) => `clelia-studio-draft-v2:${brand}`;
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

function initialState(brand, search) {
  const q = new URLSearchParams(search);
  const fromLink = ['prompt', 'piece', 'metal', 'stone'].some((k) => q.get(k));
  const base = { prompt: '', pieceType: null, metal: null, stone: null, userParams: {}, variant: 0, designId: null };
  if (fromLink) {
    return {
      ...base,
      prompt: (q.get('prompt') || '').slice(0, 600),
      pieceType: engine.PIECE_TYPES.some((p) => p.id === q.get('piece')) ? q.get('piece') : null,
      metal: engine.METALS.some((m) => m.id === q.get('metal')) ? q.get('metal') : null,
      stone: engine.STONES.some((s) => s.id === q.get('stone')) ? q.get('stone') : null,
    };
  }
  const draft = store.get(DRAFT_KEY(brand));
  return draft ? { ...base, ...draft } : base;
}

function dataUrlToBlob(url) {
  const [head, data] = url.split(',');
  const bytes = atob(data);
  const arr = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  return new Blob([arr], { type: head.match(/data:([^;]+)/)?.[1] || 'image/png' });
}

function useDebounced(value, ms) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export default function StudioPage({ brand = 'CLELIA' }) {
  const toast = useToast();
  const navigate = useNavigate();
  const loc = useLocation();
  const { content, ai } = useContent();
  const [s, setS] = useState(() => initialState(brand, loc.search));
  const [step, setStep] = useState('design'); // design | details | done
  const [refFiles, setRefFiles] = useState([]);
  const [design, setDesign] = useState(null);   // server record
  const [preview, setPreview] = useState(null); // data URL taken when continuing
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);   // quote result
  const viewer = useRef(null);

  const update = useCallback((patch) => setS((cur) => ({ ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) })), []);

  useEffect(() => {
    document.documentElement.dataset.brand = brand === 'SCORPLING' ? 'scorpling' : '';
    document.title = brand === 'SCORPLING' ? 'Design studio · Scorpling' : 'Design studio · Clelia & Co.';
    return () => { document.documentElement.dataset.brand = ''; };
  }, [brand]);

  // Clean the URL once its values are in state, so a refresh restores the draft instead.
  useEffect(() => { if (loc.search) navigate(loc.pathname, { replace: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Restore the server design (concept images) for a saved draft.
  useEffect(() => {
    if (!s.designId || design) return;
    api.get(`/api/designs/${s.designId}`).then(setDesign).catch(() => update({ designId: null }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Save the draft on this device.
  useEffect(() => {
    if (step === 'done') return undefined;
    const t = setTimeout(() => store.set(DRAFT_KEY(brand), { prompt: s.prompt, pieceType: s.pieceType, metal: s.metal, stone: s.stone, userParams: s.userParams, variant: s.variant, designId: design?.id || s.designId || null }), 400);
    return () => clearTimeout(t);
  }, [s, design, brand, step]);

  const prompt = useDebounced(s.prompt, 350);
  const spec = useMemo(() => specFromSentence(engine, prompt, {
    brand,
    choice: { pieceType: s.pieceType || undefined, metal: s.metal || undefined, stone: s.stone || undefined, params: s.userParams },
    fallbackType: BRAND_DEFAULTS[brand].pieceType,
  }), [prompt, brand, s.pieceType, s.metal, s.stone, s.userParams]);

  // A different kind of piece has different settings: start those fresh.
  const lastType = useRef(spec.pieceType);
  useEffect(() => {
    if (lastType.current !== spec.pieceType) { lastType.current = spec.pieceType; update({ userParams: {}, variant: 0 }); }
  }, [spec.pieceType, update]);

  // Building can take a moment for long chains; deferring keeps sliders smooth while it catches up.
  const deferredSpec = useDeferredValue(spec);
  const deferredVariant = useDeferredValue(s.variant);
  const piece = useMemo(() => {
    try { return engine.buildPiece({ ...deferredSpec, variant: deferredVariant }); } catch (e) { console.error(e); return null; }
  }, [deferredSpec, deferredVariant]);
  // The viewer frees replaced pieces itself.

  const designBody = useCallback(() => ({
    brand, pieceType: spec.pieceType, metal: spec.metal, stone: spec.stone,
    prompt: s.prompt.trim().length >= 8 ? s.prompt.trim() : (piece?.summary || `${pieceLabel(spec.pieceType)} in ${spec.metal}`).slice(0, 600),
    styleTags: (spec.styleTags || []).slice(0, 8).map((t) => String(t).slice(0, 24)),
    params: piece?.params || spec.params,
    summary: piece?.summary?.slice(0, 300),
    weightG: piece?.weightG, volumeMm3: piece?.volumeMm3, dimensions: piece?.dimensions, stoneCount: piece?.stoneCount,
  }), [brand, spec, s.prompt, piece]);

  // Create or update the design on the server (needed for concept images and the quote).
  const syncDesign = useCallback(async () => {
    const body = designBody();
    let d;
    if (design?.id) {
      try { d = await api.patch(`/api/designs/${design.id}`, body); }
      catch (e) { if (e.status === 403 || e.status === 404) d = await api.post('/api/designs', body); else throw e; }
    } else d = await api.post('/api/designs', body);
    if (refFiles.length && !(d.refImages || []).length) {
      const fd = new FormData(); refFiles.forEach((f) => fd.append('files', f));
      try { d = await api.post(`/api/designs/${d.id}/references`, fd); } catch (e) { toast(e.message, 'bad'); }
    }
    setDesign(d); update({ designId: d.id });
    return d;
  }, [design, designBody, refFiles, toast, update]);

  const toDetails = async () => {
    if (!piece) return;
    setBusy(true);
    try {
      const shot = viewer.current?.snapshot(768) || null;
      setPreview(shot);
      const d = await syncDesign();
      // Export from a fresh, unrotated copy so the print files sit square on the build plate.
      const clean = engine.buildPiece({ ...spec, variant: s.variant });
      const fd = new FormData();
      fd.append('files', new Blob([engine.exportSTL(clean.group)], { type: 'model/stl' }), 'model.stl');
      fd.append('files', new Blob([engine.export3MF(clean.group, { title: `${brand} ${spec.pieceType}` })], { type: 'model/3mf' }), 'model.3mf');
      fd.append('files', new Blob([engine.exportOBJ(clean.group)], { type: 'text/plain' }), 'model.obj');
      fd.append('files', new Blob([engine.exportGLB(clean.group)], { type: 'model/gltf-binary' }), 'model.glb');
      if (shot) fd.append('preview', dataUrlToBlob(shot), 'preview.png');
      fd.append('weightG', String(piece.weightG)); fd.append('volumeMm3', String(piece.volumeMm3));
      fd.append('dimensions', JSON.stringify(piece.dimensions)); fd.append('summary', piece.summary.slice(0, 300));
      setDesign(await api.post(`/api/designs/${d.id}/model`, fd));
      clean.group.traverse((o) => o.geometry?.dispose());
      setStep('details');
      window.scrollTo({ top: 0 });
    } catch (e) {
      toast(e.message || 'Could not save your design. Check your connection and try again.', 'bad');
    } finally { setBusy(false); }
  };

  const send = async (details) => {
    setBusy(true);
    try {
      const r = await api.post('/api/quotes', { designId: design.id, ...details });
      setResult(r); setStep('done'); store.del(DRAFT_KEY(brand));
      window.scrollTo({ top: 0 });
      return null;
    } catch (e) {
      const fe = fieldErrors(e);
      if (Object.keys(fe).length) return fe;
      toast(e.message, 'bad');
      return null;
    } finally { setBusy(false); }
  };

  const startOver = () => {
    store.del(DRAFT_KEY(brand));
    setS({ prompt: '', pieceType: null, metal: null, stone: null, userParams: {}, variant: 0, designId: null });
    setDesign(null); setRefFiles([]); setPreview(null); setResult(null); setStep('design');
    window.scrollTo({ top: 0 });
  };

  const home = brand === 'SCORPLING' ? '/scorpling' : '/';

  return (
    <div className={`studio studio-${step}`}>
      <header className="studio-bar">
        <div className="studio-bar-row">
          <Link to={home} className="studio-home" aria-label="Back to the website"><Brand brand={brand} /></Link>
          {step !== 'done' && (
            <ol className="studio-steps" aria-label="Steps">
              <li className={step === 'design' ? 'now' : 'done'}>
                <button type="button" onClick={() => step === 'details' && setStep('design')} disabled={step === 'design'} aria-current={step === 'design' ? 'step' : undefined}>
                  <i>{step === 'design' ? '1' : <Icon name="check" size={13} stroke={2.2} />}</i><span>Design</span>
                </button>
              </li>
              <li className={step === 'details' ? 'now' : ''}><span className="step-static" aria-current={step === 'details' ? 'step' : undefined}><i>2</i><span>Your details</span></span></li>
            </ol>
          )}
          <Link to={home} className="icon-btn sm bare studio-close" aria-label="Close the studio"><Icon name="x" size={20} /></Link>
        </div>
      </header>

      {step === 'design' && (
        <DesignStage brand={brand} s={s} update={update} spec={spec} piece={piece} viewer={viewer} ai={ai}
          design={design} syncDesign={syncDesign} setDesign={setDesign} refFiles={refFiles} setRefFiles={setRefFiles}
          onContinue={toDetails} busy={busy} onStartOver={startOver} />
      )}
      {step === 'details' && (
        <DetailsStage brand={brand} spec={spec} piece={piece} preview={preview || design?.previewPath} design={design} content={content}
          onBack={() => { setStep('design'); window.scrollTo({ top: 0 }); }} onSend={send} busy={busy} />
      )}
      {step === 'done' && <DoneStage brand={brand} result={result} preview={preview} content={content} onNew={startOver} />}
    </div>
  );
}
