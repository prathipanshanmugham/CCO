import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/useApi.js';
import { useContent } from '../../lib/content.js';
import { Icon, PriceTable, StatusBadge, Timeline, ErrorBox, Modal, Lightbox, Field, useToast } from '../../components/ui.jsx';
import { ARModal } from '../../components/ARViewer.jsx';
import { SiteHeader } from '../../components/site/SiteHeader.jsx';
import { SiteFooter } from '../../components/site/SiteFooter.jsx';
import { inr, date, grams, metalLabel, title } from '../../lib/format.js';

function Shell({ brand = 'CLELIA', children }) {
  const { content } = useContent();
  return (
    <div className="site">
      <SiteHeader brand={brand} />
      <main className="track-main">{children}</main>
      <SiteFooter brand={brand} content={content} />
    </div>
  );
}

export function TrackLookup() {
  const [ref, setRef] = useState(''); const [phone, setPhone] = useState('');
  const [err, setErr] = useState({});
  const navigate = useNavigate();
  useEffect(() => { document.title = 'Track a request · Clelia & Co.'; }, []);
  const submit = (e) => {
    e.preventDefault();
    const r = ref.trim().toUpperCase(); const p = phone.replace(/\D/g, '').slice(-10);
    const x = {};
    if (!/^[A-Z]{3}-\d{4}-\d{3,}$/.test(r)) x.ref = 'Enter the reference from your confirmation, like CLC-2611-0123';
    if (p.length !== 10) x.phone = 'Enter the 10-digit mobile number you used';
    setErr(x);
    if (!Object.keys(x).length) navigate(`/track/${r}?phone=${p}`);
  };
  return (
    <Shell>
      <div className="wrap track-lookup">
        <div className="stack-sm">
          <h1>Track a request</h1>
          <p className="lede">See your quote, accept it and pay, and follow your piece through making.</p>
        </div>
        <form className="panel stack" onSubmit={submit} noValidate>
          <Field id="ref" label="Reference" error={err.ref}>
            <input id="ref" className={`input ref ${err.ref ? 'error' : ''}`} autoCapitalize="characters" placeholder="CLC-2611-0123" value={ref} onChange={(e) => setRef(e.target.value)} />
          </Field>
          <Field id="ph" label="Mobile number you used" error={err.phone}>
            <input id="ph" className={`input ${err.phone ? 'error' : ''}`} inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <button className="btn btn-primary btn-block btn-lg">Show my request</button>
          <p className="hint">The link we sent you opens your request directly.</p>
        </form>
      </div>
    </Shell>
  );
}

let rzpLoading;
const loadRazorpay = () => (rzpLoading ||= new Promise((resolve, reject) => {
  if (window.Razorpay) { resolve(); return; }
  const s = document.createElement('script');
  s.src = 'https://checkout.razorpay.com/v1/checkout.js';
  s.onload = resolve;
  s.onerror = () => { rzpLoading = null; reject(new Error('The payment window could not load. Check your connection and try again.')); };
  document.body.appendChild(s);
}));

