import { one, query } from '../lib/db.js';

// Defaults are seeded once and then edited by admins in Pricing & content.
export const DEFAULT_SETTINGS = {
  pricing: {
    currency: 'INR',
    // Rate per gram in rupees for each metal/purity. Admin updates these with the day's rate.
    metalRates: {
      'gold-24k': 7850, 'gold-22k': 7200, 'gold-18k': 5890, 'gold-14k': 4600,
      'rose-gold-18k': 5890, 'white-gold-18k': 5990,
      'silver-925': 98, 'platinum-950': 3300,
    },
    wastagePercent: 8,
    makingPerGram: 650,
    makingMinimum: 2500,
    designFee: 1500,
    printAndCasting: 1200,
    gstPercent: 3,
    stoneRates: {        // per stone, rupees, by stone id and size bucket
      diamond: { small: 4500, medium: 14000, large: 42000 },
      'lab-diamond': { small: 1200, medium: 3800, large: 11000 },
      moissanite: { small: 600, medium: 1800, large: 5200 },
      ruby: { small: 900, medium: 3200, large: 9800 },
      emerald: { small: 1100, medium: 3600, large: 11000 },
      sapphire: { small: 900, medium: 3100, large: 9400 },
      cz: { small: 60, medium: 140, large: 320 },
      none: { small: 0, medium: 0, large: 0 },
    },
    advancePercent: 50,
    quoteValidDays: 7,
    scorplingSurchargePercent: 0,
  },
  // Text shown on the public website and studio. The web app carries the same defaults as a fallback.
  content: {
    heroTitle: 'Describe it, and watch it take shape.',
    heroIntro: 'Write the ring, pendant or bangle you have in mind. It appears in 3D at real size as you type, and our craftsmen make it in gold, platinum or silver.',
    scorplingTitle: 'Ice it your way.',
    scorplingIntro: 'Describe a cuban chain, a grill or a pavé ring. See every stone in 3D before anything is set.',
    studioTitle: 'Design your own piece',
    studioIntro: 'Describe the jewellery you have in mind. We turn it into a 3D design you can see, size and price before anything is made.',
    leadTimeDays: '14–21',
    supportPhone: '',
    supportEmail: 'hello@cleliaandco.com',
    whatsapp: '',
    instagram: '',
    address: '',
    termsNote: 'Prices depend on the live metal rate on the day of confirmation. The advance is adjusted in the final invoice.',
    showEstimate: true,   // live estimate of the piece on the home page, from the rates below
    faq: [
      { q: 'Is the 3D model what I will receive?', a: 'Yes. The 3D model is what we make, at the size and weight shown. Concept images are only there to help you picture the finish. Our designers refine the model for strength, comfort and stone setting before it is printed.' },
      { q: 'How is the price worked out?', a: 'Metal by weight at the day’s rate, plus wastage, making, stones, design, 3D printing and casting, and 3% GST. Every quote is itemised and approved by a manager before you see it.' },
      { q: 'How long does it take?', a: 'Usually 14–21 days after your advance is paid. We confirm the date with your quote.' },
      { q: 'How do I pay?', a: 'When you accept your quote you pay an advance online by UPI, card or net banking. The balance is due when your piece is ready.' },
      { q: 'Can I change the design after sending it?', a: 'Yes. Message us with your reference number and we will revise it before your quote is approved.' },
      { q: 'What do I need to see it at real size?', a: 'A phone with a camera. In the studio, tap “See it at real size” and point your phone at a table.' },
    ],
  },
  ai: {
    mode: 'live',          // live | paused
    imagesPerDesign: 3,
    maxPromptChars: 600,
    style: 'studio product photograph, soft light, neutral background, high detail, photorealistic jewellery render',
    negative: 'text, watermark, hands, model, person, blurry',
  },
};

const cache = new Map();

export async function getSetting(key) {
  if (cache.has(key)) return cache.get(key);
  const row = await one('SELECT * FROM settings WHERE key = $1', [key]);
  const value = row ? { ...DEFAULT_SETTINGS[key], ...row.value } : DEFAULT_SETTINGS[key];
  cache.set(key, value);
  return value;
}

export async function setSetting(key, value) {
  const merged = { ...DEFAULT_SETTINGS[key], ...value };
  await query('INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value', [key, JSON.stringify(merged)]);
  cache.set(key, merged);
  return merged;
}

// Texts that were defaults in earlier versions. If a server still has one unedited, it gets the current default.
const RETIRED_TEXT = {
  scorplingIntro: ['Iced-out, stone-set and bold. Design it, see it in 3D, wear it.'],
};

export async function ensureDefaults() {
  for (const key of Object.keys(DEFAULT_SETTINGS)) {
    await query('INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING', [key, JSON.stringify(DEFAULT_SETTINGS[key])]);
  }
  const row = await one('SELECT value FROM settings WHERE key = $1', ['content']);
  if (row) {
    const value = { ...row.value };
    let changed = false;
    for (const [k, olds] of Object.entries(RETIRED_TEXT)) {
      if (olds.includes(value[k])) { value[k] = DEFAULT_SETTINGS.content[k]; changed = true; }
    }
    if (changed) { await query('UPDATE settings SET value = $2 WHERE key = $1', ['content', JSON.stringify(value)]); cache.delete('content'); }
  }
}

const PUBLIC_PRICING = ['metalRates', 'wastagePercent', 'makingPerGram', 'makingMinimum', 'designFee', 'printAndCasting', 'gstPercent', 'stoneRates', 'scorplingSurchargePercent', 'advancePercent'];

export function publicContent(content, pricing) {
  const out = { ...content, gstPercent: pricing.gstPercent, advancePercent: pricing.advancePercent, metals: Object.keys(pricing.metalRates) };
  // The same figures every itemised quote shows, so the home page can estimate the piece on screen.
  if (content.showEstimate !== false) out.pricing = Object.fromEntries(PUBLIC_PRICING.map((k) => [k, pricing[k]]));
  return out;
}
