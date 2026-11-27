import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/ui.jsx';
import { waLink } from '../../lib/content.js';

export function DoneStage({ brand, result, preview, content, onNew }) {
  const [copied, setCopied] = useState(false);
  const path = result ? `/track/${result.ref}?t=${result.token}` : '/track';
  const url = `${window.location.origin}${path}`;
  const shareText = `My ${brand === 'SCORPLING' ? 'Scorpling' : 'Clelia & Co.'} design request ${result?.ref}: ${url}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2400); } catch { /* clipboard blocked */ }
  };
  const studioWa = waLink(content?.whatsapp, `Hello, my request reference is ${result?.ref}.`);

  return (
    <main className="studio-main done">
      <div className="done-card">
        {preview && <img className="done-img" src={preview} alt="Your design" />}
        <h1>Your request is with us</h1>
        <p className="muted">Keep this reference. You'll need it if you call or message us.</p>
        <div className="done-ref ref">{result?.ref}</div>
        <p>We'll prepare an itemised quote and message you. Usually within one working day.</p>
        <div className="done-actions">
          <Link className="btn btn-primary btn-lg" to={path}>See my request</Link>
          {!__PREVIEW__ && <button type="button" className="btn btn-secondary" onClick={copy}><Icon name={copied ? 'check' : 'share'} size={18} /> {copied ? 'Link copied' : 'Copy the link'}</button>}
          {!__PREVIEW__ && <a className="btn btn-secondary" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={18} /> Save to WhatsApp</a>}
        </div>
        {__PREVIEW__ && <p className="hint">On the live site the customer can also copy this link or save it to WhatsApp.</p>}
        {studioWa && <p className="hint">Questions now? <a href={studioWa} target="_blank" rel="noreferrer">Message the studio on WhatsApp</a>.</p>}
        <div className="done-more">
          <button type="button" className="btn btn-ghost" onClick={onNew}>Design another piece</button>
          <Link className="btn btn-ghost" to={brand === 'SCORPLING' ? '/scorpling' : '/'}>Back to the website</Link>
        </div>
      </div>
    </main>
  );
}
