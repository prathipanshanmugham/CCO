// In-browser stand-in for the server, used only by the preview build (`npm run build:preview`).
// Nothing leaves the device: designs and requests are kept in this browser so the whole customer journey can be tried.
import { ApiError } from '../lib/api.js';
import { FALLBACK_CONTENT } from '../lib/content.js';
import { computeBreakdown, toPaise } from '../../../api/src/services/pricing.js';

// Same defaults the server starts with (apps/api/src/services/settings.js).
const PRICING = {
  metalRates: { 'gold-24k': 7850, 'gold-22k': 7200, 'gold-18k': 5890, 'gold-14k': 4600, 'rose-gold-18k': 5890, 'white-gold-18k': 5990, 'silver-925': 98, 'platinum-950': 3300 },
  wastagePercent: 8, makingPerGram: 650, makingMinimum: 2500, designFee: 1500, printAndCasting: 1200, gstPercent: 3,
  stoneRates: {
    diamond: { small: 4500, medium: 14000, large: 42000 }, 'lab-diamond': { small: 1200, medium: 3800, large: 11000 },
    moissanite: { small: 600, medium: 1800, large: 5200 }, ruby: { small: 900, medium: 3200, large: 9800 },
    emerald: { small: 1100, medium: 3600, large: 11000 }, sapphire: { small: 900, medium: 3100, large: 9400 },
    cz: { small: 60, medium: 140, large: 320 }, none: { small: 0, medium: 0, large: 0 },
  },
  advancePercent: 50, quoteValidDays: 7, scorplingSurchargePercent: 0,
};

const TRANSITIONS = {
  NEW: { decline: 'DECLINED' }, QUOTED: { accept: 'ACCEPTED', decline: 'DECLINED' },
};
const STATUS_LABELS = {
  NEW: 'New request', IN_REVIEW: 'Under review', PENDING_APPROVAL: 'Awaiting manager approval', CHANGES_REQUESTED: 'Changes requested',
  QUOTED: 'Quote sent', ACCEPTED: 'Accepted', IN_PRODUCTION: 'In production', READY: 'Ready', SHIPPED: 'Shipped',
  COMPLETED: 'Completed', DECLINED: 'Declined', CANCELLED: 'Cancelled',
};

const KEY = 'clelia-preview-db-v1';
const blobs = new Map(); // designId → object URL of the GLB (this visit only)
const db = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || { designs: {}, quotes: {} }; } catch { return { designs: {}, quotes: {} }; } })();
function save() {
  // Keep the newest few so the browser's storage never fills up.
  const trim = (o, n) => Object.fromEntries(Object.entries(o).sort((a, b) => (b[1].createdAt || '').localeCompare(a[1].createdAt || '')).slice(0, n));
  db.designs = trim(db.designs, 8); db.quotes = trim(db.quotes, 8);
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* storage full or blocked: keep it in memory */ }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const fail = (status, message, details) => { throw new ApiError(status, message, details); };
const now = () => new Date().toISOString();
const fileToDataUrl = (file) => new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = () => resolve(null); r.readAsDataURL(file); });

