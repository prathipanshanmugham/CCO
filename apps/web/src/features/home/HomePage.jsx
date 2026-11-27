import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SiteHeader } from '../../components/site/SiteHeader.jsx';
import { SiteFooter } from '../../components/site/SiteFooter.jsx';
import { Icon, Measure, ScorplingEmblem } from '../../components/ui.jsx';
import { useContent } from '../../lib/content.js';
import { EXAMPLES, METAL_SWATCHES, PIECES, pieceImage, studioHref, BRAND_DEFAULTS, sizeText } from '../../lib/piece.js';
import { grams } from '../../lib/format.js';
import { useAutoGrow } from '../../lib/useAutoGrow.js';
import { useScrollFx, prefersReducedMotion, countTo } from '../../lib/useScrollFx.js';
import { estimateFor } from '../../lib/estimate.js';

const HeroJewel = lazy(() => import('./LiveJewel.jsx').then((m) => ({ default: m.HeroJewel })));
const ProcessJewel = lazy(() => import('./LiveJewel.jsx').then((m) => ({ default: m.ProcessJewel })));

const HERO_METALS = {
  CLELIA: ['gold-18k', 'rose-gold-18k', 'white-gold-18k', 'platinum-950', 'silver-925', 'gold-22k'],
  SCORPLING: ['white-gold-18k', 'gold-18k', 'gold-22k', 'platinum-950', 'silver-925', 'rose-gold-18k'],
};
const rupee = (n) => '₹' + Math.round(n).toLocaleString('en-IN');

export default function HomePage({ brand = 'CLELIA' }) {
  const { content, payments, ready } = useContent();
  const [sentence, setSentence] = useState('');
  const [demo, setDemo] = useState(EXAMPLES[brand][0]);
  const [metalPick, setMetalPick] = useState(null);
  const [built, setBuilt] = useState(null);
  const sc = brand === 'SCORPLING';

  useEffect(() => {
    document.documentElement.dataset.brand = sc ? 'scorpling' : '';
    document.title = sc ? 'Scorpling | Iced-out jewellery, designed by you' : 'Clelia & Co. | Design your own jewellery';
    return () => { document.documentElement.dataset.brand = ''; };
  }, [sc]);
  useScrollFx([brand, ready]);

  const prompt = sentence.trim() ? sentence : demo;
  const choice = useMemo(() => (metalPick ? { metal: metalPick } : {}), [metalPick]);
  const est = useMemo(() => (content.showEstimate !== false ? estimateFor(content.pricing, built?.spec, built?.result, brand) : null), [content, built, brand]);

  return (
    <div className={`site ${sc ? 'site-scorpling' : ''}`}>
      <SiteHeader brand={brand} />
      <main>
        <Hero brand={brand} content={content} sentence={sentence} setSentence={setSentence} setDemo={setDemo} prompt={prompt}
          choice={choice} metalPick={metalPick} setMetalPick={setMetalPick} built={built} setBuilt={setBuilt} est={est} />
        {sc && <Marquee />}
        <Promises payments={payments} />
        <Process brand={brand} content={content} prompt={prompt} choice={choice} />
        <Pieces brand={brand} />
        <Estimate content={content} est={est} built={built} />
        <Houses brand={brand} />
        <Questions content={content} />
        <Closing brand={brand} />
      </main>
      <SiteFooter brand={brand} content={content} />
    </div>
  );
}

/* ---------------- Hero: type a sentence, the jewel reshapes ---------------- */

