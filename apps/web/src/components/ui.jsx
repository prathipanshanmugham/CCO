import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import monogram from '../monogram.png';
import wordmark from '../wordmark.png';
import scEmblem from '../assets/brand/scorpling-emblem.png';
import scWord from '../assets/brand/scorpling-wordmark.png';
import { STATUS_LABELS, STATUS_TONE } from '../lib/format.js';

export function Brand({ brand = 'CLELIA', sub }) {
  if (brand === 'SCORPLING') {
    return (
      <span className="brand brand-sc">
        <span className="sc-emblem" style={{ '--m': `url(${scEmblem})` }} aria-hidden />
        <span className="sep" aria-hidden />
        <span className="sc-word" style={{ '--m': `url(${scWord})` }} role="img" aria-label="Scorpling" />
        {sub && <span className="sub">{sub}</span>}
      </span>
    );
  }
  return (
    <span className="brand">
      <span className="mark" style={{ '--m': `url(${monogram})` }} aria-hidden />
      <span className="sep" aria-hidden />
      <span className="word" style={{ '--m': `url(${wordmark})` }} role="img" aria-label="Clelia & Co." />
      {sub && <span className="sub">{sub}</span>}
    </span>
  );
}

/** The winged scorpion on its own, in gold or ice foil (used large on Scorpling pages). */
export function ScorplingEmblem({ tone = 'gold', shine = true, className = '' }) {
  return <span className={`sc-emblem foil ${tone === 'ice' ? 'ice' : ''} ${shine ? 'shine' : ''} ${className}`} style={{ '--m': `url(${scEmblem})` }} aria-hidden />;
}
export const scorplingWordmark = scWord;

