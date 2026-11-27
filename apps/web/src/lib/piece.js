// Turning a customer's sentence into a piece spec, shared by the website hero and the studio.
// Pure functions: no three.js here, so the website can import this without loading 3D code.

export const PIECES = [
  { id: 'ring', label: 'Ring', plural: 'Rings', group: 'classic', note: 'Bands, solitaires, halos' },
  { id: 'pendant', label: 'Pendant', plural: 'Pendants', group: 'classic', note: 'Hearts, ovals, crosses' },
  { id: 'earrings', label: 'Earrings', plural: 'Earrings', group: 'classic', note: 'Studs, hoops, drops' },
  { id: 'bangle', label: 'Bangle', plural: 'Bangles', group: 'classic', note: 'Plain, faceted, stone-set' },
  { id: 'bracelet', label: 'Bracelet', plural: 'Bracelets', group: 'classic', note: 'Links, tennis, cuffs' },
  { id: 'chain', label: 'Chain', plural: 'Chains', group: 'classic', note: 'Curb, rope, box, figaro' },
  { id: 'nose-pin', label: 'Nose pin', plural: 'Nose pins', group: 'classic', note: 'Studs, L-pins, rings' },
  { id: 'cuban-chain', label: 'Cuban chain', plural: 'Cuban chains', group: 'iced', note: 'Miami links, pavé tops' },
  { id: 'grillz', label: 'Grillz', plural: 'Grillz', group: 'iced', note: 'Caps, open face, pavé' },
];
export const pieceLabel = (id) => PIECES.find((p) => p.id === id)?.label || 'Piece';

// Metals offered as swatches. Two whites share a colour in 3D, so names matter.
export const METAL_SWATCHES = [
  { id: 'gold-22k', label: '22K gold', tone: 'linear-gradient(135deg,#f6dc8a,#d9a93a 55%,#fff2c4)' },
  { id: 'gold-18k', label: '18K gold', tone: 'linear-gradient(135deg,#f3dd93,#cfa63a 55%,#fbefc6)' },
  { id: 'gold-14k', label: '14K gold', tone: 'linear-gradient(135deg,#efe1a8,#c8ad5c 55%,#f8f0d2)' },
  { id: 'rose-gold-18k', label: 'Rose gold', tone: 'linear-gradient(135deg,#f6cdb9,#d79a80 55%,#fde6da)' },
  { id: 'white-gold-18k', label: 'White gold', tone: 'linear-gradient(135deg,#ffffff,#cfd3d8 55%,#f6f7f9)' },
  { id: 'platinum-950', label: 'Platinum', tone: 'linear-gradient(135deg,#f4f4f7,#bfc1c9 55%,#ececf1)' },
  { id: 'silver-925', label: 'Silver', tone: 'linear-gradient(135deg,#fbfbfb,#c9ccd1 55%,#eef0f2)' },
  { id: 'gold-24k', label: '24K gold', tone: 'linear-gradient(135deg,#ffe08a,#e2a92a 55%,#fff0b8)' },
];
export const STONE_SWATCHES = [
  { id: 'none', label: 'No stone', tone: 'repeating-linear-gradient(135deg,#fff 0 5px,#efeaf1 5px 6px)' },
  { id: 'diamond', label: 'Diamond', tone: 'conic-gradient(from 30deg,#fff,#e9f6ff,#fff3f8,#fffbe6,#eefff6,#fff)' },
  { id: 'lab-diamond', label: 'Lab diamond', tone: 'conic-gradient(from 120deg,#fff,#eef4ff,#fff3f8,#fffbe6,#fff)' },
  { id: 'moissanite', label: 'Moissanite', tone: 'conic-gradient(from 60deg,#fbfff4,#e9f6ff,#ffeef8,#fff7d9,#f4fff0)' },
  { id: 'cz', label: 'Cubic zirconia', tone: 'conic-gradient(from 200deg,#fff,#f1f1ff,#fff,#eefaff,#fff)' },
  { id: 'ruby', label: 'Ruby', tone: 'radial-gradient(circle at 35% 30%,#ff8a9c,#c3112f 55%,#7d0a1d)' },
  { id: 'emerald', label: 'Emerald', tone: 'radial-gradient(circle at 35% 30%,#7fe0a8,#1f9150 55%,#0d5a30)' },
  { id: 'sapphire', label: 'Sapphire', tone: 'radial-gradient(circle at 35% 30%,#8aa6ff,#2244b0 55%,#132a73)' },
];

export const BRAND_DEFAULTS = {
  CLELIA: { metal: 'gold-18k', pieceType: 'ring', stone: (t) => (['bangle', 'chain'].includes(t) ? 'none' : 'diamond') },
  SCORPLING: { metal: 'white-gold-18k', pieceType: 'cuban-chain', stone: (t) => (t === 'chain' ? 'none' : 'cz') },
};