export default function TrackPage() {
  const { ref } = useParams();
  const [sp] = useSearchParams();
  const toast = useToast();
  const { content } = useContent();
  const auth = sp.get('t') ? `t=${encodeURIComponent(sp.get('t'))}` : `phone=${encodeURIComponent(sp.get('phone') || '')}`;
  const { data: q, error, loading, reload, setData } = useApi(() => api.get(`/api/track/${ref}?${auth}`), [ref, auth]);
  const [confirm, setConfirm] = useState(false);
  const [why, setWhy] = useState('');
  const [paying, setPaying] = useState(false);
  const [ar, setAr] = useState(false);
  const [lightbox, setLightbox] = useState(null);

  useEffect(() => {
    document.documentElement.dataset.brand = q?.brand === 'SCORPLING' ? 'scorpling' : '';
    document.title = `${ref} · Your request`;
    return () => { document.documentElement.dataset.brand = ''; };
  }, [q?.brand, ref]);

  const act = async (action, body) => {
    try { setData(await api.post(`/api/track/${ref}/${action}?${auth}`, body)); setConfirm(false); }
    catch (e) { toast(e.message, 'bad'); }
  };

  const pay = async (kind) => {
    setPaying(true);
    try {
      await loadRazorpay();
      const order = await api.post(`/api/track/${ref}/pay?${auth}`, { kind });
      await new Promise((resolve) => {
        const rzp = new window.Razorpay({
          key: order.keyId, amount: order.amount, currency: order.currency, order_id: order.orderId,
          name: q.brand === 'SCORPLING' ? 'Scorpling' : 'Clelia & Co.', description: order.description, prefill: order.prefill,
          theme: { color: q.brand === 'SCORPLING' ? '#1f4fd1' : '#660033' },
          handler: async (resp) => {
            try { setData(await api.post(`/api/track/${ref}/pay/verify?${auth}`, resp)); toast('Payment received. Thank you.'); }
            catch (e) { toast(e.message, 'bad'); }
            resolve();
          },
          modal: { ondismiss: resolve },
        });
        rzp.on('payment.failed', (r) => toast(r.error?.description || 'The payment did not go through.', 'bad'));
        rzp.open();
      });
    } catch (e) { toast(e.message, 'bad'); }
    finally { setPaying(false); }
  };

  if (loading) return <Shell><div className="center-screen"><span className="spin" role="status" aria-label="Loading" /></div></Shell>;
  if (error) {
    return (
      <Shell>
        <div className="wrap track-lookup">
          <h1>We couldn’t open that request</h1>
          <ErrorBox error={error} retry={reload} />
          <Link className="btn btn-secondary" to="/track">Try another reference</Link>
        </div>
      </Shell>
    );
  }

  const d = q.design; const money = q.pay;
  const canAccept = q.status === 'QUOTED';
  const glb = d?.modelFiles?.find((f) => f.ext === '.glb')?.url;
  const expired = q.validUntil && new Date(q.validUntil) < new Date() && q.status === 'QUOTED';
  const brandName = q.brand === 'SCORPLING' ? 'Scorpling' : 'Clelia & Co.';

  return (
    <Shell brand={q.brand}>
      <div className="wrap track">
        <div className="track-head">
          <div className="stack-sm">
            <p className="muted small">Your request with {brandName}</p>
            <h1 className="ref track-ref">{q.ref}</h1>
          </div>
          <StatusBadge status={q.status} />
        </div>

        {__PREVIEW__ && q.status === 'NEW' && (
          <div className="banner preview-note">
            <span><Icon name="info" size={18} /> Preview: on the live site our team prices this and a manager approves it, then the customer gets a WhatsApp message.</span>
            <button type="button" className="btn btn-primary btn-sm" onClick={async () => { try { setData(await api.post(`/api/preview/quote/${ref}?${auth}`)); } catch (e) { toast(e.message, 'bad'); } }}>Show the quote</button>
          </div>
        )}
        {q.status === 'QUOTED' && !expired && <div className="banner info"><span><Icon name="info" size={18} /> Your quote is ready{q.validUntil ? ` and holds until ${date(q.validUntil)}` : ''}. Accept it to start making your piece.</span></div>}
        {expired && <div className="banner warn"><span><Icon name="warn" size={18} /> This quote has passed its date. Metal rates change daily, so message us and we’ll refresh it.</span></div>}
        {['ACCEPTED', 'IN_PRODUCTION'].includes(q.status) && money?.due > 0 && money?.paid > 0 && <div className="banner info"><span>Advance received. The balance of {inr(money.due)} is due when your piece is ready.</span></div>}
        {q.status === 'READY' && money?.due > 0 && <div className="banner ok"><span><Icon name="check" size={18} /> Your piece is ready. Pay the balance of {inr(money.due)} and we’ll send it.</span></div>}
        {q.status === 'DECLINED' && <div className="banner bad"><span>{q.declineReason || 'This request was closed.'}</span></div>}

        <div className="track-grid">
          <div className="stack">
            <section className="panel track-piece" aria-label="Your design">
              {d?.previewPath && <button type="button" className="track-preview" onClick={() => setLightbox(d.previewPath)} aria-label="Enlarge the picture"><img src={d.previewPath} alt="Your design" /></button>}
              <div className="stack-sm">
                <h2>{title(d?.pieceType)}, {metalLabel(d?.metal)}</h2>
                <p className="muted">{d?.summary}</p>
                <p className="small">About {grams(q.priceBreakdown?.weightG ?? d?.weightG)} of metal{d?.stone && d.stone !== 'none' ? `, ${title(d.stone).toLowerCase()}` : ''}</p>
                {d?.prompt && <p className="track-prompt">“{d.prompt}”</p>}
                {glb && <div><button type="button" className="btn btn-secondary btn-sm" onClick={() => setAr(true)}><Icon name="ar" size={17} /> See it at real size</button></div>}
              </div>
              {d?.aiImages?.length > 0 && (
                <div className="track-concepts">
                  {d.aiImages.slice(-3).map((im) => <button key={im.url} type="button" onClick={() => setLightbox(im.url)} aria-label="Enlarge concept image"><img src={im.url} alt="" /></button>)}
                </div>
              )}
            </section>

            {q.priceBreakdown ? (
              <section className="panel stack" aria-labelledby="quote-title">
                <div className="row between"><h2 id="quote-title">Your quote</h2>{q.approvalNote && <span className="hint">“{q.approvalNote}”</span>}</div>
                <PriceTable breakdown={q.priceBreakdown} />
                {money && (
                  <div className="track-paid">
                    <div className="row between"><span>Paid so far</span><strong>{inr(money.paid)}</strong></div>
                    <div className="row between"><span>Balance</span><strong>{inr(money.due)}</strong></div>
                    {q.payments?.map((p, i) => <div key={i} className="hint">{title(p.kind)}: {inr(p.amount)} on {date(p.paidAt)}{p.method ? ` by ${p.method}` : ''}</div>)}
                  </div>
                )}
                <div className="track-actions">
                  {canAccept && !expired && (money ? (
                    <>
                      <button type="button" className="btn btn-primary btn-lg" onClick={() => pay('ADVANCE')} disabled={paying}>{paying ? <span className="spin" /> : <Icon name="wallet" size={18} />} Accept and pay {q.advancePercent}% ({inr(money.advance)})</button>
                      {q.advancePercent < 100 && <button type="button" className="btn btn-secondary" onClick={() => pay('FULL')} disabled={paying}>Pay in full ({inr(money.total)})</button>}
                    </>
                  ) : <button type="button" className="btn btn-primary btn-lg" onClick={() => act('accept')}>Accept this quote</button>)}
                  {canAccept && <button type="button" className="btn btn-ghost" onClick={() => setConfirm(true)}>Not for me</button>}
                  {!canAccept && money?.nextKind && ['ACCEPTED', 'IN_PRODUCTION', 'READY', 'SHIPPED'].includes(q.status) && (
                    <button type="button" className="btn btn-primary btn-lg" onClick={() => pay(money.nextKind)} disabled={paying}>{paying ? <span className="spin" /> : <Icon name="wallet" size={18} />} Pay {money.nextKind === 'BALANCE' ? 'the balance' : 'the advance'} ({inr(money.nextAmount)})</button>
                  )}
                </div>
                <p className="hint">{money ? 'Payments are handled securely by Razorpay: UPI, cards and net banking. Prices include GST.' : 'Prices include GST. Once you accept, we’ll message you how to pay the advance.'}{content.termsNote ? ` ${content.termsNote}` : ''}</p>
              </section>
            ) : !['DECLINED', 'CANCELLED'].includes(q.status) && (
              <section className="panel stack">
                <h2>Your quote is being prepared</h2>
                <p className="muted">Our designers are checking your piece. You’ll see the itemised price here once a manager approves it, and we’ll message you.</p>
              </section>
            )}
          </div>

          <aside className="stack">
            <section className="panel stack"><h3>Progress</h3><Timeline items={q.timeline} current={q.status} /></section>
            <section className="panel stack-sm"><h3>Delivering to</h3><p>{q.customerName}<br />{q.city}, {q.state} {q.pincode}</p></section>
          </aside>
        </div>
      </div>

      {confirm && (
        <Modal title="Decline this quote?" onClose={() => setConfirm(false)}
          footer={<><button type="button" className="btn btn-ghost" onClick={() => setConfirm(false)}>Keep it</button><button type="button" className="btn btn-danger" onClick={() => act('decline', { reason: why })}>Decline</button></>}>
          <p className="muted">Tell us why, if you like. If it’s the price or a detail of the design, we’re happy to revise it.</p>
          <label className="sr-only" htmlFor="why">Reason</label>
          <textarea id="why" className="textarea" rows={3} placeholder="Optional" value={why} onChange={(e) => setWhy(e.target.value)} />
        </Modal>
      )}
      {ar && <ARModal glbUrl={glb} onClose={() => setAr(false)} />}
      <Lightbox src={lightbox} onClose={() => setLightbox(null)} />
    </Shell>
  );
}
