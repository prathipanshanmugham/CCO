// Renders one piece at a time with the same stage the website uses, and hands back a WebP data URL.
import * as engine from '@clelia/engine';
import { JewelStage, POSES } from '/src/three/stage.js';
import { specFromSentence, EXAMPLES } from '/src/lib/piece.js';

const host = document.getElementById('host');
const stage = new JewelStage(host, { mode: 'showcase', autoRotate: false, light: false });

async function toWebp(pngUrl, size, quality) {
  const img = new Image();
  img.src = pngUrl;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  c.getContext('2d').drawImage(img, 0, 0, size, size);
  return c.toDataURL('image/webp', quality);
}

window.renderPiece = async ({ prompt, hero, brand = 'CLELIA', choice = {}, size = 640, quality = 0.86, spin }) => {
  // hero: the first example the home page types out, so the poster matches the live jewel it stands in for.
  const spec = specFromSentence(engine, hero ? EXAMPLES[brand][0] : prompt, { brand, choice });
  const result = engine.buildPiece({ ...spec, variant: 0 });
  if (spin !== undefined) stage.state.spin = spin;
  stage.setObject(result.group, { pose: POSES[spec.pieceType], animate: false }); // frees the previous piece
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const png = stage.snapshot(size * 2); // supersample, then downscale for clean edges
  return { url: await toWebp(png, size, quality), pieceType: spec.pieceType, metal: spec.metal, stone: spec.stone, summary: result.summary };
};
window.renderReady = true;