// Words customers actually use for each piece. Longest phrases first so "cuban chain" beats "chain".
const PIECE_WORDS = [
  ['cuban-chain', /\b(cuban|miami\s*link|iced\s*(out\s*)?chain)\b/],
  ['grillz', /\b(grill|grills|grillz|teeth|tooth|fronts)\b/],
  ['nose-pin', /\b(nose\s*-?\s*(pin|stud|ring)|mookuthi|nath|nathni)\b/],
  ['earrings', /\b(earring|earrings|studs?|hoops?|jhumka|jhumkas|drops?\s+earrings?|ear\s*cuffs?)\b/],
  ['bangle', /\b(bangle|bangles|kada|kadas|valayal)\b/],
  ['bracelet', /\b(bracelet|bracelets|tennis\s+bracelet|cuff\s+bracelet|wristlet)\b/],
  ['pendant', /\b(pendant|pendants|locket|charm|necklace\s+with)\b/],
  ['chain', /\b(chain|chains|necklace|rope\s+chain|box\s+chain)\b/],
  ['ring', /\b(ring|rings|band|bands|solitaire|engagement|wedding\s+band|mothiram)\b/],
];

/** First piece type mentioned in the sentence, by position. */
export function detectPieceType(text) {
  const s = ` ${String(text || '').toLowerCase()} `;
  let best = null;
  for (const [id, re] of PIECE_WORDS) {
    const m = re.exec(s);
    if (m && (best === null || m.index < best.index || (m.index === best.index && id === 'cuban-chain'))) best = { id, index: m.index };
  }
  // "nose ring" / "cuban chain" also match the generic word; the specific one starts at or before it.
  return best?.id || null;
}

/**
 * Build a spec from a sentence. `engine` is the @clelia/engine module (passed in so this file stays 3D-free).
 * `choice` holds anything the customer picked by hand; picks always beat what the sentence implies.
 */
export function specFromSentence(engine, prompt, { brand = 'CLELIA', choice = {}, fallbackType } = {}) {
  const d = BRAND_DEFAULTS[brand] || BRAND_DEFAULTS.CLELIA;
  const detected = detectPieceType(prompt);
  let pieceType = choice.pieceType || detected || fallbackType || d.pieceType;
  let hint = engine.interpretPrompt(prompt || '', pieceType);
  if (!choice.pieceType && !detected && hint.suggestedPieceType) {
    pieceType = hint.suggestedPieceType;
    hint = engine.interpretPrompt(prompt || '', pieceType);
  }
  const metal = choice.metal || hint.metal || d.metal;
  const stone = choice.stone || hint.stone || d.stone(pieceType);
  const params = { ...engine.defaultParams(pieceType), ...hint.params, ...(choice.params || {}) };
  return { brand, pieceType, metal, stone, params, prompt: prompt || '', styleTags: hint.styleTags || [], locked: hint.locked || [] };
}

export function studioHref(brand, spec = {}) {
  const q = new URLSearchParams();
  if (spec.prompt) q.set('prompt', spec.prompt);
  if (spec.pieceType) q.set('piece', spec.pieceType);
  if (spec.metal) q.set('metal', spec.metal);
  if (spec.stone) q.set('stone', spec.stone);
  const base = brand === 'SCORPLING' ? '/scorpling/studio' : '/studio';
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

export const EXAMPLES = {
  CLELIA: [
    'a thin twisted band with a small emerald',
    'a heart pendant with a ruby in the centre',
    'slim faceted bangle in rose gold',
    'classic solitaire ring, 5 mm diamond, size 12',
    'small gold hoops, slightly thick',
    'a tiny diamond nose pin',
  ],
  SCORPLING: [
    '12 mm cuban bracelet, fully iced',
    'six-tooth grill, fully iced',
    'pavé ring with a big centre stone',
    'iced heart pendant in white gold',
    'heavy 8 mm cuban chain, 22 inch, no stones',
  ],
};

/** The two largest outside measurements, e.g. "98 × 48 mm" (a chain lying flat is only a few mm tall). */
export function sizeText(d, digits = 0) {
  if (!d) return '';
  const [a, b] = [d.widthMm, d.heightMm, d.depthMm].filter((x) => x > 0).sort((x, y) => y - x);
  return `${a.toFixed(digits)} × ${b.toFixed(digits)} mm`;
}

// Pre-rendered images in /public/pieces (see scripts/render-pieces).
export const pieceImage = (id) => `${import.meta.env.BASE_URL}pieces/${id}.webp`;
