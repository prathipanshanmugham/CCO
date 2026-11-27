import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as engine from '@clelia/engine';
import { JewelCanvas } from '../../components/JewelCanvas.jsx';
import { ARModal } from '../../components/ARViewer.jsx';
import { Icon, Lightbox, Measure, useToast } from '../../components/ui.jsx';
import { PIECES, METAL_SWATCHES, STONE_SWATCHES, EXAMPLES, pieceImage, pieceLabel, sizeText } from '../../lib/piece.js';
import { useAutoGrow } from '../../lib/useAutoGrow.js';
import { renderThumb } from '../../three/thumbs.js';
import { api } from '../../lib/api.js';
import { grams } from '../../lib/format.js';

const SECTIONS = [
  { id: 'idea', label: 'Idea', icon: 'text' },
  { id: 'metal', label: 'Metal', icon: 'palette' },
  { id: 'stone', label: 'Stone', icon: 'gem' },
  { id: 'size', label: 'Size', icon: 'ruler' },
  { id: 'style', label: 'Style', icon: 'spark' },
];

const IDEAS = {
  ring: ['a thin twisted band with a small emerald', 'classic solitaire, 5 mm diamond, size 12', 'wide comfort band with a pavé row'],
  pendant: ['a heart pendant with a ruby in the centre', 'small oval pendant with a halo', 'plain gold cross'],
  earrings: ['small gold hoops, slightly thick', 'teardrop drops with sapphires', 'tiny diamond studs'],
  bangle: ['slim faceted bangle in rose gold', 'bold plain bangle, 10 mm wide', 'bangle set with small diamonds'],
  bracelet: ['delicate tennis bracelet with lab diamonds', 'chunky link bracelet', 'thin cuff bracelet'],
  chain: ['rope chain, 20 inches, medium thickness', 'thin box chain for a pendant', 'figaro chain, 22 inches'],
  'nose-pin': ['a tiny diamond nose pin', 'small L-shaped pin with a ruby', 'thin nose ring'],
  'cuban-chain': ['12 mm cuban chain, fully iced', 'heavy 8 mm cuban, no stones', 'iced cuban, 18 inches'],
  grillz: ['six-tooth grill, iced, open face', 'four bottom teeth, plain polished', 'top grill with a single pavé row'],
};