function Hero({ brand, content, sentence, setSentence, setDemo, prompt, choice, metalPick, setMetalPick, built, setBuilt, est }) {
  const navigate = useNavigate();
  const [placeholder, setPlaceholder] = useState(EXAMPLES[brand][0]);
  const demoOn = useRef(!prefersReducedMotion());
  const field = useRef(null);
  useAutoGrow(field, sentence);
  const examples = EXAMPLES[brand];
  const sc = brand === 'SCORPLING';

  // One orchestrated moment: the placeholder types three ideas and the jewel follows. Stops as soon as the visitor acts.
  useEffect(() => {
    if (!demoOn.current) return undefined;
    let cancelled = false; const timers = [];
    const wait = (ms) => new Promise((r) => timers.push(setTimeout(r, ms)));
    (async () => {
      await wait(1800);
      for (let n = 1; n < 3 && !cancelled; n++) {
        const prev = examples[n - 1];
        for (let i = prev.length; i >= 0 && !cancelled && demoOn.current; i--) { setPlaceholder(prev.slice(0, i)); await wait(12); }
        const next = examples[n];
        for (let i = 1; i <= next.length && !cancelled && demoOn.current; i++) { setPlaceholder(next.slice(0, i)); await wait(34); }
        if (cancelled || !demoOn.current) return;
        setDemo(next);
        await wait(3600);
      }
    })();
    return () => { cancelled = true; timers.forEach(clearTimeout); };
  }, [brand]); // eslint-disable-line react-hooks/exhaustive-deps

  const stopDemo = () => { demoOn.current = false; };
  const pickExample = (t) => { stopDemo(); setSentence(t); field.current?.focus({ preventScroll: true }); };
  const go = (e) => {
    e?.preventDefault();
    const spec = built?.spec || {};
    navigate(studioHref(brand, { prompt: prompt.trim(), pieceType: spec.pieceType, metal: spec.metal, stone: spec.stone }));
  };

  const r = built?.result;
  const metal = metalPick || built?.spec?.metal || BRAND_DEFAULTS[brand].metal;
  const metals = HERO_METALS[brand].map((id) => METAL_SWATCHES.find((m) => m.id === id));
  const poster = pieceImage(sc ? 'hero-scorpling' : 'hero-clelia');
  const title = sc ? content.scorplingTitle : content.heroTitle;
  const intro = sc ? content.scorplingIntro : content.heroIntro;

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="wrap hero-grid">
        <div className="hero-copy">
          {sc && (
            <div className="hero-mark" data-fx="scale">
              <ScorplingEmblem tone="gold" />
              <Sparkles />
            </div>
          )}
          <h1 id="hero-title" className="display" data-fx="mask"><span className={sc ? 'foil-text' : undefined}>{title}</span></h1>
          <p className="lede hero-lede" data-fx="rise" style={{ '--i': 2 }}>{intro}</p>
          <form className="prompt-bar" onSubmit={go} data-fx="rise" style={{ '--i': 1 }}>
            <label htmlFor="hero-prompt" className="sr-only">Describe your piece</label>
            <textarea id="hero-prompt" ref={field} rows={1} value={sentence} placeholder={placeholder} maxLength={600} enterKeyHint="go"
              onFocus={stopDemo}
              onChange={(e) => { stopDemo(); setSentence(e.target.value); }}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) go(e); }} />
            <button className="btn btn-primary" type="submit">Design it</button>
          </form>
          <div className="hero-try" data-fx="fade" style={{ '--i': 3 }}>
            <span className="hint">Try</span>
            <div className="scroll-x hero-chips">
              {examples.slice(0, 4).map((t) => <button key={t} type="button" className="chip" onClick={() => pickExample(t)}>{t}</button>)}
            </div>
          </div>
        </div>

        <div className="hero-visual" data-fx="fade">
          <div className="hero-stage-wrap">
            {sc && <ScorplingEmblem tone="ice" shine={false} className="hero-watermark" />}
            <Suspense fallback={<div className="stage showcase hero-canvas"><img className="stage-poster" src={poster} alt="" /></div>}>
              <HeroJewel prompt={prompt} choice={choice} brand={brand} poster={poster}
                onBuilt={(result, spec) => setBuilt({ result, spec })} />
            </Suspense>
            <div className="hero-readout" aria-live="polite">
              {r && <>
                <Measure value={grams(r.weightG)} label="metal" />
                <Measure value={sizeText(r.dimensions)} label="size" />
                {est && <Measure value={rupee(est.total)} label="estimate" />}
              </>}
            </div>
          </div>
          <div className="hero-metals" role="radiogroup" aria-label="Metal">
            {metals.map((m) => (
              <button key={m.id} type="button" role="radio" aria-checked={metal === m.id} className="swatch" title={m.label}
                onClick={() => { stopDemo(); setMetalPick(m.id); }}>
                <span className="swatch-dot" style={{ background: m.tone }} />
                <span className="swatch-name">{m.label}</span>
              </button>
            ))}
          </div>
          <p className="hero-caption">{r?.summary || ' '}</p>
        </div>
      </div>
    </section>
  );
}

