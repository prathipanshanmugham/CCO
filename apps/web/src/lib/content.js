// Public site content (editable by admins in Pricing & content). Fetched once per page load.
import { useEffect, useState } from 'react';
import { api } from './api.js';

export const FALLBACK_CONTENT = {
  heroTitle: 'Describe it, and watch it take shape.',
  heroIntro: 'Write the ring, pendant or bangle you have in mind. It appears in 3D at real size as you type, and our craftsmen make it in gold, platinum or silver.',
  scorplingTitle: 'Ice it your way.',
  scorplingIntro: 'Describe a cuban chain, a grill or a pavé ring. See every stone in 3D before anything is set.',
  studioTitle: 'Design your own piece',
  leadTimeDays: '14–21',
  supportPhone: '',
  supportEmail: 'hello@cleliaandco.com',
  whatsapp: '',
  instagram: '',
  address: '',
  termsNote: 'Prices depend on the live metal rate on the day of confirmation. The advance is adjusted in the final invoice.',
  gstPercent: 3,
  advancePercent: 50,
  showEstimate: true,
  // Default rates, used only if the server can't be reached (and by the preview build).
  pricing: {
    metalRates: { 'gold-24k': 7850, 'gold-22k': 7200, 'gold-18k': 5890, 'gold-14k': 4600, 'rose-gold-18k': 5890, 'white-gold-18k': 5990, 'silver-925': 98, 'platinum-950': 3300 },
    wastagePercent: 8, makingPerGram: 650, makingMinimum: 2500, designFee: 1500, printAndCasting: 1200, gstPercent: 3, advancePercent: 50, scorplingSurchargePercent: 0,
    stoneRates: {
      diamond: { small: 4500, medium: 14000, large: 42000 }, 'lab-diamond': { small: 1200, medium: 3800, large: 11000 },
      moissanite: { small: 600, medium: 1800, large: 5200 }, ruby: { small: 900, medium: 3200, large: 9800 },
      emerald: { small: 1100, medium: 3600, large: 11000 }, sapphire: { small: 900, medium: 3100, large: 9400 },
      cz: { small: 60, medium: 140, large: 320 }, none: { small: 0, medium: 0, large: 0 },
    },
  },
  faq: [
    { q: 'Is the 3D model what I will receive?', a: 'Yes. The 3D model is what we make, at the size and weight shown. Concept images are only there to help you picture the finish. Our designers refine the model for strength, comfort and stone setting before it is printed.' },
    { q: 'How is the price worked out?', a: 'Metal by weight at the day’s rate, plus wastage, making, stones, design, 3D printing and casting, and 3% GST. Every quote is itemised and approved by a manager before you see it.' },
    { q: 'How long does it take?', a: 'Usually 14–21 days after your advance is paid. We confirm the date with your quote.' },
    { q: 'How do I pay?', a: 'When you accept your quote you pay an advance online by UPI, card or net banking. The balance is due when your piece is ready.' },
    { q: 'Can I change the design after sending it?', a: 'Yes. Message us with your reference number and we will revise it before your quote is approved.' },
    { q: 'What do I need to see it at real size?', a: 'A phone with a camera. In the studio, tap “See it at real size” and point your phone at a table.' },
  ],
};

let cache;
export function loadContent() {
  cache ||= api.get('/api/content').catch((e) => { cache = null; throw e; });
  return cache;
}

export function useContent() {
  const [state, setState] = useState({ content: FALLBACK_CONTENT, ai: null, payments: false, ready: false });
  useEffect(() => {
    let alive = true;
    loadContent()
      .then((r) => alive && setState({ content: { ...FALLBACK_CONTENT, ...r.content }, ai: r.ai, payments: r.payments, razorpayKeyId: r.razorpayKeyId, ready: true }))
      .catch(() => alive && setState((s) => ({ ...s, ready: true })));
    return () => { alive = false; };
  }, []);
  return state;
}

export const waLink = (number, text = '') => {
  const n = String(number || '').replace(/\D/g, '');
  if (!n) return null;
  return `https://wa.me/${n.length === 10 ? `91${n}` : n}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
};
export const igLink = (handle) => {
  const h = String(handle || '').trim();
  if (!h) return null;
  return h.startsWith('http') ? h : `https://instagram.com/${h.replace(/^@/, '')}`;
};