// ---- PIN codes: the server's offline fallback ----
const STATE_BY_PREFIX = [['11', 'Delhi'], ['12', 'Haryana'], ['13', 'Haryana'], ['14', 'Punjab'], ['15', 'Punjab'], ['16', 'Punjab'], ['17', 'Himachal Pradesh'], ['18', 'Jammu & Kashmir'], ['19', 'Jammu & Kashmir'],
  ['2', 'Uttar Pradesh'], ['30', 'Rajasthan'], ['31', 'Rajasthan'], ['32', 'Rajasthan'], ['33', 'Rajasthan'], ['34', 'Rajasthan'], ['36', 'Gujarat'], ['37', 'Gujarat'], ['38', 'Gujarat'], ['39', 'Gujarat'],
  ['40', 'Maharashtra'], ['41', 'Maharashtra'], ['42', 'Maharashtra'], ['43', 'Maharashtra'], ['44', 'Maharashtra'], ['45', 'Madhya Pradesh'], ['46', 'Madhya Pradesh'], ['47', 'Madhya Pradesh'], ['48', 'Madhya Pradesh'], ['49', 'Chhattisgarh'],
  ['50', 'Telangana'], ['51', 'Andhra Pradesh'], ['52', 'Andhra Pradesh'], ['53', 'Andhra Pradesh'], ['56', 'Karnataka'], ['57', 'Karnataka'], ['58', 'Karnataka'], ['59', 'Karnataka'],
  ['60', 'Tamil Nadu'], ['61', 'Tamil Nadu'], ['62', 'Tamil Nadu'], ['63', 'Tamil Nadu'], ['64', 'Tamil Nadu'], ['65', 'Tamil Nadu'], ['66', 'Tamil Nadu'], ['67', 'Kerala'], ['68', 'Kerala'], ['69', 'Kerala'],
  ['70', 'West Bengal'], ['71', 'West Bengal'], ['72', 'West Bengal'], ['73', 'West Bengal'], ['74', 'West Bengal'], ['75', 'Odisha'], ['76', 'Odisha'], ['77', 'Odisha'], ['78', 'Assam'], ['79', 'North East'],
  ['80', 'Bihar'], ['81', 'Bihar'], ['82', 'Jharkhand'], ['83', 'Jharkhand'], ['84', 'Bihar'], ['85', 'Bihar']];
const CITY_BY_PREFIX = { 600: 'Chennai', 620: 'Tiruchirappalli', 625: 'Madurai', 636: 'Salem', 638: 'Erode', 641: 'Coimbatore', 642: 'Pollachi', 643: 'Nilgiris', 560: 'Bengaluru', 400: 'Mumbai', 110: 'New Delhi', 500: 'Hyderabad', 682: 'Ernakulam', 695: 'Thiruvananthapuram', 700: 'Kolkata', 411: 'Pune', 380: 'Ahmedabad' };
function pincode(pin) {
  if (!/^[1-9]\d{5}$/.test(pin)) return { valid: false };
  return { valid: true, pincode: pin, city: CITY_BY_PREFIX[pin.slice(0, 3)] || '', state: STATE_BY_PREFIX.find(([p]) => pin.startsWith(p))?.[1] || '', areas: [], source: 'offline' };
}

