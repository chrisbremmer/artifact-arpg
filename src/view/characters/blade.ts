// The plate's painted pattern: iron-brown flame tongues over combed celadon waves, brushed onto a canvas in polar space
// (x along the rim, y from the rim inwards). Top half is the face, bottom half the plainer back.
import * as THREE from 'three';
import { hash, noise, spline, type P2 } from '../models/sdf.ts';

const W = 2048, H = 1024, HH = H / 2, PX = W / 1.56; // pixels per metre along the rim
let tex: THREE.CanvasTexture | null = null;
export function plateTexture(): THREE.CanvasTexture {
  if (tex) return tex; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!; let seed = 1;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
  /** One loaded brush stroke: swells, thins, wavers, and runs dry towards the end. */
  const stroke = (pts: P2[], w: number, col: string, a = 0.92, dry = 0.35) => {
    const p = spline(pts, 14), n = p.length, S = seed++ * 13.7; g.fillStyle = col;
    for (let hair = 0; hair < 9; hair++) {
      const off = (hair / 8 - 0.5) * 2; g.globalAlpha = a * (0.55 + 0.45 * hash(S + hair)); g.beginPath(); const L: P2[] = [], R: P2[] = [];
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), q = p[Math.min(i + 1, n - 1)]!, o = p[Math.max(i - 1, 0)]!, dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1;
        const body = w * Math.min(1, t * 7 + 0.25) * (1 - t ** 3 * 0.92) * (1 + 0.16 * noise(t * 5, S, 0)), gone = t > 1 - dry * hash(S + hair * 7) ? 0 : 1, half = body * 0.17 * gone, x = p[i]![0] - dy / l * off * body * 0.5, y = p[i]![1] + dx / l * off * body * 0.5;
        L.push([x - dy / l * half, y + dx / l * half]); R.unshift([x + dy / l * half, y - dx / l * half]);
      }
      for (const [i, q] of [...L, ...R].entries()) i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); g.fill();
    } g.globalAlpha = 1;
  };
  const band = (y: number, w: number, col: string, a = 0.9) => { const p: P2[] = []; for (let x = -20; x <= W + 20; x += 60) p.push([x, y + 1.6 * noise(x * 0.004, y, 3)]); g.fillStyle = col; g.globalAlpha = a; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1] - w / 2 * (1 + 0.25 * noise(q[0] * 0.01, y, 1))) : g.moveTo(q[0], q[1] - w / 2)); for (const q of [...p].reverse()) g.lineTo(q[0], q[1] + w / 2 * (1 + 0.25 * noise(q[0] * 0.01, y, 2))); g.fill(); g.globalAlpha = 1; };
  const ink = '#3b1d12', rust = '#a5461c', sea = '#3f7f6c', pale = '#9cc0a8', V = (r: number) => (0.98 - r) / 0.42 * HH; // canvas y of a plate radius
  // ---- face
  g.save(); g.beginPath(); g.rect(0, 0, W, HH); g.clip();
  g.fillStyle = sea; g.fillRect(0, V(0.965), W, V(0.918) - V(0.965)); for (let i = 0; i < 70; i++) { g.globalAlpha = 0.12; g.fillStyle = hash(i) > 0.5 ? '#1f4a40' : '#7db49c'; g.fillRect(hash(i + 9) * W, V(0.965), 20 + 90 * hash(i + 3), V(0.918) - V(0.965)); } g.globalAlpha = 1;
  band(V(0.916), 7, ink); band(V(0.905), 3.5, ink); band(V(0.752), 6, ink); band(V(0.74), 3, rust);
  const step = 0.128 * PX;
  for (let i = -1; i * step < W + step; i++) { // leaning tongues, each a fat ink stroke with a rust heart and a curled lick
    const x = i * step + (hash(i + 40) - 0.5) * 12, y0 = V(0.758), y1 = V(0.896), h = y0 - y1, k = 0.9 + 0.2 * hash(i + 70);
    stroke([[x, y0], [x + 26, y0 - h * 0.34], [x + 12, y0 - h * 0.66], [x + 62 * k, y1 + 4]], 46, ink, 0.95, 0.2);
    stroke([[x + 62, y0], [x + 84, y0 - h * 0.28], [x + 70, y0 - h * 0.5], [x + 104, y0 - h * 0.74 * k]], 27, rust, 0.95, 0.25);
    stroke([[x + 118, y0 - 2], [x + 126, y0 - h * 0.2], [x + 116, y0 - h * 0.36], [x + 140, y0 - h * 0.5]], 14, ink, 0.9, 0.3);
    g.fillStyle = rust; g.globalAlpha = 0.9; for (const [dx, dy, r] of [[118, 0.84, 7], [138, 0.72, 4.5], [98, 0.93, 4]] as const) { g.beginPath(); g.ellipse(x + dx, y0 - h * dy, r, r * 1.25, 0.4, 0, 7); g.fill(); } g.globalAlpha = 1;
  }
  for (let j = 0; j < 7; j++) for (let i = -1; i < 17; i++) { // combed waves towards the lost centre of the plate
    const x = (i + (j & 1) * 0.5) * 128, y = V(0.728 - j * 0.03); stroke([[x - 60, y + 13], [x - 30, y - 9], [x + 4, y - 11], [x + 34, y + 3], [x + 62, y + 15]], 9, j % 3 ? sea : ink, 0.72, 0.5); stroke([[x - 34, y + 14], [x - 8, y + 1], [x + 22, y + 9]], 5, pale, 0.8, 0.5);
  }
  g.restore();
  // ---- back: three brushed rings and widely spaced dashes
  g.save(); g.translate(0, HH); g.beginPath(); g.rect(0, 0, W, HH); g.clip(); g.fillStyle = sea; g.fillRect(0, V(0.965), W, V(0.93) - V(0.965)); band(V(0.915), 6, ink); band(V(0.88), 12, rust, 0.85); band(V(0.745), 6, ink);
  for (let i = 0; i < 12; i++) { const x = i * 180 + 40 * hash(i); stroke([[x, V(0.775)], [x + 40, V(0.8)], [x + 74, V(0.845)]], 24, ink, 0.9, 0.5); stroke([[x + 34, V(0.772)], [x + 70, V(0.79)], [x + 102, V(0.82)]], 12, sea, 0.9, 0.5); }
  g.restore();
  tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.wrapS = THREE.ClampToEdgeWrapping; tex.flipY = false; return tex;
}
/** Show the painted map only where the piece is glazed, so fresh breaks stay raw clay. */
export function paintable(m: THREE.MeshPhysicalMaterial): void {
  const inner = m.onBeforeCompile; m.map = plateTexture();
  m.onBeforeCompile = (s, r) => { inner.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', s.fragmentShader.includes('kSurf') ? 'diffuseColor.rgb *= mix( vec3( 1. ), texture2D( map, vMapUv ).rgb, smoothstep( .35, .65, kSurf.z ) );' : '#include <map_fragment>'); };
  const key = m.customProgramCacheKey.call(m); m.customProgramCacheKey = () => key + '-plate';
}
