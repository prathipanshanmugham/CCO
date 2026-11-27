// The same price calculation the server uses for quotes, applied to the piece on screen.
import { computeBreakdown } from '../../../api/src/services/pricing.js';

const bucket = (mm) => (mm == null ? 'small' : mm < 2 ? 'small' : mm <= 4 ? 'medium' : 'large');

/** Itemised estimate for an engine result and its spec, or null when rates aren't available. */
export function estimateFor(pricing, spec, result, brand = 'CLELIA') {
  if (!pricing?.metalRates || !result || !spec) return null;
  const count = spec.stone && spec.stone !== 'none' ? Math.max(0, result.stoneCount || 0) : 0;
  const stones = count ? [{ type: spec.stone, size: count > 6 ? 'small' : bucket(spec.params?.stoneMm), count }] : [];
  try { return computeBreakdown({ weightG: result.weightG, metal: spec.metal, stones, pricing, brand }); } catch { return null; }
}