// ---- validation, matching the server's rules ----
function checkQuote(b) {
  const e = {};
  const t = (k) => String(b[k] ?? '').trim();
  if (t('customerName').length < 2) e.customerName = ['Enter your name'];
  if (!/^(\+91[\s-]?)?[6-9]\d{9}$/.test(t('phone'))) e.phone = ['Enter a valid Indian mobile number'];
  if (t('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t('email'))) e.email = ['Enter a valid email'];
  if (t('address1').length < 4) e.address1 = ['Enter your house and street'];
  if (t('city').length < 2) e.city = ['Enter your city'];
  if (t('state').length < 2) e.state = ['Enter your state'];
  if (!/^[1-9]\d{5}$/.test(t('pincode'))) e.pincode = ['Enter a 6-digit PIN code'];
  if (Object.keys(e).length) fail(400, 'Please check the highlighted fields', { fieldErrors: e });
}

function customerView(q) {
  const d = db.designs[q.designId];
  const priced = ['QUOTED', 'ACCEPTED', 'IN_PRODUCTION', 'READY', 'SHIPPED', 'COMPLETED'].includes(q.status);
  const glb = blobs.get(q.designId);
  return {
    ref: q.ref, status: q.status, statusLabel: STATUS_LABELS[q.status], brand: q.brand,
    customerName: q.customerName, city: q.city, state: q.state, pincode: q.pincode,
    createdAt: q.createdAt, quotedAt: q.quotedAt, acceptedAt: q.acceptedAt, validUntil: q.validUntil,
    total: q.total, advancePercent: q.advancePercent,
    priceBreakdown: priced ? q.priceBreakdown : null,
    approvalNote: q.approvalNote, declineReason: q.declineReason,
    timeline: (q.timeline || []).map((t) => ({ status: t.status, label: STATUS_LABELS[t.status], at: t.at })),
    design: d && {
      id: d.id, pieceType: d.pieceType, metal: d.metal, stone: d.stone, prompt: d.prompt, summary: d.summary,
      weightG: d.weightG, dimensions: d.dimensions, params: d.params, aiImages: [], previewPath: d.previewPath,
      modelFiles: glb ? [{ ext: '.glb', url: glb }] : [],
    },
    payments: [],
    pay: null,
    razorpayKeyId: null,
  };
}

function findQuote(ref, params) {
  const q = Object.values(db.quotes).find((x) => x.ref === String(ref).toUpperCase());
  if (!q) fail(404, 'We couldn’t find that request. Check the reference and the mobile number you used.');
  const token = params.get('t'); const phone = (params.get('phone') || '').replace(/\D/g, '').slice(-10);
  if (token ? token !== q.token : phone !== q.phone.replace(/\D/g, '').slice(-10)) fail(403, 'That link or mobile number doesn’t match this request.');
  return q;
}

const sizeBucket = (mm) => (mm == null ? 'small' : mm < 2 ? 'small' : mm <= 4 ? 'medium' : 'large');

/** What the team does in the real system (review, price, manager approval), done instantly for the preview. */
function priceIt(q) {
  const d = db.designs[q.designId] || {};
  const count = d.stone && d.stone !== 'none' ? Math.max(1, Number(d.stoneCount) || 1) : 0;
  const stones = count ? [{ type: d.stone, size: count > 6 ? 'small' : sizeBucket(d.params?.stoneMm), count }] : [];
  const b = computeBreakdown({ weightG: d.weightG || 3, metal: d.metal || 'gold-18k', stones, pricing: PRICING, brand: q.brand });
  const t = Date.now();
  const at = (minutes) => new Date(t - minutes * 60e3).toISOString();
  q.priceBreakdown = b;
  q.total = toPaise(b.total);
  q.advancePercent = PRICING.advancePercent;
  q.quotedAt = at(0);
  q.validUntil = new Date(t + PRICING.quoteValidDays * 86400e3).toISOString();
  q.timeline = [...q.timeline, { status: 'IN_REVIEW', at: at(3), by: 'staff' }, { status: 'PENDING_APPROVAL', at: at(2), by: 'staff' }, { status: 'QUOTED', at: at(0), by: 'manager' }];
  q.status = 'QUOTED';
}

export async function mockRequest(method, path, body) {
  await wait(140 + Math.random() * 200); // the feel of a real round trip
  const url = new URL(path, 'https://preview.invalid');
  const p = url.pathname;
  let m;

  if (method === 'GET' && p === '/api/content') {
    return { content: FALLBACK_CONTENT, ai: { live: false, imagesPerDesign: 3 }, payments: false, razorpayKeyId: null };
  }
  if (method === 'GET' && (m = p.match(/^\/api\/pincode\/(\w+)$/))) return pincode(m[1]);

  // designs
  if (method === 'POST' && p === '/api/designs') {
    const d = { ...body, id: uid(), refImages: [], aiImages: [], modelFiles: [], previewPath: null, createdAt: now() };
    db.designs[d.id] = d; save();
    return d;
  }
  if ((m = p.match(/^\/api\/designs\/([\w-]+)(\/\w+)?$/))) {
    const d = db.designs[m[1]];
    if (!d) fail(404, 'Design not found');
    const sub = m[2];
    if (method === 'GET' && !sub) return d;
    if (method === 'PATCH' && !sub) { Object.assign(d, body); save(); return d; }
    if (method === 'POST' && sub === '/references') { d.refImages = body.getAll('files').map((f) => ({ name: f.name })); save(); return d; }
    if (method === 'POST' && sub === '/model') {
      const glb = body.getAll('files').find((f) => f.name.endsWith('.glb'));
      if (glb) { if (blobs.has(d.id)) URL.revokeObjectURL(blobs.get(d.id)); blobs.set(d.id, URL.createObjectURL(glb)); }
      const preview = body.get('preview');
      if (preview) d.previewPath = await fileToDataUrl(preview);
      d.weightG = Number(body.get('weightG')) || d.weightG;
      d.volumeMm3 = Number(body.get('volumeMm3')) || d.volumeMm3;
      try { d.dimensions = JSON.parse(body.get('dimensions')); } catch { /* keep */ }
      d.summary = body.get('summary') || d.summary;
      save();
      return d;
    }
    if (method === 'POST' && sub === '/images') fail(503, 'Concept images are off in this preview.');
  }

  // requests
  if (method === 'POST' && p === '/api/quotes') {
    checkQuote(body);
    const d = db.designs[body.designId];
    if (!d) fail(400, 'Your design wasn’t saved. Go back a step and try again.');
    const brand = d.brand === 'SCORPLING' ? 'SCORPLING' : 'CLELIA';
    const ym = new Date().toISOString().slice(2, 7).replace('-', '');
    const n = 101 + Object.values(db.quotes).filter((x) => x.brand === brand).length;
    const q = {
      id: uid(), ref: `${brand === 'SCORPLING' ? 'SCP' : 'CLC'}-${ym}-${String(n).padStart(4, '0')}`, token: uid() + uid(),
      status: 'NEW', brand, designId: d.id, createdAt: now(), advancePercent: PRICING.advancePercent,
      customerName: body.customerName.trim(), phone: body.phone.trim(), email: body.email || '', address1: body.address1, address2: body.address2 || '',
      city: body.city, state: body.state, pincode: body.pincode, customerNotes: body.customerNotes || '',
      timeline: [{ status: 'NEW', at: now(), by: 'customer' }],
    };
    db.quotes[q.id] = q; save();
    return { ref: q.ref, token: q.token, trackUrl: `/track/${q.ref}?t=${q.token}` };
  }

  // tracking
  if ((m = p.match(/^\/api\/track\/([\w-]+)(\/[\w/]+)?$/))) {
    const q = findQuote(m[1], url.searchParams);
    const action = m[2]?.slice(1);
    if (method === 'GET' && !action) return customerView(q);
    if (method === 'POST' && (action === 'accept' || action === 'decline')) {
      const to = TRANSITIONS[q.status]?.[action];
      if (!to) fail(409, `This request is ${STATUS_LABELS[q.status].toLowerCase()}, so it can’t be changed now.`);
      q.status = to;
      if (to === 'ACCEPTED') q.acceptedAt = now();
      if (to === 'DECLINED') q.declineReason = String(body?.reason || '').slice(0, 300) || 'Declined by customer';
      q.timeline = [...q.timeline, { status: to, at: now(), by: 'customer' }];
      save();
      return customerView(q);
    }
    if (method === 'POST' && action?.startsWith('pay')) fail(503, 'Online payment isn’t connected in this preview.');
  }
  if (method === 'POST' && (m = p.match(/^\/api\/preview\/quote\/([\w-]+)$/))) {
    const q = findQuote(m[1], url.searchParams);
    if (q.status !== 'NEW') return customerView(q);
    priceIt(q); save();
    return customerView(q);
  }

  // staff side needs the real server
  if (p === '/api/auth/login') fail(503, 'Staff sign-in needs the server, so it is off in this preview. It works on design.cleliaandco.com.');
  if (p.startsWith('/api/auth') || p.startsWith('/api/staff') || p.startsWith('/api/admin')) fail(401, 'Not signed in');
  fail(404, 'This isn’t available in the preview.');
}