function Sparkles() {
  // A few fixed glints around the crest, each twinkling on its own beat.
  const dots = [[8, 22, 16, 0], [86, 14, 12, 0.9], [72, 64, 18, 1.7], [20, 74, 10, 2.4], [52, 6, 9, 3.1]];
  return <span className="sparkles" aria-hidden>{dots.map(([x, y, s, d], i) => <i key={i} className="sparkle" style={{ '--x': `${x}%`, '--y': `${y}%`, '--s': `${s}px`, '--d': `${d}s` }} />)}</span>;
}

/* ---------------- Scorpling ticker ---------------- */

const TICKER = ['Cuban links', 'Grillz', 'Iced pendants', 'Tennis bracelets', 'Pavé rings', 'Moissanite', 'Lab diamonds', '18K gold', 'White gold', 'Platinum', 'Made to order'];

function Marquee() {
  const track = useRef(null);
  const box = useRef(null);
  useEffect(() => {
    const el = track.current; if (!el) return undefined;
    if (prefersReducedMotion()) return undefined;
    let x = 0; let raf = 0; let lastT = performance.now(); let lastY = window.scrollY; let boost = 0; let on = true;
    const half = () => el.scrollWidth / 2;
    const loop = (t) => {
      const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
      const y = window.scrollY; boost = boost * Math.pow(0.02, dt) + Math.abs(y - lastY) * 0.9; lastY = y;
      x -= (60 + Math.min(boost, 900)) * dt;
      const w = half(); if (w && -x >= w) x += w;
      el.style.transform = `translate3d(${x}px,0,0)`;
      if (on) raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) { lastT = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); } });
    io.observe(box.current);
    return () => { on = false; cancelAnimationFrame(raf); io.disconnect(); };
  }, []);
  const items = [...TICKER, ...TICKER];
  return (
    <div className="marquee" ref={box} aria-label={TICKER.join(', ')} role="img">
      <div className="marquee-track" ref={track} aria-hidden>
        {items.map((t, i) => (
          <span key={i} className="marquee-item">{t}<svg viewBox="0 0 12 12"><path d="M6 0 12 6 6 12 0 6z" /></svg></span>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Promises: what a customer can rely on ---------------- */

function Promises({ payments }) {
  const items = [
    { icon: 'wallet', title: 'Pay only after you approve', text: 'Nothing is charged until you accept an itemised quote.' },
    { icon: 'users', title: 'Every price checked twice', text: 'Priced by our team, approved by a manager.' },
    payments
      ? { icon: 'lock', title: 'Secure payment', text: 'UPI, cards and net banking through Razorpay.' }
      : { icon: 'ruler', title: 'Real millimetres', text: 'The 3D model is what we make, at the size shown.' },
    { icon: 'box', title: 'Follow every stage', text: 'Track your piece from design to delivery.' },
  ];
  return (
    <section className="promises" aria-label="Our promises">
      <ul className="wrap promises-grid">
        {items.map((p, i) => (
          <li key={p.title} className="promise" data-fx="rise" style={{ '--i': i }}>
            <span className="promise-icon"><Icon name={p.icon} size={20} /></span>
            <span><strong>{p.title}</strong><span>{p.text}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------------- Process: scroll through the making of the same piece ---------------- */

function Process({ brand, content, prompt, choice }) {
  const [stage, setStage] = useState('design');
  const [swap, setSwap] = useState(false);
  const stepRefs = useRef([]);
  const steps = [
    { id: 'design', n: 1, short: 'Design', title: 'You shape it in 3D', text: 'Describe it, choose the metal and stone, and set the size. The model is built in real millimetres, and on your phone you can place it on the table in front of you.' },
    { id: 'resin', n: 2, short: 'Print', title: 'We print it in resin', text: 'Once you accept your quote, your exact model is 3D-printed in castable resin, every prong and setting included.' },
    { id: 'cast', n: 3, short: 'Cast', title: 'We cast it in metal', text: 'The resin burns away inside the mould and your chosen gold, platinum or silver takes its exact shape.' },
    { id: 'finish', n: 4, short: 'Finish', title: 'We set, polish and deliver', text: `Stones are set by hand, then the piece is polished, checked and sent to you, usually ${content.leadTimeDays || '14–21'} days after your advance.` },
  ];
  const index = steps.findIndex((s) => s.id === stage);

  // The step crossing a line just below the pinned piece sets the stage (on phones the piece covers the top half).
  const [band, setBand] = useState(() => (typeof window !== 'undefined' && window.innerWidth < 980 ? '-64% 0px -20% 0px' : '-46% 0px -44% 0px'));
  useEffect(() => {
    const on = () => setBand(window.innerWidth < 980 ? '-64% 0px -20% 0px' : '-46% 0px -44% 0px');
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver((entries) => {
      const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (hit) setStage(hit.target.dataset.stage);
    }, { rootMargin: band, threshold: [0, 0.01] });
    stepRefs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [band]);
  useEffect(() => { setSwap(true); const t = setTimeout(() => setSwap(false), 480); return () => clearTimeout(t); }, [stage]);

  const goTo = (i) => stepRefs.current[i]?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
  const poster = pieceImage(brand === 'SCORPLING' ? 'hero-scorpling' : 'hero-clelia');

  return (
    <section id="how" className="process" aria-labelledby="how-title">
      <div className="wrap">
        <div className="section-head">
          <h2 id="how-title" data-fx="mask">From your sentence to your hand</h2>
          <p className="lede" data-fx="rise" style={{ '--i': 1 }}>Scroll to follow the piece at the top of this page through each stage of making.</p>
        </div>
        <div className="process-story">
          <div className="process-sticky">
            <div className={`process-stage-wrap ${swap ? 'swap' : ''}`}>
              <Suspense fallback={<div className="stage showcase process-canvas"><img className="stage-poster" src={poster} alt="" /></div>}>
                <ProcessJewel prompt={prompt} choice={choice} brand={brand} stage={stage} poster={poster} />
              </Suspense>
              <span className="process-label">{steps[index].n} of 4, {steps[index].short.toLowerCase()}</span>
            </div>
            <div className="process-progress" role="tablist" aria-label="Making stage">
              {steps.map((s, i) => (
                <button key={s.id} type="button" role="tab" aria-selected={i === index} className={i <= index ? 'done' : ''} onClick={() => goTo(i)}>
                  <span className="bar" /><span className="lbl">{s.short}</span>
                </button>
              ))}
            </div>
          </div>
          <ol className="process-steps">
            {steps.map((s, i) => (
              <li key={s.id} ref={(el) => { stepRefs.current[i] = el; }} data-stage={s.id} className={`process-step ${i === index ? 'active' : ''}`}>
                <span className="process-n">{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Pieces ---------------- */

function Pieces({ brand }) {
  const list = brand === 'SCORPLING' ? [...PIECES].sort((a, b) => (a.group === 'iced' ? -1 : 0) - (b.group === 'iced' ? -1 : 0)) : PIECES;
  return (
    <section id="pieces" className="pieces" aria-labelledby="pieces-title">
      <div className="wrap">
        <div className="section-head">
          <h2 id="pieces-title" data-fx="mask">Start from a piece</h2>
          <p className="lede" data-fx="rise" style={{ '--i': 1 }}>Pick one, then describe it your way. You can change everything in the studio.</p>
        </div>
      </div>
      <div className="pieces-rail-wrap">
        <ul className="pieces-rail scroll-x">
          {list.map((p, i) => (
            <li key={p.id} data-fx="rise" style={{ '--i': i % 5 }}>
              <Link className="piece-tile" to={studioHref(p.group === 'iced' ? 'SCORPLING' : brand, { pieceType: p.id })}>
                <span className="piece-img"><img src={pieceImage(p.id)} alt="" loading="lazy" width="320" height="320" /></span>
                <span className="piece-name">{p.label}</span>
                <span className="piece-note">{p.note}</span>
                {p.group === 'iced' && brand !== 'SCORPLING' && <span className="piece-house">Scorpling</span>}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------------- Estimate: the price, line by line, for the piece on screen ---------------- */

function Estimate({ content, est, built }) {
  const totalRef = useRef(null);
  const shown = useRef(0);
  const box = useRef(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = box.current; if (!el || !('IntersectionObserver' in window)) { setSeen(true); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!est || !seen) return;
    countTo(totalRef.current, shown.current, est.total, shown.current ? 600 : 1300);
    shown.current = est.total;
  }, [est?.total, seen]); // eslint-disable-line react-hooks/exhaustive-deps

  const advance = content.advancePercent ?? 50;
  const name = built?.result?.summary;

  return (
    <section id="pricing" className="pricing" aria-labelledby="pricing-title">
      <div className="wrap pricing-grid">
        <div className="pricing-copy">
          <h2 id="pricing-title" data-fx="mask">An honest price, line by line</h2>
          <p className="lede" data-fx="rise" style={{ '--i': 1 }}>
            {est ? 'This is what the piece at the top of the page would cost at our current rates. Change the sentence or the metal and it updates.' : 'Every quote is itemised: metal by weight at the day’s rate, wastage, making, stones, design, printing and casting, and GST.'}
          </p>
          <ul className="pricing-points" data-fx="rise" style={{ '--i': 2 }}>
            <li><Icon name="check" size={18} /> Every quote is approved by a manager before you see it.</li>
            <li><Icon name="check" size={18} /> Nothing is charged until you accept it.</li>
            <li><Icon name="check" size={18} /> To start making you pay {advance}%; the balance when your piece is ready.</li>
          </ul>
        </div>
        <div data-fx="rise">{/* reveal on a wrapper: React rewrites the docket's own class */}
        <div className={`docket ${seen ? 'seen' : ''}`} ref={box}>
          {est ? (
            <>
              <div className="docket-head">
                <span>Estimate</span>
                <span className="docket-piece">{name || 'Your piece'}</span>
              </div>
              <table className="docket-lines">
                <tbody>
                  {est.lines.map((l, i) => (
                    <tr key={l.key} style={{ '--i': i }}><td>{l.label}</td><td>{l.amount < 0 ? '−' : ''}{rupee(Math.abs(l.amount))}</td></tr>
                  ))}
                  <tr className="sub" style={{ '--i': est.lines.length }}><td>Subtotal</td><td>{rupee(est.subtotal)}</td></tr>
                  <tr className="sub" style={{ '--i': est.lines.length + 1 }}><td>GST {est.gstPercent}%</td><td>{rupee(est.gst)}</td></tr>
                </tbody>
              </table>
              <div className="docket-total"><span>Estimated total</span><strong ref={totalRef}>{rupee(est.total)}</strong></div>
              <p className="hint">An estimate, not a quote. Your quote is worked out by our team at the day’s metal rate.</p>
            </>
          ) : (
            <dl className="receipt">
              {[['Metal', 'The weight of your 3D model at the day’s rate'], ['Wastage', 'Metal lost in casting and finishing'], ['Making', 'Setting, polishing and finishing by hand'], ['Stones', 'By type, size and count'], ['Design', 'Refining your model for strength and comfort'], ['Printing and casting', 'The resin print and the casting itself'], [`GST ${content.gstPercent ?? 3}%`, 'On the total, as required by law']].map(([k, v]) => <div key={k} className="receipt-row"><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
          )}
        </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Two houses ---------------- */

function Houses({ brand }) {
  const sc = brand === 'SCORPLING';
  const clelia = (
    <Link to={sc ? '/' : '/studio'} className="house house-clelia" key="c" data-fx={sc ? 'right' : 'left'}>
      <div className="house-art"><img src={pieceImage('ring')} alt="" loading="lazy" /><img src={pieceImage('pendant')} alt="" loading="lazy" /></div>
      <div className="house-text">
        <h3>Clelia &amp; Co.</h3>
        <p>Fine jewellery in gold, platinum and silver. Rings, pendants, earrings, bangles and nose pins, shaped by you.</p>
        <span className="btn btn-secondary">{sc ? 'Visit Clelia & Co.' : 'Design with Clelia & Co.'}</span>
      </div>
    </Link>
  );
  const scorpling = (
    <Link to={sc ? '/scorpling/studio' : '/scorpling'} className="house house-scorpling" key="s" data-fx={sc ? 'left' : 'right'}>
      <div className="house-art"><ScorplingEmblem tone="gold" className="house-emblem" /></div>
      <div className="house-text">
        <h3 className="house-sc-title">Scorpling</h3>
        <p>Iced-out pieces: cuban chains, grillz and pavé rings, set heavy with stones you choose.</p>
        <span className="btn btn-secondary">{sc ? 'Design a Scorpling piece' : 'Visit Scorpling'}</span>
      </div>
    </Link>
  );
  return (
    <section className="houses" aria-label="Our two houses">
      <div className="wrap houses-grid">{sc ? [scorpling, clelia] : [clelia, scorpling]}</div>
    </section>
  );
}

/* ---------------- Questions ---------------- */

function Questions({ content }) {
  const faq = (content.faq || []).filter((f) => f.q && f.a);
  if (!faq.length) return null;
  return (
    <section id="questions" className="questions" aria-labelledby="q-title">
      <div className="wrap questions-grid">
        <h2 id="q-title" data-fx="mask">Questions</h2>
        <div className="faq">
          {faq.map((f, i) => (
            <details key={i} className="faq-item" data-fx="rise" style={{ '--i': i }}>
              <summary><span>{f.q}</span><Icon name="plus" size={20} /></summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Closing prompt ---------------- */

function Closing({ brand }) {
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const ref = useRef(null);
  useAutoGrow(ref, text);
  const go = (e) => { e.preventDefault(); navigate(studioHref(brand, { prompt: text.trim() })); };
  return (
    <section className="closing" aria-labelledby="closing-title">
      <div className="wrap closing-inner" data-fx="scale">
        {brand === 'SCORPLING' && <ScorplingEmblem tone="gold" className="closing-emblem" />}
        <h2 id="closing-title">Start with one sentence.</h2>
        <form className="prompt-bar" onSubmit={go}>
          <label htmlFor="closing-prompt" className="sr-only">Describe your piece</label>
          <textarea id="closing-prompt" ref={ref} rows={1} value={text} maxLength={600} enterKeyHint="go" placeholder={EXAMPLES[brand][3] || EXAMPLES[brand][0]}
            onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) go(e); }} />
          <button className="btn btn-primary" type="submit">Design it</button>
        </form>
        <p className="hint">Already sent a request? <Link to="/track">Track it here</Link>.</p>
      </div>
    </section>
  );
}