export const initials = (name = '') => name.split(/\s+/).map((p) => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();

// Line icons, 24px grid, drawn with strokes so they stay light.
const ICONS = {
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  left: <path d="m14.5 6-6 6 6 6" />,
  right: <path d="m9.5 6 6 6-6 6" />,
  down: <path d="m6 9.5 6 6 6-6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  ar: <><path d="M12 3 4 7.5v9L12 21l8-4.5v-9z" /><path d="M4 7.5 12 12l8-4.5M12 12v9" /></>,
  spark: <path d="M12 3.5c.6 3.9 2.6 5.9 6.5 6.5-3.9.6-5.9 2.6-6.5 6.5-.6-3.9-2.6-5.9-6.5-6.5 3.9-.6 5.9-2.6 6.5-6.5zM18.5 15.5c.25 1.6 1 2.35 2.5 2.5-1.5.15-2.25.9-2.5 2.5-.25-1.6-1-2.35-2.5-2.5 1.5-.15 2.25-.9 2.5-2.5z" />,
  camera: <><path d="M4 8h3l1.6-2.2h6.8L17 8h3v11H4z" /><circle cx="12" cy="13.2" r="3.4" /></>,
  image: <><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><circle cx="9" cy="10" r="1.6" /><path d="m4 17 5-4.5 4 3.5 3-2.5 4.5 3.5" /></>,
  refresh: <><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" /><path d="M19.5 4.5v4h-4" /></>,
  download: <><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" /><path d="M5 19.5h14" /></>,
  upload: <><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" /><path d="M5 19.5h14" /></>,
  phone: <path d="M7 4h3l1.5 4-2 1.3a10.5 10.5 0 0 0 5.2 5.2l1.3-2 4 1.5v3a2 2 0 0 1-2 2A15 15 0 0 1 5 6a2 2 0 0 1 2-2z" />,
  mail: <><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="m4 7 8 6 8-6" /></>,
  whatsapp: <><path d="M4.5 19.5 5.6 16A8 8 0 1 1 8.4 18.6z" /><path d="M9.2 8.8c.3 2.6 2.4 4.9 5.1 5.6l1.1-1.2 1.8.9-.5 1.6c-3.8.3-8-3.8-7.6-7.7l1.6-.5.9 1.8z" /></>,
  instagram: <><rect x="4" y="4" width="16" height="16" rx="4.5" /><circle cx="12" cy="12" r="3.6" /><circle cx="16.8" cy="7.2" r=".6" /></>,
  dashboard: <><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="4.5" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="10.5" width="7" height="9.5" rx="1.5" /></>,
  list: <path d="M8.5 7H20M8.5 12H20M8.5 17H20M4.5 7h.01M4.5 12h.01M4.5 17h.01" />,
  users: <><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6" /><path d="M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.6c1.6.5 2.7 2 3 4.4" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 3.5v2.2M12 18.3v2.2M20.5 12h-2.2M5.7 12H3.5M18 6l-1.6 1.6M7.6 16.4 6 18M18 18l-1.6-1.6M7.6 7.6 6 6" /></>,
  cpu: <><rect x="6.5" y="6.5" width="11" height="11" rx="2" /><path d="M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3" /></>,
  logout: <><path d="M14 4.5H6.5v15H14" /><path d="M10.5 12H20M16.5 8.5 20 12l-3.5 3.5" /></>,
  lock: <><rect x="5" y="10.5" width="14" height="9.5" rx="2" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></>,
  eye: <><path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M4 4l16 16" /><path d="M9.9 5.8A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.1 3.9M6.4 7.4A16.6 16.6 0 0 0 2.5 12s3.5 6.5 9.5 6.5c1.5 0 2.9-.4 4.1-1" /></>,
  warn: <><path d="M12 4 2.8 19.5h18.4z" /><path d="M12 10v4.5M12 17h.01" /></>,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 8h.01" /></>,
  trash: <><path d="M5 7h14M9.5 7V5h5v2M7 7l1 12.5h8L17 7" /></>,
  rupee: <path d="M7 5h10M7 9h10M9.5 5c3.5 0 5 1.6 5 4s-1.5 4-5 4H8l6 6" />,
  wallet: <><path d="M4 7.5h14.5a1.5 1.5 0 0 1 1.5 1.5v9.5a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 18.5z" /><path d="M4 7.5 15.5 4.5V7.5M16 14h.01" /></>,
  share: <><circle cx="17.5" cy="6" r="2.2" /><circle cx="6.5" cy="12" r="2.2" /><circle cx="17.5" cy="18" r="2.2" /><path d="m8.5 11 7-4M8.5 13l7 4" /></>,
  box: <><path d="M12 3.5 4 7.5v9l8 4 8-4v-9z" /><path d="M4 7.5l8 4 8-4M12 11.5v9" /></>,
  ruler: <><path d="M4 15.5 15.5 4l4.5 4.5L8.5 20z" /><path d="M8 11.5l1.5 1.5M10.5 9l2 2M13 6.5l1.5 1.5" /></>,
  gem: <><path d="M6.5 4.5h11l3.5 5-9 10-9-10z" /><path d="M3 9.5h18M9.5 4.5 8 9.5l4 10 4-10-1.5-5" /></>,
  palette: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3.5" /></>,
  text: <path d="M5 6.5h14M5 11h14M5 15.5h9" />,
  external: <><path d="M14 4.5h5.5V10M19.5 4.5 11 13" /><path d="M18 14v5.5H4.5V6H10" /></>,
};

export function Icon({ name, size = 20, style, stroke = 1.6 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none', ...style }}>
      {ICONS[name] || ICONS.info}
    </svg>
  );
}

export function Field({ id, label, hint, error, children }) {
  return (
    <div className="field">
      {label && <label htmlFor={id}>{label}</label>}
      {children}
      {error ? <span className="error" role="alert">{Array.isArray(error) ? error[0] : error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function StatusBadge({ status }) {
  return <span className={`badge ${STATUS_TONE[status] || ''}`}>{STATUS_LABELS[status] || status}</span>;
}

export function Modal({ title, onClose, children, wide, footer }) {
  const ref = useRef(null);
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const first = ref.current?.querySelector('input, textarea, select, button:not(.modal-close)');
    first?.focus({ preventScroll: true });
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div ref={ref} className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h3 style={{ fontSize: 22 }}>{title}</h3>
          {onClose && <button type="button" className="icon-btn sm bare modal-close" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button>}
        </div>
        {children}
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Lightbox({ src, onClose }) {
  useEffect(() => {
    if (!src) return undefined;
    const k = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [src, onClose]);
  if (!src) return null;
  return <div className="lightbox" onClick={onClose} role="dialog" aria-label="Image"><img src={src} alt="" /></div>;
}

const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((text, tone) => {
    const id = Math.random();
    setItems((l) => [...l, { id, text, tone }]);
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 3800);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">{items.map((t) => <div key={t.id} className={`toast ${t.tone || ''}`}>{t.text}</div>)}</div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

export function Empty({ icon = 'info', title, children }) {
  return <div className="empty"><Icon name={icon} size={26} /><strong style={{ color: 'var(--ink)', fontWeight: 500 }}>{title}</strong>{children}</div>;
}

export function Spinner({ label = 'Loading' }) { return <span className="spin" role="status" aria-label={label} />; }

export function ErrorBox({ error, retry }) {
  if (!error) return null;
  return <div className="banner bad" role="alert"><span><Icon name="warn" size={18} /> {error.message || String(error)}</span>{retry && <button type="button" className="btn btn-sm btn-secondary" onClick={retry}>Try again</button>}</div>;
}

const rs = (n) => `₹${Math.abs(n).toLocaleString('en-IN')}`;
export function PriceTable({ breakdown }) {
  if (!breakdown?.lines) return null;
  return (
    <table className="price">
      <tbody>
        {breakdown.lines.map((l) => <tr key={l.key}><td>{l.label}</td><td>{l.amount < 0 ? '−' : ''}{rs(l.amount)}</td></tr>)}
        <tr className="sub"><td>Subtotal</td><td>{rs(breakdown.subtotal)}</td></tr>
        <tr className="sub"><td>GST {breakdown.gstPercent}%</td><td>{rs(breakdown.gst)}</td></tr>
        <tr className="total"><td>Total</td><td>{rs(breakdown.total)}</td></tr>
      </tbody>
    </table>
  );
}

export function Timeline({ items = [], current }) {
  return (
    <div className="timeline">
      {items.map((t, i) => (
        <div key={i} className={`t ${t.status === current && i === items.length - 1 ? 'now' : ''}`}>
          <strong>{t.label || STATUS_LABELS[t.status] || t.status}</strong>
          {t.note && <span style={{ fontSize: 14.5, color: 'var(--ink-2)', display: 'block' }}>{t.note}</span>}
          <small>{new Date(t.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}{t.by && t.by !== 'customer' ? `, ${t.by}` : ''}</small>
        </div>
      ))}
    </div>
  );
}

/** Small "value + label" pair used for real measurements (grams, millimetres). */
export function Measure({ value, label }) {
  return <span className="measure"><b>{value}</b><span>{label}</span></span>;
}
