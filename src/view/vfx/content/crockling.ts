import type { ContentFx } from './index.ts';
export const crockling: ContentFx = {
  body: '#c89a72',
  on: { impact(k, e) { k.dustRing(e.x, e.z, 0.4, 7, 2.2, k.DUST, 0.5, 0.16); k.chips(e.x, 0.1, e.z, 0, 1, 0, 5, 3, 1.2, k.PALE, 0.035); return true; } },
};