export function DesignStage({ brand, s, update, spec, piece, viewer, ai, design, syncDesign, setDesign, refFiles, setRefFiles, onContinue, busy, onStartOver }) {
  const [tab, setTab] = useState('idea');
  const [ar, setAr] = useState(false);
  const panelRef = useRef(null);
  const isDesktop = useMedia('(min-width: 1024px)');

  const choose = (id) => {
    setTab(id);
    // On phones the 3D view stays pinned; bring the chosen controls up just under it.
    const el = panelRef.current;
    if (!el || isDesktop) return;
    const pinned = document.querySelector('.studio-pinned')?.getBoundingClientRect().bottom || 0;
    const top = el.getBoundingClientRect().top + window.scrollY - pinned;
    if (window.scrollY > top) window.scrollTo({ top, behavior: 'smooth' });
  };

  const getGlb = useCallback(async () => {
    const clean = engine.buildPiece({ ...spec, variant: s.variant });
    const buf = engine.exportGLB(clean.group);
    clean.group.traverse((o) => o.geometry?.dispose());
    return buf;
  }, [spec, s.variant]);

  const metalName = METAL_SWATCHES.find((m) => m.id === spec.metal)?.label || spec.metal;
  const stoneName = STONE_SWATCHES.find((x) => x.id === spec.stone)?.label || spec.stone;

  return (
    <main className="studio-main">
      <div className="studio-layout">
        <div className="studio-pinned">
          <div className="studio-view">
            <JewelCanvas ref={viewer} object={piece?.group} pieceType={spec.pieceType} mode="inspect" keepView className="studio-canvas" label={piece?.summary || 'Your design in 3D'}>
              <div className="view-top">
                <button type="button" className="view-btn" onClick={() => setAr(true)} disabled={!piece}>
                  <Icon name="ar" size={18} /><span>See it at real size</span>
                </button>
                <button type="button" className="view-btn icon-only" onClick={() => viewer.current?.reset()} aria-label="Reset the view"><Icon name="refresh" size={18} /></button>
              </div>
              <div className="view-bottom" aria-live="polite">
                {piece && <>
                  <Measure value={grams(piece.weightG)} label={`${metalName.toLowerCase()}`} />
                  <Measure value={sizeText(piece.dimensions, 1)} label="size" />
                  {piece.stoneCount > 0 && <Measure value={piece.stoneCount} label={piece.stoneCount === 1 ? stoneName.toLowerCase() : `${stoneName.toLowerCase()}s`} />}
                </>}
              </div>
            </JewelCanvas>
          </div>
          <nav className="studio-tabs" aria-label="Design controls">
            {SECTIONS.map((x) => (
              <button key={x.id} type="button" className={tab === x.id ? 'active' : ''} aria-pressed={tab === x.id} onClick={() => choose(x.id)}>
                <Icon name={x.icon} size={18} /><span>{x.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="studio-panel" ref={panelRef}>
          <Section id="idea" tab={tab} title="Your idea">
            <IdeaSection brand={brand} s={s} update={update} spec={spec} piece={piece} refFiles={refFiles} setRefFiles={setRefFiles} />
          </Section>
          <Section id="metal" tab={tab} title="Metal" note="Weight changes with the metal. Platinum is the heaviest, silver the lightest.">
            <MetalSection spec={spec} piece={piece} onPick={(id) => update({ metal: id })} />
          </Section>
          <Section id="stone" tab={tab} title="Stone">
            <StoneSection spec={spec} onPick={(id) => update({ stone: id })} />
          </Section>
          <Section id="size" tab={tab} title="Size and shape" note="Real millimetres. The weight updates as you go.">
            <SizeSection spec={spec} piece={piece} update={update} s={s} />
          </Section>
          <Section id="style" tab={tab} title="Style">
            <StyleSection brand={brand} spec={spec} s={s} update={update} visible={isDesktop || tab === 'style'} ai={ai} design={design} syncDesign={syncDesign} setDesign={setDesign} />
          </Section>
          <p className="studio-restart">Want a clean slate? <button type="button" className="link-btn" onClick={onStartOver}>Start over</button></p>
        </div>
      </div>

      <div className="studio-actions">
        <div className="studio-actions-row">
          <div className="studio-actions-sum">
            <strong>{pieceLabel(spec.pieceType)}</strong>
            <span>{metalName}{spec.stone !== 'none' ? `, ${stoneName.toLowerCase()}` : ''}{piece ? `, ${grams(piece.weightG)}` : ''}</span>
          </div>
          <button type="button" className="btn btn-primary btn-lg" onClick={onContinue} disabled={busy || !piece}>
            {busy ? <><span className="spin" /> Saving…</> : 'Continue'}
          </button>
        </div>
      </div>
      {ar && <ARModal getGlb={getGlb} onClose={() => setAr(false)} />}
    </main>
  );
}

function Section({ id, tab, title, note, children }) {
  return (
    <section className={`studio-section ${tab === id ? 'active' : ''}`} aria-labelledby={`sec-${id}`}>
      <div className="studio-section-head">
        <h2 id={`sec-${id}`}>{title}</h2>
        {note && <p className="hint">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function useMedia(q) {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q); const on = () => setM(mq.matches);
    mq.addEventListener('change', on); return () => mq.removeEventListener('change', on);
  }, [q]);
  return m;
}

/* ---------- Idea: piece, description, photos ---------- */

function IdeaSection({ brand, s, update, spec, piece, refFiles, setRefFiles }) {
  const ta = useRef(null);
  useAutoGrow(ta, s.prompt, 220);
  const fileInput = useRef(null);
  const [previews, setPreviews] = useState([]);
  useEffect(() => { const urls = refFiles.map((f) => URL.createObjectURL(f)); setPreviews(urls); return () => urls.forEach((u) => URL.revokeObjectURL(u)); }, [refFiles]);
  const list = brand === 'SCORPLING' ? [...PIECES].sort((a, b) => (a.group === 'iced' ? -1 : 0) - (b.group === 'iced' ? -1 : 0)) : PIECES;
  const ideas = IDEAS[spec.pieceType] || EXAMPLES[brand];

  return (
    <div className="stack">
      <div className="piece-picker scroll-x" role="radiogroup" aria-label="Kind of piece">
        {list.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={spec.pieceType === p.id} className="piece-pick" onClick={() => update({ pieceType: p.id })}>
            <span className="piece-pick-img"><img src={pieceImage(p.id)} alt="" width="72" height="72" loading="lazy" /></span>
            <span>{p.label}</span>
          </button>
        ))}
      </div>
      <div className="field">
        <label htmlFor="studio-prompt">Describe it in your own words</label>
        <textarea id="studio-prompt" ref={ta} className="textarea studio-prompt" rows={2} maxLength={600}
          placeholder={ideas[0]} value={s.prompt} onChange={(e) => update({ prompt: e.target.value })} />
        <span className="hint">Shape, thickness, stones, size. The 3D model updates as you type.</span>
      </div>
      <div className="chips">
        {ideas.map((t) => <button key={t} type="button" className="chip" onClick={() => update({ prompt: t })}>{t}</button>)}
      </div>
      {piece && <p className="studio-reading"><span className="hint">Reading as</span> {piece.summary}</p>}
      <div className="stack-sm">
        <span className="label">Photos of pieces you like <span className="muted">(optional)</span></span>
        <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden
          onChange={(e) => { setRefFiles([...refFiles, ...Array.from(e.target.files || [])].slice(0, 4)); e.target.value = ''; }} />
        <div className="refs">
          {previews.map((u, i) => (
            <div key={u} className="ref-thumb">
              <img src={u} alt={`Reference ${i + 1}`} />
              <button type="button" className="ref-remove" onClick={() => setRefFiles(refFiles.filter((_, j) => j !== i))} aria-label={`Remove photo ${i + 1}`}><Icon name="x" size={14} stroke={2} /></button>
            </div>
          ))}
          {refFiles.length < 4 && (
            <button type="button" className={`ref-add ${previews.length ? 'small' : ''}`} onClick={() => fileInput.current.click()}>
              <Icon name="camera" size={20} />{!previews.length && <span>Add a photo</span>}
            </button>
          )}
        </div>
        <span className="hint">Our designers see these with your request. They don't change the 3D model.</span>
      </div>
    </div>
  );
}

/* ---------- Metal ---------- */

function MetalSection({ spec, piece, onPick }) {
  return (
    <div className="option-grid" role="radiogroup" aria-label="Metal">
      {METAL_SWATCHES.map((m) => {
        const w = piece ? engine.weightG(piece.volumeMm3, m.id) : null;
        return (
          <button key={m.id} type="button" role="radio" aria-checked={spec.metal === m.id} className="option" onClick={() => onPick(m.id)}>
            <span className="option-dot" style={{ background: m.tone }} />
            <span className="option-text"><span className="option-name">{m.label}</span>{w != null && <span className="option-meta">≈ {grams(w)}</span>}</span>
            <Icon name="check" size={16} stroke={2.2} style={{ marginLeft: 'auto' }} />
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Stone ---------- */

function StoneSection({ spec, onPick }) {
  return (
    <div className="option-grid" role="radiogroup" aria-label="Stone">
      {STONE_SWATCHES.map((x) => (
        <button key={x.id} type="button" role="radio" aria-checked={spec.stone === x.id} className="option" onClick={() => onPick(x.id)}>
          <span className={`option-dot ${x.id === 'none' ? 'plain' : 'gem'}`} style={{ background: x.tone }} />
          <span className="option-text"><span className="option-name">{x.label}</span></span>
          <Icon name="check" size={16} stroke={2.2} style={{ marginLeft: 'auto' }} />
        </button>
      ))}
    </div>
  );
}

/* ---------- Size and shape ---------- */

function SizeSection({ spec, piece, update, s }) {
  const schema = useMemo(() => engine.paramSchema(spec.pieceType), [spec.pieceType]);
  const effective = piece?.params || spec.params;
  const set = (key, value) => {
    // Keep what the customer sees (including a chosen option), then apply the change on top.
    update((cur) => ({ userParams: { ...(s.variant ? effective : cur.userParams), [key]: value }, variant: 0 }));
  };
  return (
    <div className="params">
      {schema.map((f) => {
        const v = effective[f.key] ?? f.default;
        if (f.type === 'range') {
          const pct = ((Number(v) - f.min) / (f.max - f.min)) * 100;
          return (
            <div key={f.key} className="param">
              <div className="param-row"><label htmlFor={`p-${f.key}`}>{f.label}</label><output htmlFor={`p-${f.key}`}>{formatValue(f, v)}</output></div>
              <div className="param-range">
                <button type="button" className="step-btn" aria-label={`Less ${f.label.toLowerCase()}`} onClick={() => set(f.key, clamp(round(Number(v) - f.step, f.step), f.min, f.max))}><Icon name="minus" size={16} /></button>
                <input id={`p-${f.key}`} type="range" className="range" min={f.min} max={f.max} step={f.step} value={v} style={{ '--pct': `${pct}%` }}
                  onChange={(e) => set(f.key, Number(e.target.value))} />
                <button type="button" className="step-btn" aria-label={`More ${f.label.toLowerCase()}`} onClick={() => set(f.key, clamp(round(Number(v) + f.step, f.step), f.min, f.max))}><Icon name="plus" size={16} /></button>
              </div>
            </div>
          );
        }
        const opts = (f.options || []).map((o) => (typeof o === 'object' ? o : { value: o, label: o }));
        return (
          <div key={f.key} className="param">
            <div className="param-row"><span className="label" id={`l-${f.key}`}>{f.label}</span></div>
            <div className="chips" role="radiogroup" aria-labelledby={`l-${f.key}`}>
              {opts.map((o) => <button key={o.value} type="button" role="radio" aria-checked={v === o.value} className="chip" onClick={() => set(f.key, o.value)}>{optLabel(o)}</button>)}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const round = (v, step) => { const d = (String(step).split('.')[1] || '').length; return Number(v.toFixed(d)); };
function formatValue(f, v) {
  const n = Number(v);
  if (f.unit === 'IN') {
    const d = engine.ringSizeToDiameterMm?.(n);
    return d ? `Size ${n} (${d.toFixed(1)} mm inside)` : `Size ${n}`;
  }
  if (f.key === 'length' && f.unit === 'mm') return `${Math.round(n)} mm (${(n / 25.4).toFixed(n >= 300 ? 0 : 1)} in)`;
  if (f.key === 'innerDiameter') {
    const sixteenths = Math.round((n / 25.4 - 2) * 16);
    const near = Math.abs((2 + sixteenths / 16) * 25.4 - n) < 0.6 && sixteenths >= 2 && sixteenths <= 12 && sixteenths % 2 === 0;
    return `${n.toFixed(1)} mm${near ? ` (bangle size 2.${sixteenths})` : ''}`;
  }
  if (f.unit === 'mm') return `${n.toFixed(f.step < 1 ? 1 : 0)} mm`;
  if (f.unit) return `${n} ${f.unit}`;
  return String(v);
}
const optLabel = (o) => {
  const l = String(o.label ?? o.value);
  return l === String(o.value) ? l.charAt(0).toUpperCase() + l.slice(1).replace(/-/g, ' ') : l;
};

/* ---------- Style: three options + concept images ---------- */

function StyleSection({ brand, spec, s, update, visible, ai, design, syncDesign, setDesign }) {
  const toast = useToast();
  const [thumbs, setThumbs] = useState({});
  const [weights, setWeights] = useState({});
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [lightbox, setLightbox] = useState(null);
  const key = JSON.stringify([spec.pieceType, spec.metal, spec.stone, spec.params, spec.prompt]);

  useEffect(() => {
    if (!visible) return undefined;
    let cancelled = false;
    setThumbs({});
    // The 3D view keeps the main thread busy while it turns, so idle callbacks get a deadline.
    const idle = window.requestIdleCallback ? (fn) => window.requestIdleCallback(fn, { timeout: 900 }) : (fn) => setTimeout(fn, 60);
    const run = (v) => idle(() => {
      if (cancelled || v > 2) return;
      try {
        const r = engine.buildPiece({ ...spec, variant: v });
        const url = renderThumb(r.group, spec.pieceType, 240);
        r.group.traverse((o) => { o.geometry?.dispose(); });
        if (!cancelled) { setThumbs((t) => ({ ...t, [v]: url })); setWeights((w) => ({ ...w, [v]: r.weightG })); }
      } catch (e) { console.error(e); }
      run(v + 1);
    });
    const t = setTimeout(() => run(0), 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [key, visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const makeImages = async () => {
    setAiBusy(true); setAiError('');
    try {
      const d = await syncDesign();
      const r = await api.post(`/api/designs/${d.id}/images`, { count: ai?.imagesPerDesign || 3 });
      setDesign(await api.get(`/api/designs/${d.id}`));
      if (r.warning) toast('Some images could not be made this time.', 'bad');
    } catch (e) { setAiError(e.message); }
    finally { setAiBusy(false); }
  };
  const images = design?.aiImages || [];

  return (
    <div className="stack">
      <div className="stack-sm">
        <span className="label">Three takes on your description</span>
        <div className="variants" role="radiogroup" aria-label="Design options">
          {[0, 1, 2].map((v) => (
            <button key={v} type="button" role="radio" aria-checked={s.variant === v} className="variant" onClick={() => update({ variant: v })}>
              {thumbs[v] ? <img src={thumbs[v]} alt="" /> : <span className="variant-ph skeleton" />}
              <span>Option {v + 1}{weights[v] ? `, ${grams(weights[v])}` : ''}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="concepts">
        <div className="concepts-head">
          <div>
            <span className="label">Concept images</span>
            <p className="hint">Photographic ideas for the look and finish. The 3D model is what we make.</p>
          </div>
          {ai?.live && (
            <button type="button" className="btn btn-soft btn-sm" onClick={makeImages} disabled={aiBusy}>
              {aiBusy ? <><span className="spin" /> Making…</> : <><Icon name="spark" size={16} /> {images.length ? 'Make more' : 'Make images'}</>}
            </button>
          )}
        </div>
        {!ai?.live && <p className="hint">Concept images are switched off right now. Your 3D design and quote work as normal.</p>}
        {aiError && <p className="error" role="alert">{aiError}</p>}
        {(aiBusy || images.length > 0) && (
          <div className="concept-grid">
            {images.slice(-6).map((im) => <button key={im.url} type="button" className="concept" onClick={() => setLightbox(im.url)}><img src={im.url} alt="Concept image" loading="lazy" /></button>)}
            {aiBusy && Array.from({ length: ai?.imagesPerDesign || 3 }).map((_, i) => <span key={i} className="concept skeleton" />)}
          </div>
        )}
      </div>
      <Lightbox src={lightbox} onClose={() => setLightbox(null)} />
    </div>
  );
}
