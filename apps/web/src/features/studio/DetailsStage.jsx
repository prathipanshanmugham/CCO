import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { Field, Icon } from '../../components/ui.jsx';
import { METAL_SWATCHES, STONE_SWATCHES, pieceLabel } from '../../lib/piece.js';
import { grams } from '../../lib/format.js';

const EMPTY = { customerName: '', phone: '', email: '', pincode: '', address1: '', address2: '', city: '', state: '', customerNotes: '' };

function validate(d) {
  const e = {};
  if (d.customerName.trim().length < 2) e.customerName = 'Enter your name';
  if (!/^(\+?91[\s-]?)?[6-9]\d{9}$/.test(d.phone.replace(/\s/g, ''))) e.phone = 'Enter a 10-digit mobile number';
  if (d.email && !/^\S+@\S+\.\S+$/.test(d.email.trim())) e.email = 'Check the email address';
  if (!/^[1-9]\d{5}$/.test(d.pincode)) e.pincode = 'Enter a 6-digit PIN code';
  if (d.address1.trim().length < 4) e.address1 = 'Enter your house and street';
  if (d.city.trim().length < 2) e.city = 'Enter your city';
  if (d.state.trim().length < 2) e.state = 'Enter your state';
  return e;
}

export function DetailsStage({ spec, piece, preview, content, onBack, onSend, busy }) {
  const [d, setD] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [pin, setPin] = useState(null);
  const set = (k) => (e) => { setD({ ...d, [k]: e.target.value }); if (errors[k]) setErrors({ ...errors, [k]: undefined }); };

  useEffect(() => {
    if (!/^[1-9]\d{5}$/.test(d.pincode)) { setPin(null); return undefined; }
    let dead = false;
    api.get(`/api/pincode/${d.pincode}`).then((r) => {
      if (dead) return;
      setPin(r);
      if (r.valid !== false) setD((x) => ({ ...x, city: x.city || r.city || '', state: x.state || r.state || '' }));
    }).catch(() => {});
    return () => { dead = true; };
  }, [d.pincode]);

  const submit = async (e) => {
    e.preventDefault();
    const errs = validate(d);
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.getElementById(`f-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    const body = { ...d, phone: d.phone.replace(/\s/g, ''), email: d.email.trim(), customerName: d.customerName.trim() };
    const fe = await onSend(body);
    if (fe) setErrors(fe);
  };

  const metal = METAL_SWATCHES.find((m) => m.id === spec.metal)?.label;
  const stone = STONE_SWATCHES.find((x) => x.id === spec.stone)?.label;

  return (
    <main className="studio-main details">
      <form className="details-layout" onSubmit={submit} noValidate>
        <aside className="details-summary">
          <div className="details-piece">
            {preview ? <img src={preview} alt="Your design" /> : <span className="details-ph" />}
            <div className="stack-sm">
              <h2>{pieceLabel(spec.pieceType)}</h2>
              <p className="small">{metal}{spec.stone !== 'none' ? `, ${stone?.toLowerCase()}` : ''}{piece ? `, about ${grams(piece.weightG)}` : ''}</p>
              {piece && <p className="hint">{piece.summary}</p>}
              <button type="button" className="link-btn small" onClick={onBack}>Change the design</button>
            </div>
          </div>
          <div className="details-next">
            <h3>What happens next</h3>
            <ol>
              <li>We check your design and weigh it.</li>
              <li>A manager approves an itemised price, usually within a working day.</li>
              <li>You get a link to see it and pay the advance. Nothing is charged before that.</li>
            </ol>
          </div>
        </aside>

        <div className="details-form">
          <div className="stack-sm">
            <h1 className="details-title">Where should we send your quote?</h1>
            <p className="muted">We'll message your quote on WhatsApp or email and deliver to this address.</p>
          </div>
          <fieldset className="form-grid">
            <legend className="sr-only">Contact</legend>
            <Field id="f-customerName" label="Your name" error={errors.customerName}>
              <input id="f-customerName" className={`input ${errors.customerName ? 'error' : ''}`} autoComplete="name" value={d.customerName} onChange={set('customerName')} />
            </Field>
            <Field id="f-phone" label="Mobile number" hint="We'll WhatsApp your quote here" error={errors.phone}>
              <input id="f-phone" className={`input ${errors.phone ? 'error' : ''}`} inputMode="tel" autoComplete="tel" placeholder="98765 43210" value={d.phone} onChange={set('phone')} />
            </Field>
            <div className="span-2">
              <Field id="f-email" label="Email (optional)" error={errors.email}>
                <input id="f-email" className={`input ${errors.email ? 'error' : ''}`} type="email" inputMode="email" autoComplete="email" value={d.email} onChange={set('email')} />
              </Field>
            </div>
          </fieldset>
          <fieldset className="form-grid">
            <legend className="sr-only">Delivery address</legend>
            <Field id="f-pincode" label="PIN code" error={errors.pincode} hint={pin?.valid === false ? 'We couldn’t find this PIN code. Check the digits.' : pin?.city ? `${pin.city}, ${pin.state}` : 'City and state fill in from your PIN code'}>
              <input id="f-pincode" className={`input ${errors.pincode ? 'error' : ''}`} inputMode="numeric" maxLength={6} autoComplete="postal-code" value={d.pincode}
                onChange={(e) => { setD({ ...d, pincode: e.target.value.replace(/\D/g, '') }); if (errors.pincode) setErrors({ ...errors, pincode: undefined }); }} />
            </Field>
            <Field id="f-city" label="City or district" error={errors.city}>
              <input id="f-city" className={`input ${errors.city ? 'error' : ''}`} autoComplete="address-level2" value={d.city} onChange={set('city')} />
            </Field>
            <div className="span-2">
              <Field id="f-address1" label="House and street" error={errors.address1}>
                <input id="f-address1" className={`input ${errors.address1 ? 'error' : ''}`} autoComplete="address-line1" value={d.address1} onChange={set('address1')} />
              </Field>
            </div>
            <Field id="f-address2" label="Area or landmark (optional)">
              <input id="f-address2" className="input" autoComplete="address-line2" value={d.address2} onChange={set('address2')} />
            </Field>
            <Field id="f-state" label="State" error={errors.state}>
              <input id="f-state" className={`input ${errors.state ? 'error' : ''}`} autoComplete="address-level1" value={d.state} onChange={set('state')} />
            </Field>
            <div className="span-2">
              <Field id="f-customerNotes" label="Anything else? (optional)" hint="The occasion, a date you need it by, engraving text, your ring size if you know it.">
                <textarea id="f-customerNotes" className="textarea" rows={3} maxLength={600} value={d.customerNotes} onChange={set('customerNotes')} />
              </Field>
            </div>
          </fieldset>
          <p className="hint">{content?.termsNote}</p>
          {__PREVIEW__ && <p className="banner preview-note"><span><Icon name="info" size={18} /> Preview: requests stay in this browser. Nothing is sent to the studio.</span></p>}
        </div>

        <div className="studio-actions">
          <div className="studio-actions-row">
            <button type="button" className="btn btn-ghost" onClick={onBack}><Icon name="left" size={18} /> Design</button>
            <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>{busy ? <><span className="spin" /> Sending…</> : 'Send my request'}</button>
          </div>
        </div>
      </form>
    </main>
  );
}
